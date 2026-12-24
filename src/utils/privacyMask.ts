import { useCallback, useEffect, useState } from 'react';
import {
  RbacRole,
  canManageClosingPeriod,
  isOwnerReadOnlyOperational,
} from './rbacPermissions';

export const FINANCIAL_PRIVACY_MASK_KEY = 'jacs_financial_privacy_mask_v1';
export const LEGACY_HUB_PRIVACY_KEY = 'jacs_hub_privacy_mode_v1';
export const PRIVACY_MASK_CHANGED_EVENT = 'jacs_privacy_mask_changed';
export const LEGACY_HUB_PRIVACY_EVENT = 'jacs_hub_privacy_mode_changed';

export const MASKED_IDR_PLACEHOLDER = 'Rp ••••••';
export const MASKED_GENERIC_PLACEHOLDER = '••••••••';

/**
 * Default is ON (true) for all financial amounts & balances outside an
 * explicitly unlocked session (`sessionStorage` value === 'false').
 */
export function isFinancialPrivacyMaskOn(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.sessionStorage.getItem(FINANCIAL_PRIVACY_MASK_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setFinancialPrivacyMaskOn(masked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const value = masked ? 'true' : 'false';
    window.sessionStorage.setItem(FINANCIAL_PRIVACY_MASK_KEY, value);
    window.sessionStorage.setItem(LEGACY_HUB_PRIVACY_KEY, value);
    window.dispatchEvent(new Event(PRIVACY_MASK_CHANGED_EVENT));
    window.dispatchEvent(new Event(LEGACY_HUB_PRIVACY_EVENT));
  } catch {
    // Ignore storage errors safely
  }
}

export function resetPrivacyMaskToLocked(): void {
  setFinancialPrivacyMaskOn(true);
}

export function maskCurrencyText(formatted: string, masked: boolean): string {
  return masked ? MASKED_IDR_PLACEHOLDER : formatted;
}

export function formatMaskedIdr(
  amount: number,
  masked: boolean,
  formatter?: (value: number) => string
): string {
  if (masked) return MASKED_IDR_PLACEHOLDER;
  if (formatter) return formatter(amount);
  const abs = Math.abs(Math.round(Number(amount) || 0));
  const prefix = amount < 0 ? '-Rp ' : 'Rp ';
  return `${prefix}${abs.toLocaleString('id-ID')}`;
}

export function useFinancialPrivacyMask() {
  const [isMasked, setIsMaskedState] = useState<boolean>(() => isFinancialPrivacyMaskOn());

  useEffect(() => {
    const sync = () => {
      setIsMaskedState(isFinancialPrivacyMaskOn());
    };
    window.addEventListener(PRIVACY_MASK_CHANGED_EVENT, sync);
    window.addEventListener(LEGACY_HUB_PRIVACY_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PRIVACY_MASK_CHANGED_EVENT, sync);
      window.removeEventListener(LEGACY_HUB_PRIVACY_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setMasked = useCallback((next: boolean) => {
    setFinancialPrivacyMaskOn(next);
    setIsMaskedState(next);
  }, []);

  const maskIdr = useCallback(
    (amount: number, formatter?: (value: number) => string) =>
      formatMaskedIdr(amount, isMasked, formatter),
    [isMasked]
  );

  const maskText = useCallback(
    (value: string, placeholder: string = MASKED_GENERIC_PLACEHOLDER) =>
      isMasked ? placeholder : value,
    [isMasked]
  );

  return {
    isMasked,
    setMasked,
    maskIdr,
    maskText,
  };
}

export interface FinanceSensitiveActionPolicy {
  canCreateManualJournal: boolean;
  canRunGlReRun: boolean;
  canExportGl: boolean;
  canManageClosing: boolean;
  isReadOnlyAudit: boolean;
  showSensitiveMenu: boolean;
}

/**
 * RBAC policy layer for sensitive Finance / GL actions built strictly on top of
 * `rbacPermissions.ts` without modifying protected permission contracts.
 */
export function getFinanceSensitiveActionPolicy(
  role: RbacRole
): FinanceSensitiveActionPolicy {
  const isReadOnlyAudit = isOwnerReadOnlyOperational(role);
  const isManagerOrFinance = role === 'MANAGER' || role === 'FINANCE';
  return {
    canCreateManualJournal: isManagerOrFinance && !isReadOnlyAudit,
    canRunGlReRun: isManagerOrFinance && !isReadOnlyAudit,
    canExportGl: role === 'MANAGER' || role === 'FINANCE' || role === 'OWNER',
    canManageClosing: canManageClosingPeriod(role),
    isReadOnlyAudit,
    showSensitiveMenu: role === 'MANAGER' || role === 'FINANCE' || role === 'OWNER',
  };
}
