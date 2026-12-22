import { InternalChatDivisionKey, TerminalProfile, User } from '../types';

export type RbacRole = 'OWNER' | 'MANAGER' | 'WAREHOUSE' | 'CASHIER' | 'FINANCE' | 'PURCHASING' | 'HR';

export type RbacModuleId =
  | 'admin'
  | 'executive'
  | 'finance'
  | 'purchasing'
  | 'pos'
  | 'warehouse'
  | 'hr'
  | 'master-data'
  | 'team-chat'
  | 'security'
  | 'pure_distribution';

export type SupervisorActionType =
  | 'VOID_NOTA'
  | 'HAPUS_ITEM'
  | 'DISKON_MANUAL'
  | 'BUKA_LACI_KAS'
  | 'GANTI_PERAN';

export interface SupervisorPolicyConfig {
  supervisorPinHash: string;
  supervisorPinLength: number;
  requirePinForRemoveItem: boolean;
  requirePinForManualDiscount: boolean;
  requirePinForVoidReceipt: boolean;
  requirePinForOpenDrawer: boolean;
  hideHppForWarehouse: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface SupervisorApprovalResult {
  approverName: string;
  approverRole: 'OWNER' | 'MANAGER';
  reason: string;
  timestamp: string;
}

export interface RbacRoleMeta {
  role: RbacRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeDark: string;
  badgeLight: string;
  defaultModule: RbacModuleId;
  rank: number;
}

export const ACCESS_DENIED_HEADLINE =
  'Akses Ditolak — Modul ini khusus Owner / Supervisor';

export const TEAM_CHAT_ACCESS_DENIED_HEADLINE =
  'Akses Ditolak — Chat Internal khusus divisi PC/Laptop / Back-Office';

export const DEFAULT_SUPERVISOR_PIN = '123456';
export const RBAC_POLICY_STORAGE_KEY = 'jacs_rbac_supervisor_policy_v1';
export const RBAC_ACTIVE_ROLE_OVERRIDE_KEY = 'jacs_rbac_active_role_override_v1';
export const RBAC_POLICY_UPDATED_EVENT = 'jacs:rbac-policy-updated';

/**
 * Deterministic lightweight cryptographic-style salted hash (FNV-1a 64-bit hex pair)
 * for synchronous client-side PIN verification without storing plaintext PINs.
 */
export function hashSupervisorPinSync(rawPin: string): string {
  const cleaned = String(rawPin || '').replace(/\D/g, '').slice(0, 6);
  const salted = `jacs-erp-rbac-pin::${cleaned}::v1`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i * 17);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `pinh_${part1}${part2}`;
}

export const DEFAULT_SUPERVISOR_POLICY: SupervisorPolicyConfig = {
  supervisorPinHash: hashSupervisorPinSync(DEFAULT_SUPERVISOR_PIN),
  supervisorPinLength: DEFAULT_SUPERVISOR_PIN.length,
  requirePinForRemoveItem: true,
  requirePinForManualDiscount: true,
  requirePinForVoidReceipt: true,
  requirePinForOpenDrawer: true,
  hideHppForWarehouse: true,
  updatedAt: new Date(0).toISOString(),
  updatedBy: 'System Default',
};

export const RBAC_ROLE_META: Record<RbacRole, RbacRoleMeta> = {
  OWNER: {
    role: 'OWNER',
    label: 'Owner (Tata Kelola & Audit)',
    shortLabel: 'OWNER',
    description:
      'Tata kelola entitas: manajemen user/role, reset PIN supervisor, konfigurasi cloud/env, profil entitas, serta audit & laporan keuangan (read-only).',
    badgeDark: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    badgeLight: 'bg-amber-100 text-amber-900 border-amber-300',
    defaultModule: 'admin',
    rank: 5,
  },
  MANAGER: {
    role: 'MANAGER',
    label: 'Manager (Operasional 5 Divisi)',
    shortLabel: 'MANAGER',
    description:
      'Operasional lintas 5 divisi: switcher 5 divisi, approval CN/retur, Reversal Entry, lock/unlock Closing Period, & override kredit (tanpa ubah PIN/cloud).',
    badgeDark: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    badgeLight: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    defaultModule: 'executive',
    rank: 4,
  },
  WAREHOUSE: {
    role: 'WAREHOUSE',
    label: 'Admin Gudang',
    shortLabel: 'WAREHOUSE',
    description:
      'Akses khusus Dashboard Stok, Master Produk, dan Mutasi Gudang. Terblokir dari POS, Keuangan & SuperAdmin.',
    badgeDark: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    badgeLight: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    defaultModule: 'warehouse',
    rank: 2,
  },
  FINANCE: {
    role: 'FINANCE',
    label: 'Divisi Keuangan & Akuntansi',
    shortLabel: 'FINANCE',
    description:
      'Akses khusus modul Keuangan, Jurnal, Buku Besar, dan Laba Rugi.',
    badgeDark: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    badgeLight: 'bg-blue-100 text-blue-900 border-blue-300',
    defaultModule: 'finance',
    rank: 2,
  },
  PURCHASING: {
    role: 'PURCHASING',
    label: 'Divisi Pengadaan / PO',
    shortLabel: 'PURCHASING',
    description:
      'Akses khusus modul Pengadaan, Supplier, dan Purchase Order.',
    badgeDark: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    badgeLight: 'bg-purple-100 text-purple-900 border-purple-300',
    defaultModule: 'purchasing',
    rank: 2,
  },
  HR: {
    role: 'HR',
    label: 'Divisi SDM & Gaji',
    shortLabel: 'HR',
    description:
      'Akses khusus modul Human Resources, Penggajian & Absensi.',
    badgeDark: 'bg-pink-500/20 text-pink-300 border-pink-500/40',
    badgeLight: 'bg-pink-100 text-pink-900 border-pink-300',
    defaultModule: 'hr',
    rank: 2,
  },
  CASHIER: {
    role: 'CASHIER',
    label: 'Kasir Lapangan',
    shortLabel: 'CASHIER',
    description:
      'Akses khusus terminal Kasir POS. Modul manajemen, laporan keuangan, HPP & margin disembunyikan; aksi sensitif wajib PIN Supervisor.',
    badgeDark: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    badgeLight: 'bg-cyan-100 text-cyan-900 border-cyan-300',
    defaultModule: 'pos',
    rank: 1,
  },
};

