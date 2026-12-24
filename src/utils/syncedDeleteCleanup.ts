import { DEMO_SANDBOX_PREFIX } from './demoSandbox';
import { PRESET_NAMESPACE_STORAGE_PREFIX } from './preflightEvaluator';
import { PROMO_STORAGE_KEY } from './promoEngine';
import { SCOPED_DOC_SEQ_STORAGE_KEY } from './terminalConfigUtils';

export const SIX_DIGIT_PIN_REGEX = /^\d{6}$/;
export const LEVEL_4_RESET_PHRASE = 'RESET TOTAL';

export type SyncedDeleteTargetType = 'ITEM' | 'BRANCH' | 'TERMINAL';

export interface SyncedDeleteCleanupResult {
  clearedKeys: string[];
  clearedNamespaces: string[];
  clearedSandboxKeys: string[];
}

export function sanitizeSixDigitPinInput(raw: string): string {
  return String(raw || '').replace(/\D/g, '').slice(0, 6);
}

export function isValidSixDigitPin(pin: string): boolean {
  return SIX_DIGIT_PIN_REGEX.test(String(pin || '').trim());
}

export function isValidLevel4ResetPhrase(phrase: string): boolean {
  return String(phrase || '').trim() === LEVEL_4_RESET_PHRASE;
}

function removeKeyEntriesMatchingToken(
  storage: Storage,
  storageKey: string,
  token: string,
  clearedKeys: string[]
): void {
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
    const upperToken = token.trim().toUpperCase();
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (upperToken && k.toUpperCase().includes(upperToken)) {
        changed = true;
      } else {
        next[k] = v;
      }
    }
    if (changed) {
      if (Object.keys(next).length === 0) {
        storage.removeItem(storageKey);
      } else {
        storage.setItem(storageKey, JSON.stringify(next));
      }
      clearedKeys.push(storageKey);
    }
  } catch {
    // ignore storage errors
  }
}

