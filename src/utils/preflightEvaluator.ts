import {
  LEDGER_SERVICE_SEAL,
  assertLedgerServiceCaller,
  getB2bGlStatusCounts,
} from './glValidator';
import { loadDeadLetterQueue } from './eventDlq';
import { getValidatedEnvConfig } from './envConfig';

export type PreflightCheckKey =
  | 'IDENTITY_ROUTE_OK'
  | 'GL_READY_OK'
  | 'LEDGER_ISOLATION_OK'
  | 'SAFE_RUNTIME_OK';

export type PreflightCheckStatus = 'PASS' | 'WARN' | 'FAIL';

export interface PreflightCheckItem {
  key: PreflightCheckKey;
  status: PreflightCheckStatus;
  detail: string;
}

export interface PreflightEvaluationResult {
  checks: PreflightCheckItem[];
  failedChecks: PreflightCheckItem[];
  warnChecks: PreflightCheckItem[];
  hasFail: boolean;
  hasWarn: boolean;
  overallStatus: 'PASS' | 'WARN' | 'FAIL';
}

export const VALID_ENTRY_ROUTES = [
  '/pos/workspace',
  '/b2b/dashboard',
  '/workspace/switcher',
] as const;

export type ValidEntryRoute = (typeof VALID_ENTRY_ROUTES)[number];

export function isValidEntryRoute(value: unknown): value is ValidEntryRoute {
  return (
    value === '/pos/workspace' ||
    value === '/b2b/dashboard' ||
    value === '/workspace/switcher'
  );
}

export type RegulatedPresetId = 'RETAIL_POS' | 'B2B_NO_POS' | 'HYBRID_CONTROLLED';

export interface PresetDocPrefixes {
  invoice: string;
  do: string;
  creditNote: string;
}

export interface PresetNamespaceConfig {
  presetId: RegulatedPresetId;
  activePreset?: RegulatedPresetId;
  activeRoute?: ValidEntryRoute;
  entityProfileActivated?: boolean;
  entityName?: string;
  nonSuperAdminSessionActive?: boolean;
  isActivePreset?: boolean;
  activatedAt?: string;
  businessModelId: string;
  hasPos: boolean;
  quotaLoket: number;
  entryRoute: ValidEntryRoute;
  configVersion: string;
  docPrefixes: PresetDocPrefixes;
  idempotencyNamespacePrefix: 'POS:' | 'B2B:';
  enabledAddOns: string[];
  language?: 'id' | 'en';
  updatedAt: string;
}

export const PRESET_NAMESPACE_STORAGE_PREFIX = 'jacs_preset_ns_v1_';

export const B2B_REQUIRED_DOC_PREFIXES: Readonly<PresetDocPrefixes> = {
  invoice: 'INV-B2B',
  do: 'DO-B2B',
  creditNote: 'CN-B2B',
};

export const PRESET_COMPATIBLE_ADDONS: Record<RegulatedPresetId, readonly string[]> = {
  RETAIL_POS: ['MULTI_LANE_POS', 'THERMAL_WA_RECEIPT', 'WHOLESALE_MOQ_TEMPO'],
  B2B_NO_POS: ['WHOLESALE_MOQ_TEMPO', 'B2B_DO_EPOD_GL'],
  HYBRID_CONTROLLED: [
    'MULTI_LANE_POS',
    'THERMAL_WA_RECEIPT',
    'WHOLESALE_MOQ_TEMPO',
    'B2B_DO_EPOD_GL',
    'MULTI_UNIT_HYBRID_SWITCHER',
  ],
};

export const PRESET_ALLOWED_B2B_MODELS: readonly string[] = [
  'DISTRIBUTOR_B2B',
  'DEPO_DISTRIBUTOR',
  'GROSIR_BESAR',
];

export const PRESET_BLOCKED_RETAIL_MODELS: readonly string[] = [
  'DISTRIBUTOR_B2B',
];

export function isBusinessModelCompatibleWithPreset(
  presetId: RegulatedPresetId,
  modelId: string
): boolean {
  const id = String(modelId || '').trim().toUpperCase();
  if (!id) return false;
  if (presetId === 'B2B_NO_POS') {
    return PRESET_ALLOWED_B2B_MODELS.includes(id);
  }
  if (presetId === 'RETAIL_POS') {
    return !PRESET_BLOCKED_RETAIL_MODELS.includes(id);
  }
  return true;
}