export const RBAC_ALLOWED_MODULES: Record<RbacRole, RbacModuleId[]> = {
  OWNER: [
    'admin',
    'executive',
    'finance',
    'team-chat',
    'security',
    'pure_distribution',
  ],
  MANAGER: [
    'executive',
    'finance',
    'purchasing',
    'pos',
    'warehouse',
    'hr',
    'master-data',
    'team-chat',
    'security',
    'pure_distribution',
  ],
  WAREHOUSE: ['warehouse', 'team-chat', 'pure_distribution'],
  FINANCE: ['finance', 'team-chat', 'pure_distribution'],
  PURCHASING: ['purchasing', 'team-chat', 'pure_distribution'],
  HR: ['hr', 'team-chat', 'pure_distribution'],
  CASHIER: ['pos'],
};

export const RBAC_ROLE_LIST: RbacRole[] = [
  'OWNER',
  'MANAGER',
  'WAREHOUSE',
  'FINANCE',
  'PURCHASING',
  'HR',
  'CASHIER',
];

export const SUPERVISOR_ACTION_LABELS: Record<SupervisorActionType, string> = {
  VOID_NOTA: 'Void / Batalkan Nota',
  HAPUS_ITEM: 'Hapus Item Keranjang',
  DISKON_MANUAL: 'Diskon Manual / Ubah Harga',
  BUKA_LACI_KAS: 'Buka Laci Kas Tanpa Transaksi',
  GANTI_PERAN: 'Eskalasi / Ganti Peran Akun',
};

export function loadSupervisorPolicy(): SupervisorPolicyConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_SUPERVISOR_POLICY };
  try {
    const raw = window.localStorage.getItem(RBAC_POLICY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SUPERVISOR_POLICY };
    const parsed = JSON.parse(raw);
    return {
      supervisorPinHash:
        typeof parsed.supervisorPinHash === 'string' && parsed.supervisorPinHash.startsWith('pinh_')
          ? parsed.supervisorPinHash
          : DEFAULT_SUPERVISOR_POLICY.supervisorPinHash,
      supervisorPinLength:
        typeof parsed.supervisorPinLength === 'number' &&
        parsed.supervisorPinLength >= 4 &&
        parsed.supervisorPinLength <= 6
          ? parsed.supervisorPinLength
          : DEFAULT_SUPERVISOR_POLICY.supervisorPinLength,
      requirePinForRemoveItem:
        typeof parsed.requirePinForRemoveItem === 'boolean'
          ? parsed.requirePinForRemoveItem
          : true,
      requirePinForManualDiscount:
        typeof parsed.requirePinForManualDiscount === 'boolean'
          ? parsed.requirePinForManualDiscount
          : true,
      requirePinForVoidReceipt:
        typeof parsed.requirePinForVoidReceipt === 'boolean'
          ? parsed.requirePinForVoidReceipt
          : true,
      requirePinForOpenDrawer:
        typeof parsed.requirePinForOpenDrawer === 'boolean'
          ? parsed.requirePinForOpenDrawer
          : true,
      hideHppForWarehouse:
        typeof parsed.hideHppForWarehouse === 'boolean'
          ? parsed.hideHppForWarehouse
          : true,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : DEFAULT_SUPERVISOR_POLICY.updatedAt,
      updatedBy:
        typeof parsed.updatedBy === 'string'
          ? parsed.updatedBy
          : DEFAULT_SUPERVISOR_POLICY.updatedBy,
    };
  } catch {
    return { ...DEFAULT_SUPERVISOR_POLICY };
  }
}

export function saveSupervisorPolicy(
  partial: Partial<SupervisorPolicyConfig> & { newRawPin?: string },
  updatedBy = 'Owner / SuperAdmin'
): SupervisorPolicyConfig {
  const current = loadSupervisorPolicy();
  let nextPinHash = partial.supervisorPinHash ?? current.supervisorPinHash;
  let nextPinLength = partial.supervisorPinLength ?? current.supervisorPinLength;

  if (typeof partial.newRawPin === 'string') {
    const cleaned = partial.newRawPin.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length >= 4 && cleaned.length <= 6) {
      nextPinHash = hashSupervisorPinSync(cleaned);
      nextPinLength = cleaned.length;
    }
  }

  const next: SupervisorPolicyConfig = {
    ...current,
    ...partial,
    supervisorPinHash: nextPinHash,
    supervisorPinLength: nextPinLength,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RBAC_POLICY_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(RBAC_POLICY_UPDATED_EVENT, { detail: next }));
    } catch {
      // Ignore storage quota errors safely
    }
  }

  return next;
}

