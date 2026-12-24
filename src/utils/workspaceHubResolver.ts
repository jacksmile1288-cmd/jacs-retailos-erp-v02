import { B2bDivisionId } from './rbacPermissions';
import {
  PRESET_NAMESPACE_STORAGE_PREFIX,
  RegulatedPresetId,
  ValidEntryRoute,
} from './preflightEvaluator';

export type WorkspaceHubCardId =
  | 'manager'
  | 'hr'
  | 'warehouse'
  | 'finance'
  | 'pos_locked'
  | 'purchasing'
  | 'b2b_distribution'
  | 'pos_workspace'
  | 'pos_lane'
  | 'stock_cashier'
  | 'workspace_switcher'
  | 'audit_log';

export type WorkspaceHubTargetNav =
  | 'executive'
  | 'hr'
  | 'finance'
  | 'pure_distribution'
  | 'pos'
  | 'warehouse'
  | 'purchasing'
  | 'audit_log';

export interface WorkspaceHubCardDef {
  id: WorkspaceHubCardId;
  title: string;
  subtitle: string;
  targetNav: WorkspaceHubTargetNav;
  b2bDivision?: B2bDivisionId;
  laneScope?: 'POS:' | 'B2B:';
  accent: 'sky' | 'emerald' | 'indigo' | 'amber' | 'cyan' | 'slate' | 'pink' | 'rose';
  locked?: boolean;
  lockedLabel?: string;
}

export interface WorkspaceHubConfig {
  presetId: RegulatedPresetId;
  entryRoute: ValidEntryRoute;
  hasPos: boolean;
  quotaLoket: number;
  namespaceKey: string;
  posLocked: boolean;
  hiddenModules: string[];
  layout: 'six_division_bars' | 'cards';
  title: string;
  subtitle: string;
  cards: WorkspaceHubCardDef[];
}