export function getDefaultBusinessModelForPreset(presetId: RegulatedPresetId): string {
  if (presetId === 'B2B_NO_POS') return 'DISTRIBUTOR_B2B';
  if (presetId === 'HYBRID_CONTROLLED') return 'SUPERMARKET';
  return 'MINIMARKET';
}

export function getPresetNamespaceKey(presetId: RegulatedPresetId): string {
  return `${PRESET_NAMESPACE_STORAGE_PREFIX}${presetId}`;
}

export function getDefaultPresetNamespaceConfig(
  presetId: RegulatedPresetId
): PresetNamespaceConfig {
  const now = new Date().toISOString();
  if (presetId === 'B2B_NO_POS') {
    return {
      presetId: 'B2B_NO_POS',
      businessModelId: 'DISTRIBUTOR_B2B',
      hasPos: false,
      quotaLoket: 0,
      entryRoute: '/b2b/dashboard',
      configVersion: '2026.12.v1',
      docPrefixes: { ...B2B_REQUIRED_DOC_PREFIXES },
      idempotencyNamespacePrefix: 'B2B:',
      enabledAddOns: ['WHOLESALE_MOQ_TEMPO', 'B2B_DO_EPOD_GL'],
      language: 'id',
      updatedAt: now,
    };
  }
  if (presetId === 'HYBRID_CONTROLLED') {
    return {
      presetId: 'HYBRID_CONTROLLED',
      businessModelId: 'SUPERMARKET',
      hasPos: true,
      quotaLoket: 2,
      entryRoute: '/workspace/switcher',
      configVersion: '2026.12.v1',
      docPrefixes: { invoice: 'INV-HYB', do: 'DO-HYB', creditNote: 'CN-HYB' },
      idempotencyNamespacePrefix: 'POS:',
      enabledAddOns: [
        'MULTI_LANE_POS',
        'WHOLESALE_MOQ_TEMPO',
        'B2B_DO_EPOD_GL',
        'MULTI_UNIT_HYBRID_SWITCHER',
      ],
      language: 'id',
      updatedAt: now,
    };
  }
  return {
    presetId: 'RETAIL_POS',
    businessModelId: 'MINIMARKET',
    hasPos: true,
    quotaLoket: 2,
    entryRoute: '/pos/workspace',
    configVersion: '2026.12.v1',
    docPrefixes: { invoice: 'INV-POS', do: 'DO-POS', creditNote: 'CN-POS' },
    idempotencyNamespacePrefix: 'POS:',
    enabledAddOns: ['MULTI_LANE_POS', 'THERMAL_WA_RECEIPT'],
    language: 'id',
    updatedAt: now,
  };
}

/**
 * Generates a strictly lane-scoped idempotency key (`POS:...` or `B2B:...`).
 * Prevents cross-lane collisions especially in HYBRID_CONTROLLED mode.
 */
export function buildScopedIdempotencyKey(
  presetId: RegulatedPresetId,
  lane: 'POS' | 'B2B',
  rawKey: string
): string {
  const effectiveLane: 'POS' | 'B2B' = presetId === 'B2B_NO_POS' ? 'B2B' : presetId === 'RETAIL_POS' ? 'POS' : lane;
  const cleaned = String(rawKey || '')
    .trim()
    .replace(/^(POS:|B2B:)+/i, '');
  return `${effectiveLane}:${cleaned || 'EMPTY'}`;
}

/**
 * Pure regulation normalizer for a single preset namespace.
 * Never reads or writes any other preset namespace.
 */