export function loadActiveRoleOverride(): RbacRole | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(RBAC_ACTIVE_ROLE_OVERRIDE_KEY);
    if (
      raw === 'MANAGER' ||
      raw === 'OWNER' ||
      raw === 'WAREHOUSE' ||
      raw === 'FINANCE' ||
      raw === 'PURCHASING' ||
      raw === 'HR' ||
      raw === 'CASHIER'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function saveActiveRoleOverride(role: RbacRole | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!role) {
      window.localStorage.removeItem(RBAC_ACTIVE_ROLE_OVERRIDE_KEY);
    } else {
      window.localStorage.setItem(RBAC_ACTIVE_ROLE_OVERRIDE_KEY, role);
    }
    window.dispatchEvent(new CustomEvent(RBAC_POLICY_UPDATED_EVENT, { detail: { role } }));
  } catch {
    // Ignore storage errors
  }
}

export function resolveRbacRole(
  user?: Partial<User> & { rbacRole?: RbacRole } | null,
  isSuperAdminAuthenticated?: boolean
): RbacRole {
  const override = loadActiveRoleOverride();
  if (override) {
    return override;
  }

  if (user?.rbacRole) {
    return user.rbacRole;
  }

  if (!user) {
    return isSuperAdminAuthenticated ? 'OWNER' : 'CASHIER';
  }

  const roleStr = String(user.role || '').toUpperCase().trim();
  const divisionStr = String(user.division || '').toUpperCase().trim();
  const nameStr = String(user.name || '').toUpperCase().trim();

  if (
    divisionStr === 'B2B_WAREHOUSE_LOGISTICS'
  ) {
    return 'WAREHOUSE';
  }
  if (
    divisionStr === 'B2B_AR_COLLECTION' ||
    divisionStr === 'B2B_FINANCE_GL'
  ) {
    return 'FINANCE';
  }
  if (
    divisionStr === 'B2B_SALES_CRM' ||
    divisionStr === 'B2B_PROCUREMENT_AP'
  ) {
    return 'PURCHASING';
  }

  if (
    roleStr === 'OWNER' ||
    roleStr === 'SUPER_ADMIN' ||
    roleStr === 'SUPERADMIN' ||
    roleStr.includes('SUPER ADMIN') ||
    roleStr.includes('OWNER') ||
    divisionStr === 'SUPER_ADMIN' ||
    divisionStr === 'OWNER'
  ) {
    return 'OWNER';
  }

  if (
    roleStr === 'FINANCE' ||
    divisionStr === 'FINANCE' ||
    roleStr.includes('FINANCE') ||
    roleStr.includes('KEUANGAN') ||
    divisionStr === 'KEUANGAN'
  ) {
    return 'FINANCE';
  }

  if (
    roleStr === 'PURCHASING' ||
    divisionStr === 'PURCHASING' ||
    roleStr.includes('PURCHASING') ||
    roleStr.includes('PEMBELIAN') ||
    divisionStr === 'PEMBELIAN'
  ) {
    return 'PURCHASING';
  }

  if (
    roleStr === 'HR' ||
    divisionStr === 'HR' ||
    roleStr.includes('HR') ||
    roleStr.includes('SDM') ||
    divisionStr === 'SDM'
  ) {
    return 'HR';
  }

  if (
    roleStr === 'MANAGER' ||
    roleStr === 'SUPERVISOR' ||
    roleStr.includes('MANAGER') ||
    roleStr.includes('MANAJER') ||
    roleStr.includes('SUPERVISOR') ||
    roleStr.includes('EXECUTIVE') ||
    divisionStr === 'EXECUTIVE'
  ) {
    return 'MANAGER';
  }

  if (
    roleStr === 'WAREHOUSE' ||
    roleStr.includes('GUDANG') ||
    roleStr.includes('WAREHOUSE') ||
    roleStr.includes('INVENTORY') ||
    divisionStr === 'WAREHOUSE'
  ) {
    return 'WAREHOUSE';
  }

  if (
    roleStr === 'CASHIER' ||
    roleStr === 'KASIR' ||
    roleStr.includes('KASIR') ||
    roleStr.includes('CASHIER') ||
    roleStr.includes('POS') ||
    divisionStr === 'POS' ||
    nameStr.includes('KASIR')
  ) {
    return 'CASHIER';
  }

  if (isSuperAdminAuthenticated) {
    return 'OWNER';
  }

  return 'CASHIER';
}

export function getAllowedModulesForRbacRole(role: RbacRole): RbacModuleId[] {
  return [...RBAC_ALLOWED_MODULES[role]];
}

export function canAccessModule(role: RbacRole, moduleId: string): boolean {
  return RBAC_ALLOWED_MODULES[role].includes(moduleId as RbacModuleId);
}

export function canViewCostAndMargin(
  role: RbacRole,
  policy: SupervisorPolicyConfig = loadSupervisorPolicy()
): boolean {
  if (role === 'OWNER' || role === 'MANAGER') return true;
  if (role === 'WAREHOUSE') return !policy.hideHppForWarehouse;
  return false; // CASHIER never sees HPP or profit margin
}

export function canViewWarehouseAssetValue(
  role: RbacRole,
  policy: SupervisorPolicyConfig = loadSupervisorPolicy()
): boolean {
  if (role === 'OWNER' || role === 'MANAGER') return true;
  if (role === 'WAREHOUSE') return !policy.hideHppForWarehouse;
  return false;
}

export function canManageGovernance(role: RbacRole): boolean {
  return role === 'OWNER';
}

export function canManageUsersAndRoles(role: RbacRole): boolean {
  return role === 'OWNER';
}

export function canResetSupervisorPin(role: RbacRole): boolean {
  return role === 'OWNER';
}

