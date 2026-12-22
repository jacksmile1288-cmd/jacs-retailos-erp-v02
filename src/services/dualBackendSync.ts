export type StorageOperationalMode = 'LOCAL_ONLY' | 'ONLINE_CLOUD' | 'HYBRID_MIGRATION';
import { isDemoSandboxMode } from '../utils/demoSandbox';
import { getValidatedEnvConfig, redactSensitiveData } from '../utils/envConfig';
import { enqueueDeadLetterEvent } from '../utils/eventDlq';

export const STORAGE_MODE_KEY = 'jacs_storage_mode';

export interface SyncStatusSnapshot {
  isOnline: boolean;
  isSyncing: boolean;
  queuedCount: number;
  lastSyncTime: string | null;
  supabaseStatus: 'CONNECTED' | 'DISCONNECTED' | 'CONFIG_REQUIRED';
  gasStatus: 'CONNECTED' | 'DISCONNECTED' | 'CONFIG_REQUIRED';
  lastSyncFailed?: boolean;
  lastSyncErrorMessage?: string | null;
  storageMode?: StorageOperationalMode;
}

export interface SyncQueueItem {
  id: string;
  type: string;
  action: 'UPSERT' | 'DELETE' | 'INSERT';
  payload: any;
  timestamp: string;
  retryCount?: number;
  lastError?: string;
}

export interface FailedDualSyncQueueItem extends SyncQueueItem {
  failedAt: string;
  reason: string;
}

export type BackendProvider = 'SUPABASE' | 'GAS' | 'LOCAL';

export interface DualBackendConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  gasWebhookUrl: string;
  provider?: BackendProvider;
}

export type CloverEnvironment = 'PRODUCTION' | 'SANDBOX';

export interface CloverConfig {
  merchantId: string;
  apiToken: string;
  environment: CloverEnvironment;
  autoCleanDummy: boolean;
  lastSyncAt: string | null;
  lastSyncSummary: string | null;
}

export type RemoteCommandType =
  | 'REMOTE_MAINTENANCE_LOCK'
  | 'REMOTE_FORCE_SYNC'
  | 'REMOTE_DIAGNOSTIC_REPORT'
  | 'REMOTE_SOFT_RELOAD';

export interface RemoteCommandPayload {
  id: string;
  command: RemoteCommandType;
  targetBranchId: string; // 'ALL_BRANCHES' | branchId
  customMessage?: string;
  lockActive?: boolean;
  issuedBy: string;
  issuedAt: string;
  tx_uuid: string;
  senderTabId?: string;
}

export interface RemoteCommandExecutionLog {
  commandId: string;
  command: RemoteCommandType;
  targetBranchId: string;
  branchId: string;
  branchName?: string;
  status: 'DISPATCHED' | 'EXECUTED' | 'FAILED';
  transport: 'GAS_SUPABASE' | 'LOCAL_BROADCAST' | 'HYBRID';
  details: string;
  executedAt: string;
  customMessage?: string;
}

export interface BranchTelemetryErrorItem {
  id?: string;
  timestamp: string;
  branchId?: string;
  level?: string;
  module?: string;
  route?: string;
  action?: string;
  message: string;
  stackSummary?: string;
  sourceFile?: string;
  lineNumber?: number;
}

export interface BranchTelemetryReport {
  id: string;
  branchId: string;
  branchName: string;
  appVersion: string;
  localStorageUsedBytes: number;
  localStorageRemainingBytes: number;
  localStorageRemainingPercent: number;
  pendingSyncCount: number;
  lastErrorLogs: BranchTelemetryErrorItem[];
  isMaintenanceLocked: boolean;
  reportedAt: string;
  commandId?: string;
}

const REMOTE_CMD_BUS_KEY = 'jacs_remote_command_bus';
const REMOTE_ACK_BUS_KEY = 'jacs_remote_ack_bus';
const REMOTE_TELEMETRY_BUS_KEY = 'jacs_remote_telemetry_bus';
const REMOTE_CHANNEL_NAME = 'jacs_retailos_remote_hub';
const DUAL_FAILED_QUEUE_KEY = 'jacs_dual_backend_failed_queue_v1';
const MAX_QUEUE_RETRIES = 3;

export function generateTxUuid(): string {
  return 'UUID-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 9).toUpperCase();
}

class DualBackendSyncEngine {
  private config: DualBackendConfig = {
    supabaseUrl: '',
    supabaseAnonKey: '',
    gasWebhookUrl: '',
    provider: 'LOCAL'
  };

  private cloverConfig: CloverConfig = {
    merchantId: '',
    apiToken: '',
    environment: 'PRODUCTION',
    autoCleanDummy: true,
    lastSyncAt: null,
    lastSyncSummary: null
  };

  private queue: SyncQueueItem[] = [];
  private isSyncing = false;
  private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private lastSyncTime: string | null = null;
  private lastSyncFailed = false;
  private lastSyncErrorMessage: string | null = null;
  private supabaseLastConnected: boolean | null = null;
  private storageMode: StorageOperationalMode = 'ONLINE_CLOUD';
  private listeners: Set<(snap: SyncStatusSnapshot) => void> = new Set();

  private remoteChannel: BroadcastChannel | null = null;
  private tabId: string = 'TAB-' + Math.random().toString(36).substring(2, 9);
  private commandListeners: Set<(cmd: RemoteCommandPayload) => void> = new Set();
  private ackListeners: Set<(logs: RemoteCommandExecutionLog[]) => void> = new Set();
  private telemetryListeners: Set<(reports: BranchTelemetryReport[]) => void> = new Set();