export function enforcePresetRegulation(
  config: PresetNamespaceConfig
): PresetNamespaceConfig {
  const compatible = new Set(PRESET_COMPATIBLE_ADDONS[config.presetId] || []);
  const filteredAddOns = Array.from(
    new Set((config.enabledAddOns || []).filter((id) => compatible.has(id)))
  );

  const normalizedLanguage: 'id' | 'en' = config.language === 'en' ? 'en' : 'id';

  if (config.presetId === 'B2B_NO_POS') {
    if (!filteredAddOns.includes('B2B_DO_EPOD_GL')) {
      filteredAddOns.push('B2B_DO_EPOD_GL');
    }
    const normalizedModel = isBusinessModelCompatibleWithPreset('B2B_NO_POS', config.businessModelId)
      ? String(config.businessModelId).trim().toUpperCase()
      : getDefaultBusinessModelForPreset('B2B_NO_POS');
    const cleanEntityName =
      typeof config.entityName === 'string' && config.entityName.trim() && config.entityName.trim() !== '-'
        ? config.entityName.trim()
        : config.entityProfileActivated
        ? 'Pure B2B Distribution'
        : undefined;
    return {
      ...config,
      presetId: 'B2B_NO_POS',
      ...(config.activePreset !== undefined ? { activePreset: 'B2B_NO_POS' } : {}),
      ...(config.activeRoute !== undefined ? { activeRoute: '/b2b/dashboard' } : {}),
      ...(cleanEntityName !== undefined ? { entityName: cleanEntityName } : {}),
      businessModelId: normalizedModel,
      hasPos: false,
      quotaLoket: 0,
      entryRoute: '/b2b/dashboard',
      docPrefixes: { ...B2B_REQUIRED_DOC_PREFIXES },
      idempotencyNamespacePrefix: 'B2B:',
      enabledAddOns: filteredAddOns.filter(
        (id) => id !== 'MULTI_LANE_POS' && id !== 'THERMAL_WA_RECEIPT'
      ),
      language: normalizedLanguage,
    };
  }

  if (config.presetId === 'RETAIL_POS') {
    const normalizedModel = isBusinessModelCompatibleWithPreset('RETAIL_POS', config.businessModelId)
      ? String(config.businessModelId).trim().toUpperCase()
      : getDefaultBusinessModelForPreset('RETAIL_POS');
    return {
      ...config,
      presetId: 'RETAIL_POS',
      ...(config.activePreset !== undefined ? { activePreset: 'RETAIL_POS' } : {}),
      ...(config.activeRoute !== undefined ? { activeRoute: '/pos/workspace' } : {}),
      businessModelId: normalizedModel,
      hasPos: true,
      quotaLoket: Math.max(1, Math.min(10, Number(config.quotaLoket) || 2)),
      entryRoute: '/pos/workspace',
      idempotencyNamespacePrefix: 'POS:',
      enabledAddOns: filteredAddOns.filter(
        (id) => id !== 'B2B_DO_EPOD_GL' && id !== 'MULTI_UNIT_HYBRID_SWITCHER'
      ),
      language: normalizedLanguage,
    };
  }

  if (!filteredAddOns.includes('MULTI_UNIT_HYBRID_SWITCHER')) {
    filteredAddOns.push('MULTI_UNIT_HYBRID_SWITCHER');
  }
  const normalizedHybridModel = String(config.businessModelId || '').trim().toUpperCase() ||
    getDefaultBusinessModelForPreset('HYBRID_CONTROLLED');
  return {
    ...config,
    presetId: 'HYBRID_CONTROLLED',
    ...(config.activePreset !== undefined ? { activePreset: 'HYBRID_CONTROLLED' } : {}),
    ...(config.activeRoute !== undefined ? { activeRoute: '/workspace/switcher' } : {}),
    businessModelId: normalizedHybridModel,
    hasPos: true,
    quotaLoket: Math.max(1, Math.min(10, Number(config.quotaLoket) || 2)),
    entryRoute: '/workspace/switcher',
    idempotencyNamespacePrefix: 'POS:',
    enabledAddOns: filteredAddOns,
    language: normalizedLanguage,
  };
}

export function loadPresetNamespaceConfig(
  presetId: RegulatedPresetId
): PresetNamespaceConfig {
  const defaults = getDefaultPresetNamespaceConfig(presetId);
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(getPresetNamespaceKey(presetId));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PresetNamespaceConfig>;
    return enforcePresetRegulation({
      ...defaults,
      ...parsed,
      presetId,
      docPrefixes: {
        ...defaults.docPrefixes,
        ...(parsed.docPrefixes || {}),
      },
      enabledAddOns: Array.isArray(parsed.enabledAddOns)
        ? parsed.enabledAddOns
        : defaults.enabledAddOns,
    });
  } catch {
    return defaults;
  }
}

/**
 * Persists strictly to the target preset's isolated namespace key.
 * Never mutates any other preset's stored configuration or history.
 */