export function canConfigureCloudAndEnv(role: RbacRole): boolean {
  return role === 'OWNER';
}

export function canConfigureEntityProfile(role: RbacRole): boolean {
  return role === 'OWNER';
}

export function isOwnerReadOnlyOperational(role: RbacRole): boolean {
  return role === 'OWNER';
}

export function canUseRoleSwitcher(role: RbacRole): boolean {
  return role === 'OWNER' || role === 'MANAGER';
}

export function canEditSuperAdminCloudAndOwnerPin(role: RbacRole): boolean {
  return role === 'OWNER';
}

export function canUseExecutiveAi(role: RbacRole): boolean {
  return role === 'OWNER' || role === 'MANAGER';
}

export function canAccessInternalTeamChat(role: RbacRole): boolean {
  return role !== 'CASHIER';
}

// ============================================================================
// PURE B2B DISTRIBUTION — 5 DIVISIONS & MANAGER HIGHEST AUTHORITY RBAC
// ============================================================================
export type B2bDivisionId =
  | 'sales_crm'
  | 'warehouse_logistics'
  | 'ar_collection'
  | 'procurement_ap'
  | 'finance_gl';

export type B2bScopedFeatureId =
  | 'so'
  | 'outlets'
  | 'promo'
  | 'gudang'
  | 'armada'
  | 'grn_karantina'
  | 'tagihan'
  | 'qris_giro'
  | 'cn'
  | 'po_prinsipal'
  | 'ap'
  | 'jurnal'
  | 'coa'
  | 'pl_neraca';

export interface B2bDivisionFeatureMeta {
  id: B2bScopedFeatureId;
  label: string;
}

export interface B2bDivisionMeta {
  id: B2bDivisionId;
  label: string;
  subtitle: string;
  roleTitle: string;
  features: B2bDivisionFeatureMeta[];
  defaultFeature: B2bScopedFeatureId;
}

export const B2B_ACTIVE_DIVISION_STORAGE_KEY = 'jacs_b2b_active_division_v2';
export const B2B_DIVISION_UPDATED_EVENT = 'jacs_b2b_division_changed';

export const B2B_DIVISIONS_META: B2bDivisionMeta[] = [
  {
    id: 'sales_crm',
    label: 'Sales & CRM',
    subtitle: 'SO, Outlet & Promo',
    roleTitle: 'Sales & CRM B2B',
    features: [
      { id: 'so', label: 'SO' },
      { id: 'outlets', label: 'Outlet' },
      { id: 'promo', label: 'Promo' },
    ],
    defaultFeature: 'so',
  },
  {
    id: 'warehouse_logistics',
    label: 'Warehouse & Logistics',
    subtitle: 'Gudang, Armada & GRN/Karantina',
    roleTitle: 'Warehouse & Logistics B2B',
    features: [
      { id: 'gudang', label: 'Gudang' },
      { id: 'armada', label: 'Armada' },
      { id: 'grn_karantina', label: 'GRN/Karantina' },
    ],
    defaultFeature: 'gudang',
  },
  {
    id: 'ar_collection',
    label: 'AR & Collection',
    subtitle: 'Tagihan, QRIS/Giro & CN',
    roleTitle: 'AR & Collection B2B',
    features: [
      { id: 'tagihan', label: 'Tagihan' },
      { id: 'qris_giro', label: 'QRIS/Giro' },
      { id: 'cn', label: 'CN' },
    ],
    defaultFeature: 'tagihan',
  },
  {
    id: 'procurement_ap',
    label: 'Procurement & AP',
    subtitle: 'PO Prinsipal & AP',
    roleTitle: 'Procurement & AP B2B',
    features: [
      { id: 'po_prinsipal', label: 'PO Prinsipal' },
      { id: 'ap', label: 'AP' },
    ],
    defaultFeature: 'po_prinsipal',
  },
  {
    id: 'finance_gl',
    label: 'Finance & GL',
    subtitle: 'Jurnal, COA & P&L & Neraca',
    roleTitle: 'Finance & GL B2B',
    features: [
      { id: 'jurnal', label: 'Jurnal' },
      { id: 'coa', label: 'COA' },
      { id: 'pl_neraca', label: 'P&L & Neraca' },
    ],
    defaultFeature: 'jurnal',
  },
];

export function isManagerAuthority(role: RbacRole): boolean {
  return role === 'MANAGER';
}

export function canSwitchB2bDivisions(role: RbacRole): boolean {
  return isManagerAuthority(role);
}

export function canApproveB2bCreditNote(role: RbacRole): boolean {
  return isManagerAuthority(role);
}

export function canReverseB2bJournal(role: RbacRole): boolean {
  return isManagerAuthority(role);
}

export function canManageClosingPeriod(role: RbacRole): boolean {
  return isManagerAuthority(role);
}

export function canOverrideB2bCreditLimit(role: RbacRole): boolean {
  return isManagerAuthority(role);
}

export function getB2bDivisionMeta(divId: B2bDivisionId): B2bDivisionMeta {
  return B2B_DIVISIONS_META.find((d) => d.id === divId) || B2B_DIVISIONS_META[0];
}

export function isFeatureInB2bDivision(
  divId: B2bDivisionId,
  featureId: string
): featureId is B2bScopedFeatureId {
  return getB2bDivisionMeta(divId).features.some((f) => f.id === featureId);
}

