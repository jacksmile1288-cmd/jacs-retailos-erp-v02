/**
 * Dead-Letter Queue (DLQ) & Retry/Conflict Engine
 * JacS RetailOS ERP — Captures permanently failed or max-retried cross-module/sync events
 * with trace_id correlation, idempotency conflict detection, and safe manual replay.
 */

import { redactSensitiveData } from './envConfig';

export const INTEGRATION_DLQ_STORAGE_KEY = 'jacs_integration_dlq_v1';
export const INTEGRATION_DLQ_UPDATED_EVENT = 'jacs_integration_dlq_updated';

export type DlqSourceChannel =
  | 'B2B_GL_POSTING'
  | 'DUAL_BACKEND_SYNC'
  | 'SUPABASE_OFFLINE_TX'
  | 'GAS_WEBHOOK';

export type DlqEventStatus = 'DLQ' | 'REQUEUED' | 'RESOLVED' | 'DISCARDED';

export interface DeadLetterEventRecord {
  id: string;
  traceId: string;
  idempotencyKey?: string;
  source: DlqSourceChannel;
  eventType: string;
  attempts: number;
  maxAttempts: number;
  lastError: string;
  errorCode:
    | 'MAX_RETRIES_EXCEEDED'
    | 'COA_VALIDATION_BLOCKED'
    | 'PERIOD_LOCKED'
    | 'CONFLICT_409'
    | 'NON_RETRIABLE_HTTP'
    | 'UNEXPECTED_ERROR';
  payload: Record<string, unknown>;
  status: DlqEventStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export function loadDeadLetterQueue(): DeadLetterEventRecord[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = localStorage.getItem(INTEGRATION_DLQ_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDeadLetterQueue(items: DeadLetterEventRecord[]): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    const trimmed = items.slice(0, 200);
    localStorage.setItem(INTEGRATION_DLQ_STORAGE_KEY, JSON.stringify(trimmed));
    window.dispatchEvent(new CustomEvent(INTEGRATION_DLQ_UPDATED_EVENT));
  } catch {}
}

export function enqueueDeadLetterEvent(params: {
  traceId: string;
  idempotencyKey?: string;
  source: DlqSourceChannel;
  eventType: string;
  attempts: number;
  maxAttempts?: number;
  lastError: string;
  errorCode: DeadLetterEventRecord['errorCode'];
  payload: Record<string, unknown>;
}): DeadLetterEventRecord {
  const now = new Date().toISOString();
  const safePayload = redactSensitiveData(params.payload || {});
  const entry: DeadLetterEventRecord = {
    id: `dlq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    traceId: params.traceId,
    idempotencyKey: params.idempotencyKey,
    source: params.source,
    eventType: params.eventType,
    attempts: Math.max(1, params.attempts),
    maxAttempts: Math.max(1, params.maxAttempts ?? 3),
    lastError: String(params.lastError || 'Unknown failure').slice(0, 400),
    errorCode: params.errorCode,
    payload: safePayload,
    status: 'DLQ',
    createdAt: now,
    updatedAt: now,
  };

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    const current = loadDeadLetterQueue();
    const deduped = params.idempotencyKey
      ? current.filter(
          (i) => !(i.idempotencyKey === params.idempotencyKey && i.source === params.source && i.status === 'DLQ')
        )
      : current;
    saveDeadLetterQueue([entry, ...deduped]);
  }
  return entry;
}

export function markDeadLetterResolved(id: string, actor = 'SERVICE_LAYER'): boolean {
  const current = loadDeadLetterQueue();
  let found = false;
  const now = new Date().toISOString();
  const next = current.map((item) => {
    if (item.id === id) {
      found = true;
      return { ...item, status: 'RESOLVED' as const, resolvedAt: now, resolvedBy: actor, updatedAt: now };
    }
    return item;
  });
  if (found) saveDeadLetterQueue(next);
  return found;
}

export function clearDeadLetterQueue(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(INTEGRATION_DLQ_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(INTEGRATION_DLQ_UPDATED_EVENT));
  } catch {}
}

export interface RetrySimulationItem {
  id: string;
  traceId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
  status: 'PENDING' | 'SYNCED' | 'SKIPPED_CONFLICT' | 'DLQ';
  lastError?: string;
}

/**
 * Pure, deterministic offline queue retry & conflict processor (usable by production & sandboxOnly tests).
 */
export async function processOfflineRetryBatch(params: {
  items: RetrySimulationItem[];
  existingServerKeys: Set<string>;
  transport: (
    item: RetrySimulationItem
  ) => Promise<{ ok: boolean; statusCode: number; error?: string }>;
}): Promise<{
  synced: RetrySimulationItem[];
  skippedConflicts: RetrySimulationItem[];
  retriedPending: RetrySimulationItem[];
  deadLettered: DeadLetterEventRecord[];
}> {
  const synced: RetrySimulationItem[] = [];
  const skippedConflicts: RetrySimulationItem[] = [];
  const retriedPending: RetrySimulationItem[] = [];
  const deadLettered: DeadLetterEventRecord[] = [];

  for (const original of params.items) {
    const item: RetrySimulationItem = { ...original };

    // 1. Pre-flight idempotency conflict check
    if (item.idempotencyKey && params.existingServerKeys.has(item.idempotencyKey)) {
      item.status = 'SKIPPED_CONFLICT';
      item.lastError = `DUPLICATE_IDEMPOTENCY_SKIP: ${item.idempotencyKey}`;
      skippedConflicts.push(item);
      continue;
    }

    let attemptOutcome: { ok: boolean; statusCode: number; error?: string } | null = null;
    while (item.attempts < item.maxAttempts) {
      item.attempts += 1;
      attemptOutcome = await params.transport(item);

      if (attemptOutcome.ok) {
        item.status = 'SYNCED';
        item.lastError = undefined;
        if (item.idempotencyKey) {
          params.existingServerKeys.add(item.idempotencyKey);
        }
        synced.push(item);
        break;
      }

      if (attemptOutcome.statusCode === 409) {
        item.status = 'SKIPPED_CONFLICT';
        item.lastError = attemptOutcome.error || 'HTTP 409 Conflict (already applied)';
        if (item.idempotencyKey) {
          params.existingServerKeys.add(item.idempotencyKey);
        }
        skippedConflicts.push(item);
        break;
      }

      const isNonRetriable =
        attemptOutcome.statusCode === 400 ||
        attemptOutcome.statusCode === 401 ||
        attemptOutcome.statusCode === 403 ||
        attemptOutcome.statusCode === 404 ||
        attemptOutcome.statusCode === 422;

      item.lastError = attemptOutcome.error || `HTTP ${attemptOutcome.statusCode}`;
      if (isNonRetriable) {
        item.status = 'DLQ';
        deadLettered.push({
          id: `dlq-sim-${item.id}`,
          traceId: item.traceId,
          idempotencyKey: item.idempotencyKey,
          source: 'DUAL_BACKEND_SYNC',
          eventType: 'OFFLINE_TX_RETRY',
          attempts: item.attempts,
          maxAttempts: item.maxAttempts,
          lastError: item.lastError,
          errorCode: 'NON_RETRIABLE_HTTP',
          payload: redactSensitiveData(item.payload),
          status: 'DLQ',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        break;
      }
    }

    if (item.status === 'PENDING') {
      if (item.attempts >= item.maxAttempts) {
        item.status = 'DLQ';
        deadLettered.push({
          id: `dlq-sim-${item.id}`,
          traceId: item.traceId,
          idempotencyKey: item.idempotencyKey,
          source: 'DUAL_BACKEND_SYNC',
          eventType: 'OFFLINE_TX_RETRY',
          attempts: item.attempts,
          maxAttempts: item.maxAttempts,
          lastError: item.lastError || 'Max retries exceeded',
          errorCode: 'MAX_RETRIES_EXCEEDED',
          payload: redactSensitiveData(item.payload),
          status: 'DLQ',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } else {
        retriedPending.push(item);
      }
    }
  }

  return { synced, skippedConflicts, retriedPending, deadLettered };
}