export function savePresetNamespaceConfig(
  config: PresetNamespaceConfig
): PresetNamespaceConfig {
  const normalized = enforcePresetRegulation({
    ...config,
    updatedAt: new Date().toISOString(),
  });
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        getPresetNamespaceKey(normalized.presetId),
        JSON.stringify(normalized)
      );
    }
  } catch {}
  return normalized;
}

export function resolvePresetNamespaceLanguage(
  presetId: RegulatedPresetId
): 'id' | 'en' {
  try {
    const ns = loadPresetNamespaceConfig(presetId);
    if (ns.language === 'en' || ns.language === 'id') {
      return ns.language;
    }
  } catch {}
  return 'id';
}

export function savePresetNamespaceLanguage(
  presetId: RegulatedPresetId,
  lang: 'id' | 'en' | string
): 'id' | 'en' {
  const validLang: 'id' | 'en' = String(lang || '').toLowerCase() === 'en' ? 'en' : 'id';
  const current = loadPresetNamespaceConfig(presetId);
  savePresetNamespaceConfig({
    ...current,
    presetId,
    language: validLang,
  });
  return validLang;
}

/**
 * Read-only boot resolver for persisted preset namespace & non-SUPERADMIN session state.
 * Inspects stored namespaces without modifying or cross-contaminating any other preset.
 */
export function resolveBootPresetNamespace(
  pathname?: string,
  preferredPresetId?: RegulatedPresetId | null
): PresetNamespaceConfig | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const routeMatch: RegulatedPresetId | null =
      pathname === '/b2b/dashboard'
        ? 'B2B_NO_POS'
        : pathname === '/pos/workspace'
        ? 'RETAIL_POS'
        : pathname === '/workspace/switcher'
        ? 'HYBRID_CONTROLLED'
        : null;

    if (routeMatch) {
      const rawRouteNs = localStorage.getItem(getPresetNamespaceKey(routeMatch));
      if (rawRouteNs) {
        return loadPresetNamespaceConfig(routeMatch);
      }
      return getDefaultPresetNamespaceConfig(routeMatch);
    }

    const candidateIds: RegulatedPresetId[] = ['B2B_NO_POS', 'HYBRID_CONTROLLED', 'RETAIL_POS'];
    const storedCandidates: PresetNamespaceConfig[] = [];
    for (const id of candidateIds) {
      const raw = localStorage.getItem(getPresetNamespaceKey(id));
      if (!raw) continue;
      const cfg = loadPresetNamespaceConfig(id);
      if (
        cfg.nonSuperAdminSessionActive ||
        (cfg.isActivePreset && cfg.entityProfileActivated)
      ) {
        storedCandidates.push(cfg);
      }
    }

    if (storedCandidates.length === 0) {
      if (preferredPresetId) {
        const rawPref = localStorage.getItem(getPresetNamespaceKey(preferredPresetId));
        if (rawPref) return loadPresetNamespaceConfig(preferredPresetId);
      }
      return null;
    }

    storedCandidates.sort((a, b) => {
      const activeSessionDiff =
        Number(Boolean(b.nonSuperAdminSessionActive)) - Number(Boolean(a.nonSuperAdminSessionActive));
      if (activeSessionDiff !== 0) return activeSessionDiff;
      const tA = Date.parse(a.activatedAt || a.updatedAt || '') || 0;
      const tB = Date.parse(b.activatedAt || b.updatedAt || '') || 0;
      if (tB !== tA) return tB - tA;
      if (preferredPresetId && a.presetId === preferredPresetId) return -1;
      if (preferredPresetId && b.presetId === preferredPresetId) return 1;
      return 0;
    });

    return storedCandidates[0] || null;
  } catch {
    return null;
  }
}

export interface AutoBootResolution {
  presetId: RegulatedPresetId;
  entryRoute: ValidEntryRoute;
  hasPos: boolean;
  quotaLoket: number;
  entityName: string;
  hasSavedBusinessUnit: boolean;
  hasActiveSession: boolean;
  namespaceConfig: PresetNamespaceConfig | null;
}

/**
 * Deterministic read-only auto-mode resolver on boot & direct-entry.
 * Resolves B2B_NO_POS (/b2b/dashboard), RETAIL_POS (/pos/workspace), or HYBRID_CONTROLLED (/workspace/switcher)
 * from the active namespace and saved business profile, falling back to B2B_NO_POS / "Pure B2B Distribution"
 * when business name contains B2B or is unset.
 */