export function loadSavedB2bDivision(): B2bDivisionId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.sessionStorage?.getItem(B2B_ACTIVE_DIVISION_STORAGE_KEY) ||
      window.localStorage?.getItem(B2B_ACTIVE_DIVISION_STORAGE_KEY);
    if (
      raw === 'sales_crm' ||
      raw === 'warehouse_logistics' ||
      raw === 'ar_collection' ||
      raw === 'procurement_ap' ||
      raw === 'finance_gl'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage read errors safely
  }
  return null;
}

export function saveB2bDivision(divId: B2bDivisionId | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!divId) {
      window.sessionStorage?.removeItem(B2B_ACTIVE_DIVISION_STORAGE_KEY);
      window.localStorage?.removeItem(B2B_ACTIVE_DIVISION_STORAGE_KEY);
    } else {
      window.sessionStorage?.setItem(B2B_ACTIVE_DIVISION_STORAGE_KEY, divId);
      window.localStorage?.setItem(B2B_ACTIVE_DIVISION_STORAGE_KEY, divId);
    }
    window.dispatchEvent(new CustomEvent(B2B_DIVISION_UPDATED_EVENT, { detail: { division: divId } }));
  } catch {
    // Ignore storage write errors safely
  }
}

export function resolveB2bDivisionForUser(
  user?: Partial<User> | null,
  role?: RbacRole
): B2bDivisionId {
  if (role === 'OWNER') return 'finance_gl';
  const b2bDiv = String(user?.b2bDivision || '').toLowerCase().trim();
  if (
    b2bDiv === 'sales_crm' ||
    b2bDiv === 'warehouse_logistics' ||
    b2bDiv === 'ar_collection' ||
    b2bDiv === 'procurement_ap' ||
    b2bDiv === 'finance_gl'
  ) {
    return b2bDiv;
  }

  const divStr = String(user?.division || '').toUpperCase().trim();
  if (divStr === 'B2B_SALES_CRM' || divStr === 'SALES_CRM') return 'sales_crm';
  if (divStr === 'B2B_WAREHOUSE_LOGISTICS' || divStr === 'WAREHOUSE_LOGISTICS' || divStr === 'WAREHOUSE') {
    return 'warehouse_logistics';
  }
  if (divStr === 'B2B_AR_COLLECTION' || divStr === 'AR_COLLECTION') return 'ar_collection';
  if (divStr === 'B2B_PROCUREMENT_AP' || divStr === 'PROCUREMENT_AP' || divStr === 'PURCHASING') {
    return 'procurement_ap';
  }
  if (divStr === 'B2B_FINANCE_GL' || divStr === 'FINANCE_GL' || divStr === 'FINANCE') {
    return 'finance_gl';
  }

  const saved = loadSavedB2bDivision();
  if (saved) return saved;

  if (role === 'WAREHOUSE') return 'warehouse_logistics';
  if (role === 'PURCHASING') return 'procurement_ap';
  if (role === 'FINANCE') return 'finance_gl';
  return 'sales_crm';
}

export function getDivisionKeyFromThreadId(threadId: string): InternalChatDivisionKey | null {
  switch (threadId) {
    case 'div:warehouse':
      return 'WAREHOUSE';
    case 'div:purchasing':
      return 'PURCHASING';
    case 'div:finance':
      return 'FINANCE';
    case 'div:management':
      return 'MANAGEMENT';
    default:
      return null;
  }
}

export function canAccessPrivateChatDivision(
  divisionKey: InternalChatDivisionKey,
  role: RbacRole,
  user?: User | null
): boolean {
  if (role === 'CASHIER') return false;
  if (role === 'OWNER' || role === 'MANAGER') return true;

  const descriptor = `${user?.role || ''} ${user?.name || ''}`.toLowerCase();
  const isFinanceStaff = /finance|keuangan|akuntansi|accounting|audit/.test(descriptor);
  const isPurchasingOnly =
    /purchasing|pembelian|procurement/.test(descriptor) &&
    !/gudang|warehouse|logistik/.test(descriptor);

  if (divisionKey === 'MANAGEMENT') return false;
  if (divisionKey === 'FINANCE') return isFinanceStaff;
  if (divisionKey === 'PURCHASING') return !isFinanceStaff;
  if (divisionKey === 'WAREHOUSE') return !isFinanceStaff && !isPurchasingOnly;
  return false;
}

export function isSupervisorOrOwner(role: RbacRole): boolean {
  return role === 'MANAGER' || role === 'OWNER';
}

export function requiresRoleEscalationPin(
  fromRole: RbacRole,
  toRole: RbacRole
): boolean {
  if (fromRole === toRole) return false;
  return RBAC_ROLE_META[toRole].rank > RBAC_ROLE_META[fromRole].rank;
}

export function shouldRequireSupervisorPinForAction(
  role: RbacRole,
  actionType: SupervisorActionType,
  policy: SupervisorPolicyConfig = loadSupervisorPolicy()
): boolean {
  if (actionType === 'GANTI_PERAN') return true;
  if (isSupervisorOrOwner(role)) return false;

  switch (actionType) {
    case 'HAPUS_ITEM':
      return policy.requirePinForRemoveItem;
    case 'DISKON_MANUAL':
      return policy.requirePinForManualDiscount;
    case 'VOID_NOTA':
      return policy.requirePinForVoidReceipt;
    case 'BUKA_LACI_KAS':
      return policy.requirePinForOpenDrawer;
    default:
      return true;
  }
}