  constructor() {
    this.loadConfig();
    this.loadQueue();

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnline = true;
        this.notify();
        this.processQueue();
      });
      window.addEventListener('offline', () => {
        this.isOnline = false;
        this.notify();
      });

      this.initRemoteHubTransport();
    }
  }

  private initRemoteHubTransport() {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.remoteChannel = new BroadcastChannel(REMOTE_CHANNEL_NAME);
        this.remoteChannel.onmessage = (event) => {
          const data = event.data;
          if (!data || !data.kind) return;
          if (data.kind === 'REMOTE_COMMAND' && data.payload) {
            this.commandListeners.forEach((fn) => fn(data.payload));
          } else if (data.kind === 'REMOTE_ACK') {
            const logs = this.getRemoteCommandLogs();
            this.ackListeners.forEach((fn) => fn(logs));
          } else if (data.kind === 'REMOTE_TELEMETRY') {
            const reports = this.getTelemetryReports();
            this.telemetryListeners.forEach((fn) => fn(reports));
          }
        };
      }
    } catch {}

    try {
      window.addEventListener('storage', (e) => {
        if (e.key === REMOTE_CMD_BUS_KEY && e.newValue) {
          try {
            const list: RemoteCommandPayload[] = JSON.parse(e.newValue);
            if (Array.isArray(list) && list.length > 0) {
              this.commandListeners.forEach((fn) => fn(list[0]));
            }
          } catch {}
        } else if (e.key === REMOTE_ACK_BUS_KEY) {
          this.ackListeners.forEach((fn) => fn(this.getRemoteCommandLogs()));
        } else if (e.key === REMOTE_TELEMETRY_BUS_KEY) {
          this.telemetryListeners.forEach((fn) => fn(this.getTelemetryReports()));
        }
      });
    } catch {}
  }

  private getDeploymentEnvDefaults(): {
    supabaseUrl: string;
    supabaseAnonKey: string;
    gasWebhookUrl: string;
  } {
    const validated = getValidatedEnvConfig();
    return {
      supabaseUrl: validated.supabaseUrl,
      supabaseAnonKey: validated.supabaseAnonKey,
      gasWebhookUrl: validated.gasWebhookUrl,
    };
  }

  private loadConfig() {
    const envDefaults = this.getDeploymentEnvDefaults();
    let parsedSaved: Partial<DualBackendConfig> | null = null;
    try {
      const saved = localStorage.getItem('jacs_dual_backend_config');
      if (saved) {
        parsedSaved = JSON.parse(saved);
      }
    } catch {}

    const effectiveSupabaseUrl = (parsedSaved?.supabaseUrl || '').trim() || envDefaults.supabaseUrl;
    const effectiveSupabaseAnonKey =
      (parsedSaved?.supabaseAnonKey || '').trim() || envDefaults.supabaseAnonKey;
    const effectiveGasWebhookUrl =
      (parsedSaved?.gasWebhookUrl || '').trim() || envDefaults.gasWebhookUrl;

    const savedProvider = parsedSaved?.provider;
    let resolvedProvider: BackendProvider =
      savedProvider === 'SUPABASE' || savedProvider === 'GAS' || savedProvider === 'LOCAL'
        ? savedProvider
        : 'LOCAL';

    if (!parsedSaved || (resolvedProvider === 'LOCAL' && !parsedSaved.provider)) {
      if (effectiveSupabaseUrl && effectiveSupabaseAnonKey) {
        resolvedProvider = 'SUPABASE';
      } else if (effectiveGasWebhookUrl) {
        resolvedProvider = 'GAS';
      }
    }

    this.config = {
      supabaseUrl: effectiveSupabaseUrl,
      supabaseAnonKey: effectiveSupabaseAnonKey,
      gasWebhookUrl: effectiveGasWebhookUrl,
      provider: resolvedProvider,
    };

    try {
      const savedMode = localStorage.getItem(STORAGE_MODE_KEY);
      if (
        savedMode === 'LOCAL_ONLY' ||
        savedMode === 'ONLINE_CLOUD' ||
        savedMode === 'HYBRID_MIGRATION'
      ) {
        this.storageMode = savedMode;
      } else {
        this.storageMode = 'ONLINE_CLOUD';
      }
    } catch {}
    try {
      const savedClover = localStorage.getItem('jacs_clover_config');
      const legacyToken = localStorage.getItem('jacs_superadmin_api_key') || '';
      if (savedClover) {
        const parsed = JSON.parse(savedClover);
        this.cloverConfig = {
          merchantId: parsed.merchantId || '',
          apiToken: parsed.apiToken || legacyToken || '',
          environment: parsed.environment === 'SANDBOX' ? 'SANDBOX' : 'PRODUCTION',
          autoCleanDummy: typeof parsed.autoCleanDummy === 'boolean' ? parsed.autoCleanDummy : true,
          lastSyncAt: parsed.lastSyncAt || null,
          lastSyncSummary: parsed.lastSyncSummary || null
        };
      } else if (legacyToken) {
        this.cloverConfig.apiToken = legacyToken;
      }
    } catch {}
  }

  private loadQueue() {
    try {
      const saved = localStorage.getItem('jacs_dual_backend_queue');
      if (saved) {
        this.queue = JSON.parse(saved);
      }
    } catch {}
  }

  private saveQueue() {
    try {
      localStorage.setItem('jacs_dual_backend_queue', JSON.stringify(this.queue));
    } catch {}
  }

  public getQueuedCount(): number {
    return this.queue.length;
  }

  public clearQueue(): number {
    const cleared = this.queue.length;
    this.queue = [];
    try {
      localStorage.removeItem('jacs_dual_backend_queue');
      localStorage.removeItem(DUAL_FAILED_QUEUE_KEY);
    } catch {}
    this.lastSyncFailed = false;
    this.lastSyncErrorMessage = null;
    this.notify();
    return cleared;
  }

  private recordFailedQueueItem(item: SyncQueueItem, reason: string) {
    try {
      const raw = localStorage.getItem(DUAL_FAILED_QUEUE_KEY);
      const existing: FailedDualSyncQueueItem[] = raw ? JSON.parse(raw) : [];
      const entry: FailedDualSyncQueueItem = {
        ...item,
        payload: redactSensitiveData(item.payload),
        failedAt: new Date().toISOString(),
        reason,
      };
      const next = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, 50);
      localStorage.setItem(DUAL_FAILED_QUEUE_KEY, JSON.stringify(next));
      enqueueDeadLetterEvent({
        traceId: String(item.payload?.trace_id || item.payload?.traceId || item.id),
        idempotencyKey: item.payload?.idempotency_key || item.payload?.tx_uuid || item.id,
        source: 'DUAL_BACKEND_SYNC',
        eventType: `${item.type}:${item.action}`,
        attempts: item.retryCount ?? MAX_QUEUE_RETRIES,
        maxAttempts: MAX_QUEUE_RETRIES,
        lastError: reason,
        errorCode: /409|conflict|duplicate/i.test(reason)
          ? 'CONFLICT_409'
          : (item.retryCount ?? 0) >= MAX_QUEUE_RETRIES
          ? 'MAX_RETRIES_EXCEEDED'
          : 'NON_RETRIABLE_HTTP',
        payload: typeof item.payload === 'object' && item.payload !== null ? item.payload : { value: item.payload },
      });
    } catch {}
  }

  private isNonRetriableHttpError(status: number, bodyText = ''): boolean {
    if (status === 400 || status === 404 || status === 409 || status === 422) {
      return true;
    }
    if (
      /23505|23503|23502|23514|22P02|42P01|42703|PGRST|duplicate key|already exists|unique constraint|violates|schema cache|does not exist|could not find|invalid input/i.test(
        bodyText
      )
    ) {
      return true;
    }
    return false;
  }

  public getConfig(): DualBackendConfig {
    const envDefaults = this.getDeploymentEnvDefaults();
    const supabaseUrl = (this.config.supabaseUrl || '').trim() || envDefaults.supabaseUrl;
    const supabaseAnonKey =
      (this.config.supabaseAnonKey || '').trim() || envDefaults.supabaseAnonKey;
    const gasWebhookUrl = (this.config.gasWebhookUrl || '').trim() || envDefaults.gasWebhookUrl;

    let provider = this.config.provider;
    if (!provider || (provider === 'LOCAL' && this.storageMode !== 'LOCAL_ONLY')) {
      if (supabaseUrl && supabaseAnonKey) {
        provider = 'SUPABASE';
      } else if (gasWebhookUrl) {
        provider = 'GAS';
      }
    }

    return {
      ...this.config,
      supabaseUrl,
      supabaseAnonKey,
      gasWebhookUrl,
      provider,
    };
  }

  public getStorageMode(): StorageOperationalMode {
    try {
      const savedMode =
        typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_MODE_KEY) : null;
      if (
        savedMode === 'LOCAL_ONLY' ||
        savedMode === 'ONLINE_CLOUD' ||
        savedMode === 'HYBRID_MIGRATION'
      ) {
        this.storageMode = savedMode;
      }
    } catch {}
    return this.storageMode;
  }

  public getRetailosSyncMode(): 'REALTIME_HYBRID' | 'SHIFT_BATCH_ONLY' {
    try {
      const mode = typeof localStorage !== 'undefined' ? localStorage.getItem('retailos_sync_mode') : null;
      if (mode === 'SHIFT_BATCH_ONLY' || mode === 'REALTIME_HYBRID') {
        return mode;
      }
    } catch {}
    return 'REALTIME_HYBRID';
  }

  public setRetailosSyncMode(mode: 'REALTIME_HYBRID' | 'SHIFT_BATCH_ONLY') {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('retailos_sync_mode', mode);
      }
    } catch {}
    this.notify();
  }

  public async flushBatchSync(): Promise<number> {
    return await this.processQueue();
  }

  public setStorageMode(mode: StorageOperationalMode) {
    this.storageMode = mode;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_MODE_KEY, mode);
      }
    } catch {}
    if (mode === 'LOCAL_ONLY' || mode === 'HYBRID_MIGRATION') {
      this.lastSyncFailed = false;
      this.lastSyncErrorMessage = null;
    }
    if (mode === 'LOCAL_ONLY') {
      this.config = { ...this.config, provider: 'LOCAL' };
    } else if (mode === 'ONLINE_CLOUD') {
      const nextProvider: BackendProvider =
        this.config.supabaseUrl && this.config.supabaseAnonKey
          ? 'SUPABASE'
          : this.config.gasWebhookUrl
          ? 'GAS'
          : 'SUPABASE';
      this.config = { ...this.config, provider: nextProvider };
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('jacs_dual_backend_config', JSON.stringify(this.config));
      }
    } catch {}
    this.notify();
  }

  public saveConfig(cfg: Partial<DualBackendConfig>) {
    this.config = { ...this.config, ...cfg };
    try {
      localStorage.setItem('jacs_dual_backend_config', JSON.stringify(this.config));
    } catch {}
    this.notify();
  }

  public getCloverConfig(): CloverConfig {
    return { ...this.cloverConfig };
  }

  public saveCloverConfig(cfg: Partial<CloverConfig>): CloverConfig {
    this.cloverConfig = {
      ...this.cloverConfig,
      ...cfg,
      environment: (cfg.environment ?? this.cloverConfig.environment) === 'SANDBOX' ? 'SANDBOX' : 'PRODUCTION'
    };
    try {
      localStorage.setItem('jacs_clover_config', JSON.stringify(this.cloverConfig));
      if (typeof cfg.apiToken === 'string' && cfg.apiToken.trim()) {
        localStorage.setItem('jacs_superadmin_api_key', cfg.apiToken.trim());
      }
    } catch {}
    return { ...this.cloverConfig };
  }

  public async proxyCloverFetch(
    endpointUrl: string,
    apiToken: string
  ): Promise<{
    ok: boolean;
    status: number;
    data?: any;
    transport?: 'GAS_PROXY' | 'SUPABASE_PROXY';
    error?: string;
  }> {
    const txUuid = generateTxUuid();
    const nowIso = new Date().toISOString();
    const sessionSig =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('jacs_session_sig') || 'JACS-SECURE-SIG'
        : 'JACS-SECURE-SIG';

    // 1. Coba GAS Webhook Proxy jika dikonfigurasi
    if (this.config.gasWebhookUrl) {
      try {
        const res = await fetch(this.config.gasWebhookUrl, {
          method: 'POST',
          headers: this.getSignedHeaders(txUuid, nowIso),
          body: JSON.stringify({
            action: 'CLOVER_PROXY_FETCH',
            url: endpointUrl,
            method: 'GET',
            headers: {
              Authorization: `Bearer ${apiToken}`,
              Accept: 'application/json'
            },
            session_signature: sessionSig,
            tx_uuid: txUuid
          })
        });
        const text = await res.text();
        let parsed: any = null;
        try {
          parsed = text ? JSON.parse(text) : null;
        } catch {
          parsed = null;
        }
        const status = Number(parsed?.status || res.status || 200);
        const payloadData = parsed?.data !== undefined ? parsed.data : parsed;
        if (res.ok && status >= 200 && status < 300 && payloadData) {
          return { ok: true, status, data: payloadData, transport: 'GAS_PROXY' };
        }
        return {
          ok: false,
          status,
          transport: 'GAS_PROXY',
          error: parsed?.message || parsed?.error || `GAS Proxy HTTP ${status}`
        };
      } catch (e: any) {
        // lanjut fallback ke Supabase Edge Function jika ada
      }
    }

    // 2. Fallback ke Supabase Edge Function Proxy (`clover-proxy`) jika dikonfigurasi
    if (this.config.supabaseUrl && this.config.supabaseAnonKey) {
      try {
        const base = this.config.supabaseUrl.replace(/\/+$/, '');
        const res = await fetch(`${base}/functions/v1/clover-proxy`, {
          method: 'POST',
          headers: {
            ...this.getSignedHeaders(txUuid, nowIso),
            apikey: this.config.supabaseAnonKey,
            Authorization: `Bearer ${this.config.supabaseAnonKey}`
          },
          body: JSON.stringify({
            url: endpointUrl,
            method: 'GET',
            cloverToken: apiToken
          })
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          return { ok: true, status: res.status, data, transport: 'SUPABASE_PROXY' };
        }
        return {
          ok: false,
          status: res.status,
          transport: 'SUPABASE_PROXY',
          error: data?.message || data?.error || `Supabase Proxy HTTP ${res.status}`
        };
      } catch (e: any) {
        return {
          ok: false,
          status: 0,
          transport: 'SUPABASE_PROXY',
          error: e?.message || 'Gagal menghubungi Supabase Proxy'
        };
      }
    }

    return {
      ok: false,
      status: 0,
      error: 'Proxy GAS Webhook atau Supabase Edge Function belum dikonfigurasi.'
    };
  }

  public markSyncSuccess(timestamp?: string) {
    this.lastSyncTime = timestamp || new Date().toISOString();
    this.lastSyncFailed = false;
    this.lastSyncErrorMessage = null;
    if (this.config.supabaseUrl && this.config.supabaseAnonKey) {
      this.supabaseLastConnected = true;
    }
    this.notify();
  }

  public markSyncFailure(errorMessage?: string) {
    this.lastSyncFailed = true;
    this.lastSyncErrorMessage = errorMessage || 'Sinkronisasi gagal';
    this.notify();
  }

  public markPingResult(result: {
    supabaseConfigured?: boolean;
    supabaseConnected?: boolean;
    gasConnected?: boolean;
  }) {
    if (result.supabaseConnected === true) {
      this.supabaseLastConnected = true;
      this.lastSyncFailed = false;
      this.lastSyncErrorMessage = null;
    } else if (result.supabaseConfigured && result.supabaseConnected === false) {
      this.supabaseLastConnected = false;
    }
    if (result.gasConnected === true && !result.supabaseConfigured) {
      this.lastSyncFailed = false;
      this.lastSyncErrorMessage = null;
    }
    this.notify();
  }

  public getSnapshot(): SyncStatusSnapshot {
    if (isDemoSandboxMode()) {
      return {
        isOnline: this.isOnline,
        isSyncing: false,
        queuedCount: 0,
        lastSyncTime: null,
        supabaseStatus: 'CONFIG_REQUIRED',
        gasStatus: 'CONFIG_REQUIRED',
        lastSyncFailed: false,
        lastSyncErrorMessage: null,
        storageMode: 'LOCAL_ONLY',
      };
    }
    const hasSupabase = Boolean(this.config.supabaseUrl && this.config.supabaseAnonKey);
    const activeMode = this.getStorageMode();
    return {
      isOnline: this.isOnline,
      isSyncing: this.isSyncing,
      queuedCount: this.queue.length,
      lastSyncTime: this.lastSyncTime,
      supabaseStatus: !hasSupabase
        ? 'CONFIG_REQUIRED'
        : this.supabaseLastConnected === false
        ? 'DISCONNECTED'
        : 'CONNECTED',
      gasStatus: this.config.gasWebhookUrl ? 'CONNECTED' : 'CONFIG_REQUIRED',
      lastSyncFailed: activeMode === 'LOCAL_ONLY' ? false : this.lastSyncFailed,
      lastSyncErrorMessage: activeMode === 'LOCAL_ONLY' ? null : this.lastSyncErrorMessage,
      storageMode: activeMode,
    };
  }

  public subscribe(listener: (snap: SyncStatusSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  private notifyScheduled = false;

  private notify() {
    if (this.notifyScheduled) return;
    this.notifyScheduled = true;
    const flush = () => {
      this.notifyScheduled = false;
      const snap = this.getSnapshot();
      this.listeners.forEach((fn) => fn(snap));
    };
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(flush);
    } else {
      Promise.resolve().then(flush);
    }
  }

  public enqueue(type: string, action: 'UPSERT' | 'DELETE' | 'INSERT', payload: any) {
    if (isDemoSandboxMode()) return;
    const mode = this.getStorageMode();
    if (mode === 'LOCAL_ONLY') {
      // Mode 1: Lokal Saja (100% Offline — Tanpa Cloud) -> Tidak membuat panggilan otomatis ke Cloud
      return;
    }
    const txUuid = payload?.tx_uuid || payload?.transaction_id || payload?.id;
    if (txUuid && this.queue.some(q => (q.payload?.tx_uuid === txUuid || q.payload?.transaction_id === txUuid || q.payload?.id === txUuid))) {
      return; // Skip duplicate queue item (Idempotency via tx_uuid)
    }
    const item: SyncQueueItem = {
      id: `SYNC-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type,
      action,
      payload,
      timestamp: new Date().toISOString()
    };
    this.queue.push(item);
    this.saveQueue();
    this.notify();

    const syncMode = this.getRetailosSyncMode();
    if (syncMode === 'SHIFT_BATCH_ONLY') {
      return;
    }

    if (this.isOnline && mode === 'ONLINE_CLOUD') {
      this.processQueue();
    }
  }

  public async processQueue(): Promise<number> {
    if (isDemoSandboxMode()) return 0;
    if (this.getStorageMode() === 'LOCAL_ONLY') return 0;
    if (this.isSyncing || this.queue.length === 0 || !this.isOnline) return 0;

    this.isSyncing = true;
    this.notify();

    let syncedCount = 0;

    try {
      while (this.queue.length > 0 && this.isOnline) {
        const item = this.queue[0];
        const result = await this.sendPayload(item);

        if (result.outcome === 'SYNCED') {
          this.queue.shift();
          this.saveQueue();
          this.lastSyncTime = new Date().toISOString();
          syncedCount++;
        } else if (result.outcome === 'DISCARD_FAILED') {
          console.warn(
            '[DualBackendSync] Mengeluarkan item antrean non-retriable (400/404/409/23505):',
            item.type,
            result.reason
          );
          this.recordFailedQueueItem(item, result.reason || 'Ditolak server (validasi skema/duplikasi)');
          this.queue.shift();
          this.saveQueue();
        } else {
          const nextRetry = (item.retryCount || 0) + 1;
          if (nextRetry >= MAX_QUEUE_RETRIES) {
            console.warn(
              '[DualBackendSync] Item melewati batas retry, dikeluarkan dari antrean aktif:',
              item.type,
              result.reason
            );
            this.recordFailedQueueItem(
              item,
              result.reason || `Melewati batas retry (${MAX_QUEUE_RETRIES}x)`
            );
            this.queue.shift();
            this.saveQueue();
          } else {
            this.queue[0] = {
              ...item,
              retryCount: nextRetry,
              lastError: result.reason,
            };
            this.saveQueue();
            break;
          }
        }
      }

      if (this.queue.length === 0) {
        this.lastSyncFailed = false;
        this.lastSyncErrorMessage = null;
      }
    } catch (e) {
      console.warn('Sync error:', e);
    } finally {
      this.isSyncing = false;
      this.notify();
    }

    return syncedCount;
  }

  private getSignedHeaders(txUuid: string, timestamp: string): Record<string, string> {
    const sessionSig =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('jacs_session_sig') || 'JACS-SECURE-SIG'
        : 'JACS-SECURE-SIG';
    return {
      'Content-Type': 'application/json',
      'X-Session-Signature': sessionSig,
      'X-Client-Timestamp': timestamp,
      'X-Tx-Uuid': txUuid
    };
  }

  private async sendPayload(
    item: SyncQueueItem
  ): Promise<{ outcome: 'SYNCED' | 'DISCARD_FAILED' | 'RETRY_LATER'; reason?: string }> {
    const hasSupabase = Boolean(this.config.supabaseUrl && this.config.supabaseAnonKey);
    const hasGas = Boolean(this.config.gasWebhookUrl);

    if (!hasSupabase && !hasGas) {
      return {
        outcome: 'DISCARD_FAILED',
        reason: 'Endpoint Supabase & GAS belum dikonfigurasi untuk antrean item ini.',
      };
    }

    let supabaseOutcome: 'SYNCED' | 'DISCARD_FAILED' | 'RETRY_LATER' = 'SYNCED';
    let gasOutcome: 'SYNCED' | 'DISCARD_FAILED' | 'RETRY_LATER' = 'SYNCED';
    const reasons: string[] = [];

    const sessionSig = typeof localStorage !== 'undefined' ? (localStorage.getItem('jacs_session_sig') || 'JACS-SECURE-SIG') : 'JACS-SECURE-SIG';
    const txUuid = item.payload?.tx_uuid || item.payload?.transaction_id || generateTxUuid();
    const timestamp = new Date().toISOString();

    // Supabase Sync (if configured)
    if (hasSupabase) {
      try {
        const baseUrl = this.config.supabaseUrl.trim().replace(/\/+$/, '');
        const endpoint = `${baseUrl}/rest/v1/${item.type.toLowerCase()}`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            ...this.getSignedHeaders(txUuid, timestamp),
            'apikey': this.config.supabaseAnonKey,
            'Authorization': `Bearer ${this.config.supabaseAnonKey}`,
            'Prefer': 'resolution=merge-duplicates'
          },
          body: JSON.stringify({ ...item.payload, _session_sig: sessionSig, _tx_uuid: txUuid })
        });
        if (res.ok) {
          supabaseOutcome = 'SYNCED';

          if (!isDemoSandboxMode() && (item.type.toUpperCase() === 'POS_TRANSACTION' || item.type.toLowerCase() === 'pos_transactions')) {
            const rawItems = item.payload?.items || item.payload?.cart || item.payload?.products;
            if (Array.isArray(rawItems) && rawItems.length > 0) {
              const p_tx_id = String(txUuid);
              const p_branch_id = String(item.payload?.branchId || item.payload?.branch_id || 'MAIN');
              const p_cashier_id = String(item.payload?.cashierId || item.payload?.cashier_id || item.payload?.cashierName || 'Kasir 01');
              const p_total_amount = Number(item.payload?.totalAmount || item.payload?.total || item.payload?.grandTotal || 0);
              const p_payment_method = String(item.payload?.paymentMethod || item.payload?.payment_method || 'CASH');
              const p_items = rawItems.map((it: any) => ({
                product_id: String(it.productId || it.product_id || it.id || it.sku || ''),
                qty: Number(it.qty || it.quantity || 1),
                price: Number(it.price || it.unitPrice || it.sellingPrice || 0)
              })).filter((x: any) => x.product_id && x.qty > 0);

              if (p_items.length > 0) {
                try {
                  await fetch(`${baseUrl}/rest/v1/rpc/process_pos_cart_checkout`, {
                    method: 'POST',
                    headers: {
                      ...this.getSignedHeaders(p_tx_id, timestamp),
                      'apikey': this.config.supabaseAnonKey,
                      'Authorization': `Bearer ${this.config.supabaseAnonKey}`,
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      p_tx_id,
                      p_branch_id,
                      p_cashier_id,
                      p_total_amount,
                      p_payment_method,
                      p_items
                    })
                  });
                } catch (rpcErr) {
                  console.warn('[DualBackendSync] process_pos_cart_checkout rpc error:', rpcErr);
                }
              }
            }
          }

          if (!isDemoSandboxMode() && (item.type.toUpperCase() === 'GOODS_RECEIPT' || item.type.toLowerCase() === 'goods_receipts' || item.type.toUpperCase() === 'GOODS_RECEIPTS')) {
            const rawGrItems = item.payload?.items || item.payload?.receivedItems || [];
            if (Array.isArray(rawGrItems) && rawGrItems.length > 0) {
              const p_receipt_id = String(item.payload?.id || txUuid);
              const p_po_number = String(item.payload?.poNumber || item.payload?.poId || '');
              const p_branch_id = String(item.payload?.branchId || item.payload?.warehouseId || 'WH-MAIN');
              const p_supplier_id = String(item.payload?.vendorId || item.payload?.vendorName || 'SUP-01');
              const p_received_by = String(item.payload?.receivedByUserId || 'Warehouse Staff');
              const p_items = rawGrItems.map((it: any) => ({
                product_id: String(it.productId || it.product_id || it.id || it.sku || ''),
                qty: Number(it.acceptedQty ?? it.receivedQty ?? it.qty ?? 1),
                unit_cost: Number(it.unitCost ?? it.unit_cost ?? 0)
              })).filter((x: any) => x.product_id && x.qty > 0);

              if (p_items.length > 0) {
                try {
                  await fetch(`${baseUrl}/rest/v1/rpc/process_po_receiving`, {
                    method: 'POST',
                    headers: {
                      ...this.getSignedHeaders(p_receipt_id, timestamp),
                      'apikey': this.config.supabaseAnonKey,
                      'Authorization': `Bearer ${this.config.supabaseAnonKey}`,
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      p_receipt_id,
                      p_po_number,
                      p_branch_id,
                      p_supplier_id,
                      p_received_by,
                      p_items
                    })
                  });
                } catch (rpcErr) {
                  console.warn('[DualBackendSync] process_po_receiving rpc error:', rpcErr);
                }
              }
            }
          }

          // 1. Stock Transfer / Mutation
          if (!isDemoSandboxMode() && (item.type.toUpperCase() === 'STOCK_TRANSFER' || item.type.toUpperCase() === 'STOCK_MUTATION' || item.type.toUpperCase() === 'INTERBRANCH_TRANSFER')) {
            const p_transfer_id = String(item.payload?.transfer_id || item.payload?.id || txUuid);
            const p_from_branch_id = String(item.payload?.from_branch_id || item.payload?.fromBranch || 'Gudang Pusat');
            const p_to_branch_id = String(item.payload?.to_branch_id || item.payload?.toBranch || 'Cabang');
            const p_transferred_by = String(item.payload?.transferred_by || item.payload?.operator || 'Staff');
            const p_notes = String(item.payload?.notes || 'Stock Transfer');
            const rawItems = item.payload?.items || [];
            const p_items = rawItems.map((it: any) => ({
              product_id: String(it.product_id || it.productId || it.id || it.sku || ''),
              qty: Number(it.qty || it.quantity || 1)
            })).filter((x: any) => x.product_id && x.qty > 0);

            if (p_items.length > 0) {
              try {
                await fetch(`${baseUrl}/rest/v1/rpc/process_stock_transfer`, {
                  method: 'POST',
                  headers: {
                    ...this.getSignedHeaders(p_transfer_id, timestamp),
                    'apikey': this.config.supabaseAnonKey,
                    'Authorization': `Bearer ${this.config.supabaseAnonKey}`,
                    'Content-Type': 'application/json'
                  },
                  body: JSON.stringify({
                    p_transfer_id,
                    p_from_branch_id,
                    p_to_branch_id,
                    p_transferred_by,
                    p_notes,
                    p_items
                  })
                });
              } catch (rpcErr) {
                console.warn('[DualBackendSync] process_stock_transfer rpc error:', rpcErr);
              }
            }
          }

          // 2. Stock Opname
          if (!isDemoSandboxMode() && (item.type.toUpperCase() === 'STOCK_OPNAME' || item.type.toUpperCase() === 'OPNAME')) {
            const p_opname_id = String(item.payload?.opname_id || item.payload?.id || txUuid);
            const p_branch_id = String(item.payload?.branch_id || item.payload?.branchId || 'WH-MAIN');
            const p_audited_by = String(item.payload?.audited_by || item.payload?.operator || 'Auditor');
            const p_notes = String(item.payload?.notes || 'Stock Opname Adjustment');
            const rawItems = item.payload?.items || [];
            const p_items = rawItems.map((it: any) => ({
              product_id: String(it.product_id || it.productId || it.id || it.sku || ''),
              physical_qty: Number(it.physical_qty ?? it.physicalQty ?? it.qty ?? 0)
            })).filter((x: any) => x.product_id);

            if (p_items.length > 0) {
              try {
                await fetch(`${baseUrl}/rest/v1/rpc/process_stock_opname`, {
                  method: 'POST',
                  headers: {
                    ...this.getSignedHeaders(p_opname_id, timestamp),
                    'apikey': this.config.supabaseAnonKey,
                    'Authorization': `Bearer ${this.config.supabaseAnonKey}`,
                    'Content-Type': 'application/json'
                  },
                  body: JSON.stringify({
                    p_opname_id,
                    p_branch_id,
                    p_audited_by,
                    p_notes,
                    p_items
                  })
                });
              } catch (rpcErr) {
                console.warn('[DualBackendSync] process_stock_opname rpc error:', rpcErr);
              }
            }
          }

          // 3. Void / Refund Transaksi POS
          if (!isDemoSandboxMode() && (item.type.toUpperCase() === 'POS_VOID_REFUND' || item.type.toUpperCase() === 'VOID' || item.type.toUpperCase() === 'REFUND')) {
            const p_void_id = String(item.payload?.void_id || item.payload?.id || txUuid);
            const p_original_tx_id = String(item.payload?.original_tx_id || item.payload?.txId || item.payload?.transaction_id || '');
            const p_branch_id = String(item.payload?.branch_id || item.payload?.branchId || 'POS-01');
            const p_authorized_by = String(item.payload?.authorized_by || item.payload?.operator || 'Supervisor');
            const p_reason = String(item.payload?.reason || 'Void Transaction');

            try {
              await fetch(`${baseUrl}/rest/v1/rpc/process_pos_void_refund`, {
                method: 'POST',
                headers: {
                  ...this.getSignedHeaders(p_void_id, timestamp),
                  'apikey': this.config.supabaseAnonKey,
                  'Authorization': `Bearer ${this.config.supabaseAnonKey}`,
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  p_void_id,
                  p_original_tx_id,
                  p_branch_id,
                  p_authorized_by,
                  p_reason
                })
              });
            } catch (rpcErr) {
              console.warn('[DualBackendSync] process_pos_void_refund rpc error:', rpcErr);
            }
          }
        } else {
          const errText = await res.text().catch(() => '');
          if (this.isNonRetriableHttpError(res.status, errText)) {
            supabaseOutcome = 'DISCARD_FAILED';
            reasons.push(`Supabase HTTP ${res.status}: ${errText.slice(0, 140) || 'Schema/Conflict'}`);
          } else {
            supabaseOutcome = 'RETRY_LATER';
            reasons.push(`Supabase HTTP ${res.status}`);
          }
        }
      } catch (err: any) {
        supabaseOutcome = 'RETRY_LATER';
        reasons.push(`Supabase network error: ${err?.message || 'Fetch failed'}`);
      }
    }

    // Google Apps Script Sync (if configured)
    if (hasGas) {
      try {
        const res = await fetch(this.config.gasWebhookUrl, {
          method: 'POST',
          headers: this.getSignedHeaders(txUuid, timestamp),
          body: JSON.stringify({ ...item, session_signature: sessionSig, tx_uuid: txUuid })
        });
        if (res.ok) {
          gasOutcome = 'SYNCED';
        } else {
          const errText = await res.text().catch(() => '');
          if (this.isNonRetriableHttpError(res.status, errText)) {
            gasOutcome = 'DISCARD_FAILED';
            reasons.push(`GAS HTTP ${res.status}: ${errText.slice(0, 140) || 'Rejected'}`);
          } else {
            gasOutcome = 'RETRY_LATER';
            reasons.push(`GAS HTTP ${res.status}`);
          }
        }
      } catch (err: any) {
        gasOutcome = 'RETRY_LATER';
        reasons.push(`GAS network error: ${err?.message || 'Fetch failed'}`);
      }
    }

    if (supabaseOutcome === 'RETRY_LATER' || gasOutcome === 'RETRY_LATER') {
      return { outcome: 'RETRY_LATER', reason: reasons.join(' | ') };
    }
    if (supabaseOutcome === 'DISCARD_FAILED' || gasOutcome === 'DISCARD_FAILED') {
      return { outcome: 'DISCARD_FAILED', reason: reasons.join(' | ') };
    }
    return { outcome: 'SYNCED' };
  }

  // =========================================================================
  // REMOTE MAINTENANCE & TELEMETRY HUB
  // =========================================================================

  public getRemoteCommandLogs(): RemoteCommandExecutionLog[] {
    try {
      const saved = localStorage.getItem(REMOTE_ACK_BUS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }

  public getTelemetryReports(): BranchTelemetryReport[] {
    try {
      const saved = localStorage.getItem(REMOTE_TELEMETRY_BUS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }

  public clearRemoteHubLogs() {
    try {
      localStorage.removeItem(REMOTE_CMD_BUS_KEY);
      localStorage.removeItem(REMOTE_ACK_BUS_KEY);
      localStorage.removeItem(REMOTE_TELEMETRY_BUS_KEY);
    } catch {}
    this.ackListeners.forEach((fn) => fn([]));
    this.telemetryListeners.forEach((fn) => fn([]));
  }

  public subscribeRemoteCommands(listener: (cmd: RemoteCommandPayload) => void): () => void {
    this.commandListeners.add(listener);
    return () => this.commandListeners.delete(listener);
  }

  public subscribeRemoteAcks(listener: (logs: RemoteCommandExecutionLog[]) => void): () => void {
    this.ackListeners.add(listener);
    listener(this.getRemoteCommandLogs());
    return () => this.ackListeners.delete(listener);
  }

  public subscribeTelemetryReports(listener: (reports: BranchTelemetryReport[]) => void): () => void {
    this.telemetryListeners.add(listener);
    listener(this.getTelemetryReports());
    return () => this.telemetryListeners.delete(listener);
  }

  public async dispatchRemoteCommand(params: {
    command: RemoteCommandType;
    targetBranchId: string;
    customMessage?: string;
    lockActive?: boolean;
    issuedBy?: string;
  }): Promise<{
    command: RemoteCommandPayload;
    transport: 'GAS_SUPABASE' | 'LOCAL_BROADCAST' | 'HYBRID';
    remoteOk: boolean;
  }> {
    const txUuid = generateTxUuid();
    const nowIso = new Date().toISOString();
    const command: RemoteCommandPayload = {
      id: `RCMD-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      command: params.command,
      targetBranchId: params.targetBranchId || 'ALL_BRANCHES',
      customMessage: params.customMessage,
      lockActive: params.lockActive,
      issuedBy: params.issuedBy || 'Super Admin',
      issuedAt: nowIso,
      tx_uuid: txUuid,
      senderTabId: this.tabId
    };

    let hasRemoteEndpoint = false;
    let remoteOk = false;
    const sessionSig =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('jacs_session_sig') || 'JACS-SECURE-SIG'
        : 'JACS-SECURE-SIG';

    // 1. Dispatch to Supabase (if configured)
    if (this.config.supabaseUrl && this.config.supabaseAnonKey) {
      hasRemoteEndpoint = true;
      try {
        const res = await fetch(`${this.config.supabaseUrl}/rest/v1/remote_commands`, {
          method: 'POST',
          headers: {
            ...this.getSignedHeaders(txUuid, nowIso),
            'apikey': this.config.supabaseAnonKey,
            'Authorization': `Bearer ${this.config.supabaseAnonKey}`,
            'Prefer': 'resolution=merge-duplicates'
          },
          body: JSON.stringify({
            action: 'DISPATCH_REMOTE_COMMAND',
            id: command.id,
            command: command.command,
            target_branch_id: command.targetBranchId,
            custom_message: command.customMessage || null,
            lock_active: command.lockActive ?? null,
            issued_by: command.issuedBy,
            issued_at: command.issuedAt,
            tx_uuid: command.tx_uuid,
            session_signature: sessionSig
          })
        });
        if (res.ok) remoteOk = true;
      } catch {}
    }

    // 2. Dispatch to Google Apps Script (if configured)
    if (this.config.gasWebhookUrl) {
      hasRemoteEndpoint = true;
      try {
        const res = await fetch(this.config.gasWebhookUrl, {
          method: 'POST',
          headers: this.getSignedHeaders(txUuid, nowIso),
          body: JSON.stringify({
            action: 'DISPATCH_REMOTE_COMMAND',
            payload: command,
            session_signature: sessionSig,
            tx_uuid: txUuid
          })
        });
        if (res.ok) remoteOk = true;
      } catch {}
    }

    const transport: 'GAS_SUPABASE' | 'LOCAL_BROADCAST' | 'HYBRID' = hasRemoteEndpoint
      ? remoteOk
        ? 'HYBRID'
        : 'LOCAL_BROADCAST'
      : 'LOCAL_BROADCAST';

    // 3. Persist on local bus for cross-tab polling & storage events
    try {
      const existingRaw = localStorage.getItem(REMOTE_CMD_BUS_KEY);
      const existing: RemoteCommandPayload[] = existingRaw ? JSON.parse(existingRaw) : [];
      const updated = [command, ...(Array.isArray(existing) ? existing : [])].slice(0, 40);
      localStorage.setItem(REMOTE_CMD_BUS_KEY, JSON.stringify(updated));
    } catch {}

    // 4. Broadcast across browser tabs via BroadcastChannel
    try {
      this.remoteChannel?.postMessage({ kind: 'REMOTE_COMMAND', payload: command });
    } catch {}

    // 5. Notify current-tab subscriber as well so single-tab testing executes seamlessly
    this.commandListeners.forEach((fn) => fn(command));

    return { command, transport, remoteOk };
  }

  public async pollRemoteCommands(branchId: string): Promise<RemoteCommandPayload[]> {
    const collected: RemoteCommandPayload[] = [];
    const nowIso = new Date().toISOString();
    const txUuid = generateTxUuid();
    const sessionSig =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('jacs_session_sig') || 'JACS-SECURE-SIG'
        : 'JACS-SECURE-SIG';

    const isLocalOnlyMode = this.getStorageMode() === 'LOCAL_ONLY';

    // 1. Poll Supabase remote_commands (if configured and not LOCAL_ONLY)
    if (!isLocalOnlyMode && this.config.supabaseUrl && this.config.supabaseAnonKey && this.isOnline) {
      try {
        const url = `${this.config.supabaseUrl}/rest/v1/remote_commands?or=(target_branch_id.eq.ALL_BRANCHES,target_branch_id.eq.${encodeURIComponent(branchId)})&order=issued_at.desc&limit=15`;
        const res = await fetch(url, {
          method: 'GET',
          headers: {
            ...this.getSignedHeaders(txUuid, nowIso),
            'apikey': this.config.supabaseAnonKey,
            'Authorization': `Bearer ${this.config.supabaseAnonKey}`,
            'X-Remote-Action': 'POLL_REMOTE_COMMANDS'
          }
        });
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows)) {
            rows.forEach((r: any) => {
              collected.push({
                id: r.id,
                command: r.command,
                targetBranchId: r.target_branch_id || r.targetBranchId || 'ALL_BRANCHES',
                customMessage: r.custom_message || r.customMessage,
                lockActive: r.lock_active ?? r.lockActive,
                issuedBy: r.issued_by || r.issuedBy || 'Super Admin',
                issuedAt: r.issued_at || r.issuedAt || nowIso,
                tx_uuid: r.tx_uuid || generateTxUuid()
              });
            });
          }
        }
      } catch {}
    }

    // 2. Poll Google Apps Script (if configured and not LOCAL_ONLY)
    if (!isLocalOnlyMode && this.config.gasWebhookUrl && this.isOnline) {
      try {
        const res = await fetch(this.config.gasWebhookUrl, {
          method: 'POST',
          headers: this.getSignedHeaders(txUuid, nowIso),
          body: JSON.stringify({
            action: 'POLL_REMOTE_COMMANDS',
            branchId,
            session_signature: sessionSig,
            tx_uuid: txUuid,
            timestamp: nowIso
          })
        });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data?.commands) ? data.commands : Array.isArray(data) ? data : [];
          list.forEach((c: any) => {
            if (c && c.id && c.command) collected.push(c);
          });
        }
      } catch {}
    }

    // 3. Always merge local cross-tab bus
    try {
      const raw = localStorage.getItem(REMOTE_CMD_BUS_KEY);
      if (raw) {
        const localCmds: RemoteCommandPayload[] = JSON.parse(raw);
        if (Array.isArray(localCmds)) {
          localCmds.forEach((c) => {
            if (
              c &&
              (c.targetBranchId === 'ALL_BRANCHES' || c.targetBranchId === branchId) &&
              !collected.some((x) => x.id === c.id)
            ) {
              collected.push(c);
            }
          });
        }
      }
    } catch {}

    return collected;
  }

  public publishRemoteAck(log: RemoteCommandExecutionLog) {
    try {
      const existing = this.getRemoteCommandLogs();
      const next = [log, ...existing.filter((x) => !(x.commandId === log.commandId && x.branchId === log.branchId && x.status === log.status))].slice(0, 60);
      localStorage.setItem(REMOTE_ACK_BUS_KEY, JSON.stringify(next));
      this.ackListeners.forEach((fn) => fn(next));
      this.remoteChannel?.postMessage({ kind: 'REMOTE_ACK', payload: log });
    } catch {}
  }

  public async publishTelemetryReport(report: BranchTelemetryReport) {
    try {
      const existing = this.getTelemetryReports();
      const next = [report, ...existing.filter((x) => x.id !== report.id)].slice(0, 30);
      localStorage.setItem(REMOTE_TELEMETRY_BUS_KEY, JSON.stringify(next));
      this.telemetryListeners.forEach((fn) => fn(next));
      this.remoteChannel?.postMessage({ kind: 'REMOTE_TELEMETRY', payload: report });
    } catch {}

    // Best-effort upload to configured GAS/Supabase (skip in LOCAL_ONLY mode)
    if (this.getStorageMode() === 'LOCAL_ONLY') return;
    const txUuid = generateTxUuid();
    if (this.config.gasWebhookUrl && this.isOnline) {
      try {
        await fetch(this.config.gasWebhookUrl, {
          method: 'POST',
          headers: this.getSignedHeaders(txUuid, report.reportedAt),
          body: JSON.stringify({
            action: 'REPORT_REMOTE_TELEMETRY',
            payload: report,
            tx_uuid: txUuid
          })
        });
      } catch {}
    }
  }

  public async testConnections(): Promise<{ supabase: string; gas: string }> {
    let supabaseMsg = 'Not Configured';
    let gasMsg = 'Not Configured';

    if (this.config.supabaseUrl && this.config.supabaseAnonKey) {
      const baseUrl = this.config.supabaseUrl.trim().replace(/\/+$/, '');
      const anonKey = this.config.supabaseAnonKey.trim();
      const headers = {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Accept: 'application/json',
      };
      try {
        let targetTable = 'jacs_erp_snapshots';
        let res = await fetch(`${baseUrl}/rest/v1/${targetTable}?select=id&limit=1`, { headers });
        if (res.status === 404) {
          targetTable = 'cloud_sync';
          res = await fetch(`${baseUrl}/rest/v1/${targetTable}?select=id&limit=1`, { headers });
        }
        if (res.ok) {
          supabaseMsg = `Connected (${targetTable} • ${res.status} OK)`;
          this.markPingResult({ supabaseConfigured: true, supabaseConnected: true });
        } else {
          supabaseMsg = `Failed (${res.status})`;
          this.markPingResult({ supabaseConfigured: true, supabaseConnected: false });
        }
      } catch (e: any) {
        supabaseMsg = `Error: ${e.message || 'Network Fail'}`;
        this.markPingResult({ supabaseConfigured: true, supabaseConnected: false });
      }
    }

    if (this.config.gasWebhookUrl) {
      try {
        const res = await fetch(this.config.gasWebhookUrl, { method: 'OPTIONS' });
        gasMsg = res.ok ? 'Connected (200 OK)' : `Ready (${res.status})`;
      } catch (e: any) {
        gasMsg = `Webhook Ready (CORS Warning Possible)`;
      }
    }

    return { supabase: supabaseMsg, gas: gasMsg };
  }

  public getLocalStorageUsageInfo(): {
    bytesUsed: number;
    percentUsed: number;
    isHighUsage: boolean;
    queueCount: number;
    failedCount: number;
  } {
    let totalBytes = 0;
    try {
      if (typeof localStorage !== 'undefined') {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key) {
            const val = localStorage.getItem(key) || '';
            totalBytes += (key.length + val.length) * 2;
          }
        }
      }
    } catch {}
    const limitBytes = 5 * 1024 * 1024; // 5 MB
    const percentUsed = Math.min(100, Math.round((totalBytes / limitBytes) * 100));
    const failedQueue = this.getFailedQueue();
    const isHighUsage = percentUsed >= 80 || this.queue.length > 500 || failedQueue.length > 0;
    return {
      bytesUsed: totalBytes,
      percentUsed,
      isHighUsage,
      queueCount: this.queue.length,
      failedCount: failedQueue.length
    };
  }

  public getFailedQueue(): FailedDualSyncQueueItem[] {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DUAL_FAILED_QUEUE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }

  public getQueueItems(): SyncQueueItem[] {
    return [...this.queue];
  }

  public async retryFailedQueue(): Promise<number> {
    try {
      const raw = localStorage.getItem(DUAL_FAILED_QUEUE_KEY);
      if (!raw) return 0;
      const failedItems: FailedDualSyncQueueItem[] = JSON.parse(raw);
      if (!Array.isArray(failedItems) || failedItems.length === 0) return 0;

      for (const item of failedItems) {
        if (!this.queue.some(q => q.id === item.id)) {
          this.queue.push({
            id: item.id,
            type: item.type,
            action: item.action,
            payload: item.payload,
            timestamp: item.timestamp,
            retryCount: 0
          });
        }
      }
      this.saveQueue();
      localStorage.removeItem(DUAL_FAILED_QUEUE_KEY);
      this.notify();
      if (this.isOnline) {
        return await this.processQueue();
      }
    } catch {}
    return 0;
  }

  public exportQueueJson() {
    try {
      const data = {
        exportedAt: new Date().toISOString(),
        activeQueue: this.queue,
        failedQueue: this.getFailedQueue()
      };
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `JacS_RetailOS_Offline_Queue_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
  }

  public async checkClockDrift(): Promise<{ hasDrift: boolean; diffMinutes: number; serverTimeStr?: string }> {
    if (!this.isOnline || !this.config.supabaseUrl || !this.config.supabaseAnonKey) {
      return { hasDrift: false, diffMinutes: 0 };
    }
    try {
      const baseUrl = this.config.supabaseUrl.trim().replace(/\/+$/, '');
      const res = await fetch(`${baseUrl}/rest/v1/`, {
        method: 'HEAD',
        headers: {
          apikey: this.config.supabaseAnonKey,
          Authorization: `Bearer ${this.config.supabaseAnonKey}`
        }
      });
      const dateHeader = res.headers.get('Date');
      if (dateHeader) {
        const serverTime = new Date(dateHeader).getTime();
        const localTime = Date.now();
        const diffMs = Math.abs(localTime - serverTime);
        const diffMinutes = diffMs / (1000 * 60);
        return {
          hasDrift: diffMinutes > 5,
          diffMinutes: Math.round(diffMinutes * 10) / 10,
          serverTimeStr: new Date(serverTime).toLocaleString('id-ID')
        };
      }
    } catch {}
    return { hasDrift: false, diffMinutes: 0 };
  }

  public exportBackupJson(data: any) {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `JacS_RetailOS_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export const dualBackendSync = new DualBackendSyncEngine();