export function resolveAutoBootModeFromStorage(params?: {
  pathname?: string;
  preferredPresetId?: RegulatedPresetId | null;
  profile?: {
    name?: string;
    businessName?: string;
    businessType?: string;
    isConfigured?: boolean;
    posUnitCount?: number;
    cashiers?: number;
    domainConfig?: {
      primaryBusinessModel?: string;
      isHybridMultiUnit?: boolean;
      activeStationCount?: number;
    };
  } | null;
  selectedBusinessUnit?: string | null;
}): AutoBootResolution {
  const pathname =
    params?.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const routeMatch: RegulatedPresetId | null =
    pathname === '/b2b/dashboard'
      ? 'B2B_NO_POS'
      : pathname === '/pos/workspace'
      ? 'RETAIL_POS'
      : pathname === '/workspace/switcher'
      ? 'HYBRID_CONTROLLED'
      : null;

  const preferredPresetId = params?.preferredPresetId ?? null;
  const bootNs = resolveBootPresetNamespace(pathname, preferredPresetId);

  const prof = params?.profile;
  const rawName = String(prof?.name || prof?.businessName || '').trim();
  const isPlaceholderName =
    !rawName ||
    rawName === '-' ||
    /grosir\s*&\s*distributor\s*demo|^jacs\s+.*\s+demo$|^jacs\s+enterprise$|indonesia\s+midi|mitra\s+niaga\s+utama/i.test(
      rawName
    );
  const effectiveProfileName = !isPlaceholderName ? rawName : '';
  const rawModel = String(
    prof?.domainConfig?.primaryBusinessModel || prof?.businessType || ''
  )
    .trim()
    .toUpperCase();
  const isHybridProfile =
    Boolean(prof?.domainConfig?.isHybridMultiUnit) ||
    /HYBRID|MULTI[-_\s]*UNIT/i.test(`${rawName} ${rawModel}`);
  const isB2bProfile =
    /\bB2B\b|PURE\s*B2B|DISTRIBUT/i.test(rawName) ||
    PRESET_ALLOWED_B2B_MODELS.includes(rawModel) ||
    String(params?.selectedBusinessUnit || '').toLowerCase() === 'pure_distribution' ||
    (prof?.isConfigured === true &&
      Number(
        prof?.posUnitCount ??
          prof?.cashiers ??
          prof?.domainConfig?.activeStationCount ??
          -1
      ) === 0);

  const hasSavedProfile = Boolean(
    prof?.isConfigured || effectiveProfileName || rawModel
  );
  const hasSavedNamespace = Boolean(
    bootNs &&
      (bootNs.isActivePreset ||
        bootNs.entityProfileActivated ||
        bootNs.nonSuperAdminSessionActive)
  );

  let presetId: RegulatedPresetId;
  if (routeMatch) {
    presetId = routeMatch;
  } else if (
    bootNs &&
    (bootNs.nonSuperAdminSessionActive ||
      (bootNs.isActivePreset && bootNs.entityProfileActivated))
  ) {
    presetId = bootNs.activePreset || bootNs.presetId;
  } else if (isHybridProfile) {
    presetId = 'HYBRID_CONTROLLED';
  } else if (isB2bProfile) {
    presetId = 'B2B_NO_POS';
  } else if (preferredPresetId) {
    presetId = preferredPresetId;
  } else if (hasSavedProfile && effectiveProfileName) {
    presetId = 'RETAIL_POS';
  } else {
    // Unconfigured / unset fallback -> B2B_NO_POS ("Pure B2B Distribution")
    presetId = 'B2B_NO_POS';
  }

  const nsForPreset =
    bootNs && bootNs.presetId === presetId
      ? bootNs
      : typeof localStorage !== 'undefined' &&
        localStorage.getItem(getPresetNamespaceKey(presetId))
      ? loadPresetNamespaceConfig(presetId)
      : null;

  const hasSavedBusinessUnit = Boolean(
    routeMatch ||
      hasSavedNamespace ||
      preferredPresetId ||
      hasSavedProfile ||
      String(params?.selectedBusinessUnit || '').toLowerCase() === 'pure_distribution'
  );

  const hasActiveSession = Boolean(
    routeMatch ||
      nsForPreset?.nonSuperAdminSessionActive ||
      (bootNs?.nonSuperAdminSessionActive && bootNs.presetId === presetId)
  );

  if (presetId === 'B2B_NO_POS') {
    const nsName =
      nsForPreset?.entityName && nsForPreset.entityName !== '-'
        ? nsForPreset.entityName
        : '';
    return {
      presetId: 'B2B_NO_POS',
      entryRoute: '/b2b/dashboard',
      hasPos: false,
      quotaLoket: 0,
      entityName: effectiveProfileName || nsName || 'Pure B2B Distribution',
      hasSavedBusinessUnit,
      hasActiveSession,
      namespaceConfig: nsForPreset,
    };
  }

  if (presetId === 'HYBRID_CONTROLLED') {
    const nsName =
      nsForPreset?.entityName && nsForPreset.entityName !== '-'
        ? nsForPreset.entityName
        : '';
    return {
      presetId: 'HYBRID_CONTROLLED',
      entryRoute: '/workspace/switcher',
      hasPos: true,
      quotaLoket: Math.max(1, Number(nsForPreset?.quotaLoket ?? 2)),
      entityName: effectiveProfileName || nsName || 'Unit Bisnis Belum Dikonfigurasi',
      hasSavedBusinessUnit,
      hasActiveSession,
      namespaceConfig: nsForPreset,
    };
  }

  const nsName =
    nsForPreset?.entityName && nsForPreset.entityName !== '-'
      ? nsForPreset.entityName
      : '';
  return {
    presetId: 'RETAIL_POS',
    entryRoute: '/pos/workspace',
    hasPos: true,
    quotaLoket: Math.max(1, Number(nsForPreset?.quotaLoket ?? 2)),
    entityName: effectiveProfileName || nsName || 'Unit Bisnis Belum Dikonfigurasi',
    hasSavedBusinessUnit,
    hasActiveSession,
    namespaceConfig: nsForPreset,
  };
}