export function verifySupervisorAuthorizationPin(
  inputPin: string,
  users: Array<Partial<User>> = [],
  managementAuthPin?: string
): {
  valid: boolean;
  approverName: string;
  approverRole: 'OWNER' | 'MANAGER';
} {
  const cleaned = String(inputPin || '').replace(/\D/g, '').slice(0, 6);
  if (cleaned.length < 4 || cleaned.length > 6) {
    return { valid: false, approverName: '', approverRole: 'MANAGER' };
  }

  const policy = loadSupervisorPolicy();
  const inputHash = hashSupervisorPinSync(cleaned);

  // 1. Check user-specific Owner / Manager PINs first to capture exact approver identity
  for (const u of users || []) {
    const userPin = String(u.pin || '').replace(/\D/g, '');
    if (!userPin || userPin !== cleaned) continue;
    const roleStr = String(u.role || '').toUpperCase();
    const divStr = String(u.division || '').toUpperCase();
    const isOwnerUser =
      roleStr.includes('SUPER') ||
      roleStr.includes('OWNER') ||
      divStr === 'SUPER_ADMIN';
    const isManagerUser =
      roleStr.includes('MANAGER') ||
      roleStr.includes('MANAJER') ||
      roleStr.includes('SUPERVISOR') ||
      divStr === 'EXECUTIVE';
    if (isOwnerUser || isManagerUser) {
      return {
        valid: true,
        approverName: u.name || (isOwnerUser ? 'Owner / SuperAdmin' : 'Manajer Toko'),
        approverRole: isOwnerUser ? 'OWNER' : 'MANAGER',
      };
    }
  }

  // 2. Check configured Supervisor PIN hash in policy (default 123456)
  if (inputHash === policy.supervisorPinHash) {
    const ownerUser = (users || []).find((u) => {
      const r = String(u.role || '').toUpperCase();
      return r.includes('OWNER') || r.includes('SUPER');
    });
    return {
      valid: true,
      approverName: ownerUser?.name || 'Owner / Supervisor Toko',
      approverRole: 'OWNER',
    };
  }

  // 3. Check AppContext managementAuthPin (for seamless sync with legacy 6-digit PIN)
  const cleanedMgmtPin = String(managementAuthPin || '').replace(/\D/g, '');
  if (cleanedMgmtPin.length >= 4 && cleaned === cleanedMgmtPin) {
    return {
      valid: true,
      approverName: 'Owner / Manajemen Toko',
      approverRole: 'OWNER',
    };
  }

  return { valid: false, approverName: '', approverRole: 'MANAGER' };
}

export function buildSupervisorAuditMessage(params: {
  actionType: SupervisorActionType;
  cashierName: string;
  amount?: number;
  approverName: string;
  approverRole: 'OWNER' | 'MANAGER';
  reason?: string;
  detail?: string;
  timestamp?: string;
}): string {
  const ts = params.timestamp || new Date().toISOString();
  const formattedTime = new Date(ts).toLocaleString('id-ID', {
    dateStyle: 'short',
    timeStyle: 'medium',
  });
  const label = SUPERVISOR_ACTION_LABELS[params.actionType];
  const amountStr =
    typeof params.amount === 'number'
      ? `Rp ${Math.round(params.amount).toLocaleString('id-ID')}`
      : 'Rp 0';
  const parts = [
    `[OTORISASI SUPERVISOR: ${label}]`,
    `Waktu: ${formattedTime}`,
    `Kasir: ${params.cashierName}`,
    `Nominal: ${amountStr}`,
    `Disetujui Oleh: ${params.approverName} (${params.approverRole})`,
  ];
  if (params.reason) parts.push(`Alasan: ${params.reason}`);
  if (params.detail) parts.push(`Detail: ${params.detail}`);
  return parts.join(' | ');
}

