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
  activeBadge?: string;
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
    const effectiveHasPos = options?.hasPos !== false;
    const quota = effectiveHasPos ? Math.max(1, Number(options?.quotaLoket ?? 2)) : 0;
    const posLocked = !effectiveHasPos;
    return {
      presetId: 'HYBRID_CONTROLLED',
      entryRoute: '/workspace/switcher',
      hasPos: effectiveHasPos,
      quotaLoket: quota,
      namespaceKey,
      posLocked,
      hiddenModules: posLocked ? ['pos', 'cashier'] : [],
      layout: 'six_division_bars',
      title: 'Hybrid Multi-Unit',
      subtitle:
        'Mode terkontrol 6 divisi dengan isolasi namespace idempotency lane POS: dan B2B: terpisah.',
      cards: [
        {
          id: 'manager',
          title: 'Manager',
          subtitle: 'Ringkasan eksekutif lintas unit retail & distribusi B2B',
          targetNav: 'executive',
          accent: 'indigo',
        },
        {
          id: 'hr',
          title: 'HR',
          subtitle: 'SDM, absensi, shift kasir ritel & staf distribusi B2B',
          targetNav: 'hr',
          accent: 'pink',
        },
        {
          id: 'warehouse',
          title: 'Warehouse',
          subtitle: 'Gudang & integrasi DO-B2B, stok lintas unit & ePOD (lane B2B:)',
          targetNav: 'pure_distribution',
          b2bDivision: 'warehouse_logistics',
          laneScope: 'B2B:',
          accent: 'cyan',
        },
        {
          id: 'finance',
          title: 'Finance',
          subtitle: 'Jurnal konsolidasi POS & B2B, arus kas, piutang & tutup periode',
          targetNav: 'finance',
          accent: 'emerald',
        },
        posLocked
          ? {
              id: 'pos_locked',
              title: 'POS Kasir',
              subtitle: 'Terkunci / nonaktif (hasPos=false, quotaLoket=0)',
              targetNav: 'pos',
              accent: 'rose',
              locked: true,
              lockedLabel: 'Terkunci / Nonaktif',
            }
          : {
              id: 'pos_lane',
              title: 'POS Kasir',
              subtitle: 'Terminal kasir ritel aktif, printer thermal & tutup shift (lane POS:)',
              targetNav: 'pos',
              laneScope: 'POS:',
              accent: 'sky',
              locked: false,
              activeBadge: 'ON',
            },
        {
          id: 'purchasing',
          title: 'Purchasing',
          subtitle: 'Pengadaan supplier, PO prinsipal & distribusi grosir (lane B2B:)',
          targetNav: 'pure_distribution',
          b2bDivision: 'procurement_ap',
          laneScope: 'B2B:',
          accent: 'amber',
        },
      ],
    };
  }

  const effectiveRetailHasPos = options?.hasPos !== false;
  const retailQuota = effectiveRetailHasPos ? Math.max(1, Number(options?.quotaLoket ?? 2)) : 0;
  const retailPosLocked = !effectiveRetailHasPos;
  return {
    presetId: 'RETAIL_POS',
    entryRoute: '/pos/workspace',
    hasPos: effectiveRetailHasPos,
    quotaLoket: retailQuota,
    namespaceKey,
    posLocked: retailPosLocked,
    hiddenModules: retailPosLocked ? ['pos', 'cashier', 'b2b_do_epod_gl'] : ['b2b_do_epod_gl'],
    layout: 'six_division_bars',
    title: 'Retail POS',
    subtitle:
      'Operasional toko ritel 6 divisi dengan terminal kasir POS aktif, stok, keuangan & pengadaan.',
    cards: [
      {
        id: 'manager',
        title: 'Manager',
        subtitle: 'Dashboard eksekutif, performa penjualan & monitoring toko ritel',
        targetNav: 'executive',
        accent: 'indigo',
      },
      {
        id: 'hr',
        title: 'HR',
        subtitle: 'SDM, absensi, jadwal shift kasir & penggajian toko',
        targetNav: 'hr',
        accent: 'pink',
      },
      {
        id: 'warehouse',
        title: 'Warehouse',
        subtitle: 'Mutasi gudang, stok SKU produk & pemenuhan rak toko',
        targetNav: 'warehouse',
        accent: 'cyan',
      },
      {
        id: 'finance',
        title: 'Finance',
        subtitle: 'Laporan kas, jurnal penjualan POS, hutang-piutang & laba rugi',
        targetNav: 'finance',
        accent: 'emerald',
      },
      retailPosLocked
        ? {
            id: 'pos_locked',
            title: 'POS Kasir',
            subtitle: 'Terkunci / nonaktif (hasPos=false, quotaLoket=0)',
            targetNav: 'pos',
            accent: 'rose',
            locked: true,
            lockedLabel: 'Terkunci / Nonaktif',
          }
        : {
            id: 'pos_workspace',
            title: 'POS Kasir',
            subtitle: 'Terminal kasir POS aktif, scan barcode, loket & struk thermal (lane POS:)',
            targetNav: 'pos',
            laneScope: 'POS:',
            accent: 'sky',
            locked: false,
            activeBadge: 'ON',
          },
      {
        id: 'purchasing',
        title: 'Purchasing',
        subtitle: 'Pengadaan barang, PO supplier & penerimaan stok toko',
        targetNav: 'purchasing',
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