/**
 * Shared deterministic preflight evaluator used by SuperAdmin profile activation
 * and SuperAdmin exit/lock guard. Never mutates state or ledger.
 */
export function evaluateActivationPreflight(params: {
  entityName?: string;
  presetId?: string;
  businessModelId?: string;
  entryRoute?: string;
  hasPos?: boolean;
  quotaLoket?: number;
  docPrefixes?: Partial<PresetDocPrefixes>;
  activeAddOns?: string[];
  idempotencyLaneSample?: { posKey?: string; b2bKey?: string };
  configVersion?: string;
  incompatibleActiveAddOns?: string[];
  skipAutoSyncOnReset?: boolean;
  isProductionMode?: boolean;
  isDemoSandbox?: boolean;
}): PreflightEvaluationResult {
  const checks: PreflightCheckItem[] = [];

  // 1. IDENTITY_ROUTE_OK (including strict per-preset regulation checks)
  const trimmedName = String(params.entityName || '').trim();
  const incompatible = Array.isArray(params.incompatibleActiveAddOns)
    ? params.incompatibleActiveAddOns
    : [];
  const activeAddOns = Array.isArray(params.activeAddOns) ? params.activeAddOns : [];
  const regulationErrors: string[] = [];

  if (params.hasPos === false && typeof params.quotaLoket === 'number' && params.quotaLoket > 0) {
    regulationErrors.push(
      `Regulasi dilanggar: hasPos=false namun quotaLoket=${params.quotaLoket} (> 0).`
    );
  }

  if (params.presetId === 'B2B_NO_POS') {
    if (params.businessModelId && !isBusinessModelCompatibleWithPreset('B2B_NO_POS', params.businessModelId)) {
      regulationErrors.push(
        `Tipe bisnis "${params.businessModelId}" tidak kompatibel dengan B2B_NO_POS (gunakan DISTRIBUTOR_B2B / DEPO_DISTRIBUTOR / GROSIR_BESAR).`
      );
    }
    if (params.hasPos !== false) {
      regulationErrors.push('B2B_NO_POS wajib hasPos=false.');
    }
    if (typeof params.quotaLoket === 'number' && params.quotaLoket !== 0) {
      regulationErrors.push(`B2B_NO_POS wajib quotaLoket=0 (saat ini ${params.quotaLoket}).`);
    }
    if (params.entryRoute !== '/b2b/dashboard') {
      regulationErrors.push(
        `B2B_NO_POS wajib entryRoute=/b2b/dashboard (saat ini ${String(params.entryRoute)}).`
      );
    }
    if (params.docPrefixes) {
      const { invoice, do: doPrefix, creditNote } = params.docPrefixes;
      if (
        (invoice !== undefined && invoice !== B2B_REQUIRED_DOC_PREFIXES.invoice) ||
        (doPrefix !== undefined && doPrefix !== B2B_REQUIRED_DOC_PREFIXES.do) ||
        (creditNote !== undefined && creditNote !== B2B_REQUIRED_DOC_PREFIXES.creditNote)
      ) {
        regulationErrors.push(
          `Prefix dokumen B2B_NO_POS wajib INV-B2B / DO-B2B / CN-B2B (saat ini ${invoice || '-'} / ${doPrefix || '-'} / ${creditNote || '-'}).`
        );
      }
    }
  } else if (params.presetId === 'RETAIL_POS') {
    if (params.businessModelId && !isBusinessModelCompatibleWithPreset('RETAIL_POS', params.businessModelId)) {
      regulationErrors.push(
        `Tipe bisnis "${params.businessModelId}" tidak kompatibel dengan RETAIL_POS.`
      );
    }
    if (params.hasPos !== true) {
      regulationErrors.push('RETAIL_POS wajib hasPos=true.');
    }
    if (params.entryRoute !== '/pos/workspace') {
      regulationErrors.push(
        `RETAIL_POS wajib entryRoute=/pos/workspace (saat ini ${String(params.entryRoute)}).`
      );
    }
    if (activeAddOns.includes('B2B_DO_EPOD_GL')) {
      regulationErrors.push('RETAIL_POS memblokir add-on B2B_DO_EPOD_GL.');
    }
  } else if (params.presetId === 'HYBRID_CONTROLLED') {
    if (params.hasPos !== true) {
      regulationErrors.push('HYBRID_CONTROLLED wajib hasPos=true.');
    }
    if (params.entryRoute !== '/workspace/switcher') {
      regulationErrors.push(
        `HYBRID_CONTROLLED wajib terkunci ke entryRoute=/workspace/switcher (saat ini ${String(params.entryRoute)}).`
      );
    }
    if (params.idempotencyLaneSample) {
      const posKey = String(params.idempotencyLaneSample.posKey || '');
      const b2bKey = String(params.idempotencyLaneSample.b2bKey || '');
      if (!posKey.startsWith('POS:') || !b2bKey.startsWith('B2B:') || posKey === b2bKey) {
        regulationErrors.push(
          `HYBRID_CONTROLLED wajib memisahkan namespace idempotencyKey lane POS: dan B2B: (saat ini pos="${posKey}", b2b="${b2bKey}").`
        );
      }
    }
  }

  if (!trimmedName || trimmedName === '-') {
    checks.push({
      key: 'IDENTITY_ROUTE_OK',
      status: 'FAIL',
      detail: 'Nama bisnis / entitas usaha wajib diisi sebelum aktivasi / keluar SUPERADMIN.',
    });
  } else if (!isValidEntryRoute(params.entryRoute) || !String(params.configVersion || '').trim()) {
    checks.push({
      key: 'IDENTITY_ROUTE_OK',
      status: 'FAIL',
      detail: 'entryRoute atau configVersion preset tidak valid.',
    });
  } else if (incompatible.length > 0) {
    checks.push({
      key: 'IDENTITY_ROUTE_OK',
      status: 'FAIL',
      detail: `Add-on lintas-mode tidak kompatibel aktif: ${incompatible.join(', ')}.`,
    });
  } else if (regulationErrors.length > 0) {
    checks.push({
      key: 'IDENTITY_ROUTE_OK',
      status: 'FAIL',
      detail: regulationErrors.join(' '),
    });
  } else {
    checks.push({
      key: 'IDENTITY_ROUTE_OK',
      status: 'PASS',
      detail: `Entitas "${trimmedName}" • ${params.presetId || 'PRESET'} → ${params.entryRoute} (hasPos=${String(params.hasPos)}, quotaLoket=${params.quotaLoket ?? '-'}, ${params.configVersion}).`,
    });
  }

  // 2. GL_READY_OK
  const glCounts = getB2bGlStatusCounts();
  if (glCounts.blockedCoaMappingCount > 0) {
    checks.push({
      key: 'GL_READY_OK',
      status: 'WARN',
      detail: `${glCounts.blockedCoaMappingCount} item antrean GL berstatus BLOCKED_COA_MAPPING — disarankan selesaikan di Re-Run GL sebelum go-live penuh.`,
    });
  } else if (glCounts.pendingGlReviewCount > 0) {
    checks.push({
      key: 'GL_READY_OK',
      status: 'WARN',
      detail: `${glCounts.pendingGlReviewCount} item antrean GL masih PENDING_GL_REVIEW.`,
    });
  } else {
    checks.push({
      key: 'GL_READY_OK',
      status: 'PASS',
      detail: 'Tidak ada blokir COA atau antrean GL tertunda (0 BLOCKED / 0 PENDING).',
    });
  }

  // 3. LEDGER_ISOLATION_OK
  const sealedCheck = assertLedgerServiceCaller({
    source: 'SuperAdminPreflight',
    seal: LEDGER_SERVICE_SEAL,
  });
  const unsealedBlocked = !assertLedgerServiceCaller({
    source: 'SuperAdminPreflightUnsealed',
  }).allowed;
  if (!sealedCheck.allowed || !unsealedBlocked) {
    checks.push({
      key: 'LEDGER_ISOLATION_OK',
      status: 'FAIL',
      detail: 'Segel jalur ledger (LEDGER_SERVICE_SEAL) tidak aktif atau gagal memblokir mutasi langsung.',
    });
  } else if (!params.skipAutoSyncOnReset) {
    checks.push({
      key: 'LEDGER_ISOLATION_OK',
      status: 'WARN',
      detail: 'LEDGER_SERVICE_SEAL aktif, namun guard skipAutoSyncOnReset sedang OFF (disarankan ON untuk mencegah re-seed saat reset/pull).',
    });
  } else {
    checks.push({
      key: 'LEDGER_ISOLATION_OK',
      status: 'PASS',
      detail: 'LEDGER_SERVICE_SEAL aktif, mutasi langsung terblokir & skipAutoSyncOnReset=ON.',
    });
  }

  // 4. SAFE_RUNTIME_OK
  const envValidation = getValidatedEnvConfig();
  const hasSecretBoundaryViolation = envValidation.issues.some((iss) =>
    iss.includes('ENV_SECURITY_WARNING')
  );
  const activeDlqCount = loadDeadLetterQueue().filter((d) => d.status === 'DLQ').length;
  if (hasSecretBoundaryViolation) {
    checks.push({
      key: 'SAFE_RUNTIME_OK',
      status: 'FAIL',
      detail: 'Terdeteksi VITE_SUPERADMIN_PIN di env klien. Pindahkan ke server-side SUPERADMIN_PIN tanpa prefix VITE_.',
    });
  } else if (envValidation.issues.length > 0) {
    checks.push({
      key: 'SAFE_RUNTIME_OK',
      status: 'WARN',
      detail: `Peringatan konfigurasi env (${envValidation.issues.length}): ${envValidation.issues[0]}`,
    });
  } else if (activeDlqCount > 0) {
    checks.push({
      key: 'SAFE_RUNTIME_OK',
      status: 'WARN',
      detail: `Terdapat ${activeDlqCount} event aktif di Dead-Letter Queue (DLQ) yang perlu ditinjau.`,
    });
  } else if (params.isProductionMode && params.isDemoSandbox) {
    checks.push({
      key: 'SAFE_RUNTIME_OK',
      status: 'WARN',
      detail: 'Mode demo sandbox masih aktif bersamaan dengan flag produksi.',
    });
  } else {
    checks.push({
      key: 'SAFE_RUNTIME_OK',
      status: 'PASS',
      detail: 'Boundary PIN server-only aman, URL env valid, dan DLQ aktif kosong (0).',
    });
  }

  const failedChecks = checks.filter((c) => c.status === 'FAIL');
  const warnChecks = checks.filter((c) => c.status === 'WARN');
  const hasFail = failedChecks.length > 0;
  const hasWarn = warnChecks.length > 0;

  return {
    checks,
    failedChecks,
    warnChecks,
    hasFail,
    hasWarn,
    overallStatus: hasFail ? 'FAIL' : hasWarn ? 'WARN' : 'PASS',
  };
}