export function createRoleProfileUser(
  role: RbacRole,
  existingUsers: User[] = []
): User {
  const found = (existingUsers || []).find((u) => {
    const r = String(u.role || '').toUpperCase();
    const d = String(u.division || '').toUpperCase();
    if (role === 'OWNER') return r.includes('SUPER') || r.includes('OWNER') || d === 'SUPER_ADMIN';
    if (role === 'MANAGER') return r.includes('MANAGER') || r.includes('MANAJER') || r.includes('SUPERVISOR');
    if (role === 'WAREHOUSE') return r.includes('GUDANG') || r.includes('WAREHOUSE') || d === 'WAREHOUSE';
    if (role === 'FINANCE') return r.includes('FINANCE') || d === 'FINANCE';
    if (role === 'PURCHASING') return r.includes('PURCHASING') || d === 'PURCHASING';
    if (role === 'HR') return r.includes('HR') || d === 'HR';
    return r.includes('KASIR') || r.includes('CASHIER') || d === 'POS';
  });

  if (found) {
    return {
      ...found,
      role:
        role === 'OWNER'
          ? 'Super Admin'
          : role === 'MANAGER'
          ? 'Manager'
          : role === 'WAREHOUSE'
          ? 'Inventory Staff'
          : role === 'FINANCE'
          ? 'Finance Staff'
          : role === 'PURCHASING'
          ? 'Purchasing Staff'
          : role === 'HR'
          ? 'HR Staff'
          : 'Kasir',
      division:
        role === 'OWNER'
          ? 'SUPER_ADMIN'
          : role === 'MANAGER'
          ? 'EXECUTIVE'
          : role === 'WAREHOUSE'
          ? 'WAREHOUSE'
          : role === 'FINANCE'
          ? 'FINANCE'
          : role === 'PURCHASING'
          ? 'PURCHASING'
          : role === 'HR'
          ? 'HR'
          : 'POS',
    };
  }

  const defaults: Record<RbacRole, User> = {
    OWNER: {
      id: 'rbac-owner-01',
      user_id: 'rbac-owner-01',
      name: 'Owner / SuperAdmin',
      email: 'owner@jacs-retail.local',
      status: 'Active',
      role: 'Super Admin',
      division: 'SUPER_ADMIN',
      pin: DEFAULT_SUPERVISOR_PIN,
    },
    MANAGER: {
      id: 'rbac-manager-01',
      user_id: 'rbac-manager-01',
      name: 'Manajer Toko (Supervisor)',
      email: 'manager@jacs-retail.local',
      status: 'Active',
      role: 'Manager',
      division: 'EXECUTIVE',
      pin: DEFAULT_SUPERVISOR_PIN,
    },
    WAREHOUSE: {
      id: 'rbac-warehouse-01',
      user_id: 'rbac-warehouse-01',
      name: 'Admin Gudang',
      email: 'warehouse@jacs-retail.local',
      status: 'Active',
      role: 'Inventory Staff',
      division: 'WAREHOUSE',
      pin: '2222',
    },
    FINANCE: {
      id: 'rbac-finance-01',
      user_id: 'rbac-finance-01',
      name: 'Staf Keuangan & Akuntansi',
      email: 'finance@jacs-retail.local',
      status: 'Active',
      role: 'Finance Staff',
      division: 'FINANCE',
      pin: '3333',
    },
    PURCHASING: {
      id: 'rbac-purchasing-01',
      user_id: 'rbac-purchasing-01',
      name: 'Staf Pengadaan & PO',
      email: 'purchasing@jacs-retail.local',
      status: 'Active',
      role: 'Purchasing Staff',
      division: 'PURCHASING',
      pin: '4444',
    },
    HR: {
      id: 'rbac-hr-01',
      user_id: 'rbac-hr-01',
      name: 'Staf SDM & Gaji',
      email: 'hr@jacs-retail.local',
      status: 'Active',
      role: 'HR Staff',
      division: 'HR',
      pin: '5555',
    },
    CASHIER: {
      id: 'rbac-cashier-01',
      user_id: 'rbac-cashier-01',
      name: 'Kasir Lapangan 01',
      email: 'cashier@jacs-retail.local',
      status: 'Active',
      role: 'Kasir',
      division: 'POS',
      pin: '1111',
    },
  };

  return defaults[role];
}

// ==========================================
// RBAC x TERMINAL PROFILE ACTION-LAYER GUARD
// ==========================================

export type TerminalActionId =
  | 'CREATE_B2B_INVOICE'
  | 'APPROVE_CREDIT_OVERRIDE'
  | 'DISPATCH_DO'
  | 'EDIT_PRICE_TIER'
  | 'EDIT_DISCOUNT'
  | 'ISSUE_CREDIT_TERMS';

export const TERMINAL_ACTION_LIST: TerminalActionId[] = [
  'CREATE_B2B_INVOICE',
  'APPROVE_CREDIT_OVERRIDE',
  'DISPATCH_DO',
  'EDIT_PRICE_TIER',
  'EDIT_DISCOUNT',
  'ISSUE_CREDIT_TERMS',
];

export const TERMINAL_ACTION_LABELS: Record<TerminalActionId, string> = {
  CREATE_B2B_INVOICE: 'Buat Faktur B2B',
  APPROVE_CREDIT_OVERRIDE: 'Override Limit Kredit',
  DISPATCH_DO: 'Dispatch DO / Armada',
  EDIT_PRICE_TIER: 'Ubah Tier Harga',
  EDIT_DISCOUNT: 'Diskon Manual',
  ISSUE_CREDIT_TERMS: 'Terbitkan Termin Tempo',
};

export interface TerminalActionEvaluation {
  allowed: boolean;
  code?:
    | 'ALLOWED'
    | 'LANE_RESTRICTED'
    | 'ROLE_DENIED'
    | 'TERMINAL_PERMISSION_DENIED'
    | 'SUPERVISOR_PIN_REQUIRED';
  requiresPin?: boolean;
  pendingStatus?: 'PENDING_SYNC' | 'PENDING_CREDIT_CHECK';
  reason?: string;
}