export function resolveWorkspaceHubConfig(
  presetId: RegulatedPresetId,
  options?: {
    hasPos?: boolean;
    quotaLoket?: number;
  }
): WorkspaceHubConfig {
  const namespaceKey = `${PRESET_NAMESPACE_STORAGE_PREFIX}${presetId}`;

  if (presetId === 'B2B_NO_POS') {
    return {
      presetId: 'B2B_NO_POS',
      entryRoute: '/b2b/dashboard',
      hasPos: false,
      quotaLoket: 0,
      namespaceKey,
      posLocked: true,
      hiddenModules: ['pos', 'cashier'],
      layout: 'six_division_bars',
      title: 'Pure B2B Distribution',
      subtitle: 'Distribusi B2B tanpa POS (hasPos=false, quotaLoket=0).',
      cards: [
        {
          id: 'manager',
          title: 'Manager',
          subtitle: 'Kontrol 5 divisi B2B, Sales/CRM B2B & approval CN/retur',
          targetNav: 'pure_distribution',
          b2bDivision: 'sales_crm',
          laneScope: 'B2B:',
          accent: 'indigo',
        },
        {
          id: 'hr',
          title: 'HR',
          subtitle: 'SDM, absensi, shift & penggajian entitas B2B',
          targetNav: 'hr',
          accent: 'pink',
        },
        {
          id: 'warehouse',
          title: 'Warehouse',
          subtitle: 'Gudang & integrasi DO-B2B, armada, ePOD & karantina GRN',
          targetNav: 'pure_distribution',
          b2bDivision: 'warehouse_logistics',
          laneScope: 'B2B:',
          accent: 'cyan',
        },
        {
          id: 'finance',
          title: 'Finance',
          subtitle: 'Buku besar & integrasi GL, AR/AP, serta Re-Run GL',
          targetNav: 'pure_distribution',
          b2bDivision: 'finance_gl',
          laneScope: 'B2B:',
          accent: 'emerald',
        },
        {
          id: 'pos_locked',
          title: 'POS Kasir',
          subtitle: 'Terkunci / nonaktif pada B2B_NO_POS (tanpa kontrol loket & printer thermal)',
          targetNav: 'pos',
          accent: 'rose',
          locked: true,
          lockedLabel: 'Terkunci / Nonaktif',
        },
        {
          id: 'purchasing',
          title: 'Purchasing',
          subtitle: 'Integrasi PO prinsipal, pengadaan supplier & Sales/CRM B2B',
          targetNav: 'pure_distribution',
          b2bDivision: 'procurement_ap',
          laneScope: 'B2B:',
          accent: 'amber',
        },
      ],
    };
  }

  if (presetId === 'HYBRID_CONTROLLED') {
    const quota = Math.max(1, Number(options?.quotaLoket ?? 2));
    return {
      presetId: 'HYBRID_CONTROLLED',
      entryRoute: '/workspace/switcher',
      hasPos: true,
      quotaLoket: quota,
      namespaceKey,
      posLocked: false,
      hiddenModules: [],
      layout: 'cards',
      title: 'Workspace Hub — Hybrid Multi-Unit',
      subtitle:
        'Mode terkontrol dengan isolasi namespace idempotency lane POS: dan B2B: terpisah.',
      cards: [
        {
          id: 'manager',
          title: 'Manager',
          subtitle: 'Ringkasan eksekutif lintas unit retail & distribusi B2B',
          targetNav: 'executive',
          accent: 'indigo',
        },
        {
          id: 'finance',
          title: 'Finance',
          subtitle: 'Jurnal konsolidasi, arus kas, piutang & penutupan periode',
          targetNav: 'finance',
          accent: 'emerald',
        },
        {
          id: 'pos_lane',
          title: 'POS Lane',
          subtitle: 'Terminal kasir ritel terisolasi (namespace POS:)',
          targetNav: 'pos',
          laneScope: 'POS:',
          accent: 'cyan',
        },
        {
          id: 'b2b_distribution',
          title: 'B2B Distribution',
          subtitle: 'Operasional grosir & DO B2B terisolasi (namespace B2B:)',
          targetNav: 'pure_distribution',
          b2bDivision: 'sales_crm',
          laneScope: 'B2B:',
          accent: 'sky',
        },
        {
          id: 'workspace_switcher',
          title: 'Workspace Switcher',
          subtitle: 'Pindah cepat antar unit ritel, distribusi & modul manajemen',
          targetNav: 'executive',
          accent: 'slate',
        },
        {
          id: 'audit_log',
          title: 'Audit Log',
          subtitle: 'Jejak audit lintas lane POS:/B2B:, preflight & otorisasi PIN',
          targetNav: 'audit_log',
          accent: 'amber',
        },
      ],
    };
  }

  const retailQuota = Math.max(1, Number(options?.quotaLoket ?? 2));
  return {
    presetId: 'RETAIL_POS',
    entryRoute: '/pos/workspace',
    hasPos: true,
    quotaLoket: retailQuota,
    namespaceKey,
    posLocked: false,
    hiddenModules: ['b2b_do_epod_gl'],
    layout: 'cards',
    title: 'Workspace Hub — Retail POS',
    subtitle:
      'Operasional toko ritel aktif dengan terminal kasir POS, kontrol stok, keuangan & audit log.',
    cards: [
      {
        id: 'manager',
        title: 'Manager',
        subtitle: 'Dashboard eksekutif, performa penjualan & monitoring toko',
        targetNav: 'executive',
        accent: 'indigo',
      },
      {
        id: 'finance',
        title: 'Finance',
        subtitle: 'Laporan kas, jurnal penjualan, hutang-piutang & laba rugi',
        targetNav: 'finance',
        accent: 'emerald',
      },
      {
        id: 'pos_workspace',
        title: 'POS Workspace',
        subtitle: 'Buka terminal kasir, transaksi struk & tutup shift',
        targetNav: 'pos',
        laneScope: 'POS:',
        accent: 'cyan',
      },
      {
        id: 'stock_cashier',
        title: 'Stok & Kasir',
        subtitle: 'Mutasi gudang, monitoring stok produk & kesiapan loket kasir',
        targetNav: 'warehouse',
        accent: 'sky',
      },
      {
        id: 'audit_log',
        title: 'Audit Log',
        subtitle: 'Riwayat aktivitas sistem, preflight, void & perubahan konfigurasi',
        targetNav: 'audit_log',
        accent: 'amber',
      },
    ],
  };
}

export function resolvePresetIdFromRoute(pathname: string): RegulatedPresetId | null {
  if (pathname === '/b2b/dashboard') return 'B2B_NO_POS';
  if (pathname === '/pos/workspace') return 'RETAIL_POS';
  if (pathname === '/workspace/switcher') return 'HYBRID_CONTROLLED';
  return null;
}