export function cleanupRelatedCachesOnDelete(params: {
  targetType: SyncedDeleteTargetType;
  targetId: string;
  targetLabel?: string;
  isLastItemOrEmpty?: boolean;
  clearNamespaces?: boolean;
  storagePrefix?: string;
}): SyncedDeleteCleanupResult {
  const clearedKeys: string[] = [];
  const clearedNamespaces: string[] = [];
  const clearedSandboxKeys: string[] = [];

  if (typeof window === 'undefined') {
    return { clearedKeys, clearedNamespaces, clearedSandboxKeys };
  }

  const cleanId = String(params.targetId || '').trim();
  const cleanLabel = String(params.targetLabel || '').trim();
  const prefix = params.storagePrefix || 'jacs_retailos_erp_v2_2_';

  const safeRemove = (store: Storage, key: string, bucket: string[] = clearedKeys) => {
    try {
      if (store.getItem(key) !== null) {
        store.removeItem(key);
        bucket.push(key);
      }
    } catch {
      // ignore storage errors
    }
  };

  try {
    const ls = window.localStorage;
    const ss = window.sessionStorage;

    if (params.targetType === 'ITEM') {
      safeRemove(ls, 'jacs_erp_products');
      safeRemove(ls, 'jacs_erp_inventory');
      safeRemove(ls, 'jacs_erp_stock_mutations');

      // Remove stale promo campaign entries targeting deleted SKU id
      [PROMO_STORAGE_KEY, `${DEMO_SANDBOX_PREFIX}promo_campaigns`].forEach((promoKey) => {
        try {
          const raw = ls.getItem(promoKey);
          if (!raw) return;
          const list = JSON.parse(raw);
          if (!Array.isArray(list)) return;
          const filtered = list.filter((c: any) => {
            const tv = String(c?.targetValue || '').trim().toUpperCase();
            return !cleanId || tv !== cleanId.toUpperCase();
          });
          if (filtered.length !== list.length) {
            ls.setItem(promoKey, JSON.stringify(filtered));
            clearedKeys.push(promoKey);
            window.dispatchEvent(new Event('jacs_promo_campaigns_updated'));
          }
        } catch {
          // ignore
        }
      });

      if (params.isLastItemOrEmpty) {
        safeRemove(ls, 'jacs_retailos_quarantine_rows_v1');
        safeRemove(ls, 'jacs_active_clearance_promos');
        window.dispatchEvent(new Event('jacs_quarantine_updated'));
      }
    }

    if (params.targetType === 'TERMINAL') {
      safeRemove(ls, 'jacs_erp_terminals');
      try {
        const rawBinding = ls.getItem('jacs_pos_station_binding_v1');
        if (rawBinding) {
          const binding = JSON.parse(rawBinding);
          const boundCode = String(binding?.stationCode || '').toUpperCase();
          if (
            params.isLastItemOrEmpty ||
            (cleanId && boundCode === cleanId.toUpperCase()) ||
            (cleanLabel && boundCode === cleanLabel.toUpperCase())
          ) {
            safeRemove(ls, 'jacs_pos_station_binding_v1');
          }
        }
      } catch {
        // ignore
      }

      if (cleanId) {
        removeKeyEntriesMatchingToken(ls, 'jacs_pos_receipt_seq_v1', cleanId, clearedKeys);
        removeKeyEntriesMatchingToken(ls, 'jacs_pos_held_orders_by_station_v1', cleanId, clearedKeys);
        removeKeyEntriesMatchingToken(ls, 'jacs_pos_station_carts_v1', cleanId, clearedKeys);
        removeKeyEntriesMatchingToken(ls, SCOPED_DOC_SEQ_STORAGE_KEY, cleanId, clearedKeys);
      }

      if (params.isLastItemOrEmpty) {
        safeRemove(ls, 'jacs_pos_receipt_seq_v1');
        safeRemove(ls, 'jacs_pos_held_orders_by_station_v1');
        safeRemove(ls, 'jacs_pos_station_carts_v1');
        safeRemove(ls, SCOPED_DOC_SEQ_STORAGE_KEY);
      }
    }

    if (params.targetType === 'BRANCH') {
      if (cleanId) {
        removeKeyEntriesMatchingToken(ls, SCOPED_DOC_SEQ_STORAGE_KEY, cleanId, clearedKeys);
      }
      if (params.isLastItemOrEmpty) {
        try {
          ls.setItem(`${prefix}branches`, '[]');
          clearedKeys.push(`${prefix}branches`);
        } catch {
          // ignore
        }
        safeRemove(ls, 'jacs_pos_station_binding_v1');
        safeRemove(ls, 'jacs_pos_receipt_seq_v1');
        safeRemove(ls, 'jacs_pos_held_orders_by_station_v1');
        safeRemove(ls, 'jacs_pos_station_carts_v1');
        safeRemove(ls, SCOPED_DOC_SEQ_STORAGE_KEY);
        safeRemove(ls, 'jacs_tenant_rent_contracts_v1');
        window.dispatchEvent(new Event('jacs_tenant_rent_updated'));
      }
    }

    // Always clean related sandbox keys matching target domain
    const sandboxMatchTokens =
      params.targetType === 'ITEM'
        ? ['products', 'inventory', 'stock_mutations', 'promo_campaigns']
        : params.targetType === 'BRANCH'
        ? ['branches', 'doc_seq']
        : ['terminals', 'shifts', 'held_orders', 'station_carts'];

    [ls, ss].forEach((store) => {
      const toRemoveSandbox: string[] = [];
      const toRemoveNs: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (!k) continue;
        if (k.startsWith(DEMO_SANDBOX_PREFIX)) {
          if (
            params.isLastItemOrEmpty ||
            params.clearNamespaces ||
            sandboxMatchTokens.some((tok) => k.toLowerCase().includes(tok))
          ) {
            toRemoveSandbox.push(k);
          }
        }
        if (
          k.startsWith(PRESET_NAMESPACE_STORAGE_PREFIX) &&
          (params.clearNamespaces || params.isLastItemOrEmpty)
        ) {
          toRemoveNs.push(k);
        }
      }
      toRemoveSandbox.forEach((k) => safeRemove(store, k, clearedSandboxKeys));
      toRemoveNs.forEach((k) => safeRemove(store, k, clearedNamespaces));
    });
  } catch {
    // ignore storage errors
  }

  return { clearedKeys, clearedNamespaces, clearedSandboxKeys };
}