export function evaluateTerminalActionPermission(
  role: RbacRole,
  terminal: TerminalProfile | null | undefined,
  action: TerminalActionId,
  options?: { hasSupervisorPinApproval?: boolean; isOffline?: boolean }
): TerminalActionEvaluation {
  const lane = terminal?.lane_profile;
  const perms = terminal?.permissions;
  const hasPin = Boolean(options?.hasSupervisorPinApproval);
  const isOffline = Boolean(options?.isOffline);

  // 1. Hard lane restrictions (enforced at service & action layer regardless of UI visibility or role)
  if (lane === 'DO_DISPATCH') {
    if (action === 'EDIT_PRICE_TIER' || action === 'EDIT_DISCOUNT') {
      return {
        allowed: false,
        code: 'LANE_RESTRICTED',
        reason: 'Loket DO_DISPATCH dilarang mengubah harga, tier harga, atau diskon.',
      };
    }
    if (action === 'ISSUE_CREDIT_TERMS') {
      return {
        allowed: false,
        code: 'LANE_RESTRICTED',
        reason: 'Loket DO_DISPATCH dilarang mengubah atau menerbitkan termin tempo.',
      };
    }
  }

  if (lane === 'B2B_CASH' && action === 'ISSUE_CREDIT_TERMS') {
    return {
      allowed: false,
      code: 'LANE_RESTRICTED',
      reason: 'Loket B2B_CASH khusus transaksi tunai/QRIS dan tidak boleh menerbitkan faktur tempo baru.',
    };
  }

  // 2. Role permission baseline (intersection with RBAC role matrix)
  const roleAllowed: Record<TerminalActionId, boolean> = {
    CREATE_B2B_INVOICE: role === 'OWNER' || role === 'MANAGER' || role === 'CASHIER' || role === 'FINANCE',
    APPROVE_CREDIT_OVERRIDE: role === 'OWNER' || role === 'MANAGER',
    DISPATCH_DO: role === 'OWNER' || role === 'MANAGER' || role === 'WAREHOUSE' || role === 'CASHIER',
    EDIT_PRICE_TIER: role === 'OWNER' || role === 'MANAGER' || role === 'CASHIER',
    EDIT_DISCOUNT: role === 'OWNER' || role === 'MANAGER' || role === 'CASHIER',
    ISSUE_CREDIT_TERMS: role === 'OWNER' || role === 'MANAGER' || role === 'FINANCE' || role === 'CASHIER',
  };

  // 3. B2B_INVOICE credit override always requires explicit approval/PIN
  if (lane === 'B2B_INVOICE' && action === 'APPROVE_CREDIT_OVERRIDE') {
    if (hasPin || role === 'MANAGER' || role === 'OWNER') {
      return {
        allowed: true,
        code: 'ALLOWED',
        pendingStatus: isOffline ? 'PENDING_CREDIT_CHECK' : undefined,
      };
    }
    return {
      allowed: false,
      code: 'SUPERVISOR_PIN_REQUIRED',
      requiresPin: true,
      pendingStatus: 'PENDING_CREDIT_CHECK',
      reason: 'Override limit kredit pada loket B2B_INVOICE wajib approval/PIN otorisasi Manager.',
    };
  }

  if (!roleAllowed[action]) {
    return {
      allowed: false,
      code: 'ROLE_DENIED',
      reason: `Peran ${role} tidak memiliki hak aksi ${action}.`,
    };
  }

  // 4. Intersection with terminal.permissions
  if (perms) {
    if (action === 'CREATE_B2B_INVOICE' && !perms.can_create_b2b_invoice) {
      return {
        allowed: false,
        code: 'TERMINAL_PERMISSION_DENIED',
        reason: `Loket ${terminal.terminal_code} (${lane}) tidak mengizinkan penerbitan faktur B2B.`,
      };
    }
    if (action === 'APPROVE_CREDIT_OVERRIDE' && !perms.can_approve_credit_override && !hasPin) {
      return {
        allowed: false,
        code: 'SUPERVISOR_PIN_REQUIRED',
        requiresPin: true,
        pendingStatus: 'PENDING_CREDIT_CHECK',
        reason: `Loket ${terminal.terminal_code} (${lane}) wajib approval/PIN untuk override limit kredit.`,
      };
    }
    if (action === 'DISPATCH_DO' && !perms.can_dispatch_do) {
      return {
        allowed: false,
        code: 'TERMINAL_PERMISSION_DENIED',
        reason: `Loket ${terminal.terminal_code} (${lane}) tidak memiliki izin dispatch DO / surat jalan.`,
      };
    }
    if ((action === 'EDIT_PRICE_TIER' || action === 'EDIT_DISCOUNT') && !perms.can_edit_price_tier) {
      return {
        allowed: false,
        code: 'TERMINAL_PERMISSION_DENIED',
        reason: `Loket ${terminal.terminal_code} (${lane}) tidak mengizinkan ubah harga/tier/diskon.`,
      };
    }
    if (action === 'ISSUE_CREDIT_TERMS' && !perms.can_issue_credit_terms) {
      return {
        allowed: false,
        code: 'TERMINAL_PERMISSION_DENIED',
        reason: `Loket ${terminal.terminal_code} (${lane}) tidak mengizinkan penerbitan termin tempo baru.`,
      };
    }
  }

  return {
    allowed: true,
    code: 'ALLOWED',
    pendingStatus: isOffline ? 'PENDING_SYNC' : undefined,
  };
}

export interface TerminalServiceGuardContext {
  role: RbacRole;
  terminal: TerminalProfile;
  action: TerminalActionId;
  deviceId: string;
  hasSupervisorPinApproval?: boolean;
  isOffline?: boolean;
}

export interface TerminalServiceGuardResult extends TerminalActionEvaluation {
  code:
    | 'ALLOWED'
    | 'LANE_RESTRICTED'
    | 'ROLE_DENIED'
    | 'TERMINAL_PERMISSION_DENIED'
    | 'SUPERVISOR_PIN_REQUIRED';
  role: RbacRole;
  terminalCode: string;
  laneProfile: TerminalProfile['lane_profile'];
  pinScope: 'TERMINAL_SESSION';
  deviceId: string;
  action: TerminalActionId;
  timestamp: string;
}

export function assertTerminalServicePermission(
  ctx: TerminalServiceGuardContext
): TerminalServiceGuardResult {
  const evalResult = evaluateTerminalActionPermission(ctx.role, ctx.terminal, ctx.action, {
    hasSupervisorPinApproval: ctx.hasSupervisorPinApproval,
    isOffline: ctx.isOffline,
  });
  return {
    ...evalResult,
    code: evalResult.code || (evalResult.allowed ? 'ALLOWED' : 'TERMINAL_PERMISSION_DENIED'),
    role: ctx.role,
    terminalCode: ctx.terminal.terminal_code,
    laneProfile: ctx.terminal.lane_profile,
    pinScope: ctx.terminal.pin_scope || 'TERMINAL_SESSION',
    deviceId: ctx.deviceId,
    action: ctx.action,
    timestamp: new Date().toISOString(),
  };
}
