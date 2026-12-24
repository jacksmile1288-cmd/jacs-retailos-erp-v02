export const CLEAN_EPOCH_STORAGE_KEY = 'jacs_clean_epoch_v1';
export const AUTO_PULL_ENABLED_STORAGE_KEY = 'jacs_auto_pull_enabled_v1';

function parseNonNegativeEpoch(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) return null;
  return num;
}

export function getCleanEpoch(): number {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(CLEAN_EPOCH_STORAGE_KEY);
    return parseNonNegativeEpoch(raw) ?? 0;
  } catch {
    return 0;
  }
}

export function bumpCleanEpoch(): number {
  const next = getCleanEpoch() + 1;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLEAN_EPOCH_STORAGE_KEY, String(next));
    }
  } catch {
    // ignore storage errors
  }
  return next;
}

export function isAutoPullEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(AUTO_PULL_ENABLED_STORAGE_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
    return true;
  } catch {
    return true;
  }
}

export function persistAutoPullEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTO_PULL_ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Menolak payload cloud/cache yang memiliki epoch lebih lama dari cleanEpoch aktif
 * (atau tanpa cleanEpoch saat cleanEpoch > 0 setelah Clean Total dijalankan).
 */
export function shouldIgnorePayloadByEpoch(
  payloadEpoch: unknown,
  activeEpoch: number = getCleanEpoch()
): boolean {
  const safeActive = parseNonNegativeEpoch(activeEpoch) ?? 0;
  if (safeActive <= 0) return false;
  const incoming = parseNonNegativeEpoch(payloadEpoch);
  if (incoming === null) return true;
  return incoming < safeActive;
}

export function stampWithCleanEpoch<T extends Record<string, any>>(
  payload: T,
  epoch: number = getCleanEpoch()
): T & { cleanEpoch: number } {
  return {
    ...payload,
    cleanEpoch: epoch,
  };
}
