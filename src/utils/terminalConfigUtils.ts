import {
  ActivePosType,
  BusinessModelId,
  OperationalTopologyMode,
  Terminal,
  TerminalConfigMetadata,
  TerminalDocPrefix,
  TerminalDocType,
  TerminalLaneProfile,
  TerminalProfile,
  TerminalProfilePermissions,
  TerminalRole,
} from '../types';
import { getActivePosTypeOption } from './businessDomainConfig';

export function isHybridArchitecture(arch?: string): boolean {
  return arch === 'HYBRID_FRONT_BACK' || arch === 'HYBRID_FRONT_BACKEND';
}

export function getEffectiveArchitecture(arch?: string): 'CENTRALIZED_FRONTEND' | 'HYBRID_FRONT_BACK' {
  if (isHybridArchitecture(arch)) {
    return 'HYBRID_FRONT_BACK';
  }
  return 'CENTRALIZED_FRONTEND';
}

export const DEFAULT_TERMINAL_COLORS = [
  '#00f2fe', // Cyan
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#10b981', // Emerald
  '#8b5cf6', // Purple
  '#3b82f6', // Blue
  '#06b6d4', // Sky
  '#14b8a6', // Teal
  '#e11d48', // Rose
  '#6366f1', // Indigo
];

export interface OperationalTopologyOption {
  id: OperationalTopologyMode;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
  recommendedStations: number;
}

export const UNIFIED_NON_BLOCKING_TOPOLOGY: OperationalTopologyOption = {
  id: 'NON_BLOCKING_ERP',
  label: 'Unified Non-Blocking ERP (6 Pilar Aktif + Multi-Loket POS)',
  shortLabel: 'Non-Blocking ERP',
  badge: '6 PILAR AKTIF · NON-BLOCKING',
  description:
    'Satu arsitektur tunggal fleksibel: akses penuh ke seluruh 6 pilar manajemen, generator loket POS-01 s/d POS-10 dengan Station Binding, serta transaksi POS tetap berjalan walau stok 0/minus atau PO & jurnal belum diposting.',
  recommendedStations: 1,
};

export const OPERATIONAL_TOPOLOGY_OPTIONS: OperationalTopologyOption[] = [
  UNIFIED_NON_BLOCKING_TOPOLOGY,
];

export const getOperationalTopologyOption = (
  _mode?: OperationalTopologyMode
): OperationalTopologyOption => {
  return UNIFIED_NON_BLOCKING_TOPOLOGY;
};

export interface PosStationDescriptor {
  stationCode: string; // e.g. 'POS-01', 'POS-02'
  receiptPrefixTag: string; // e.g. 'POS01', 'POS02'
  terminalId: string; // e.g. 'POS-01'
  posType: ActivePosType;
  posTypeLabel: string;
  posCode: string;
  modelType: Terminal['modelType'];
  emoji: string;
  displayName: string;
  colorHex: string;
}

export function normalizeStationCode(raw?: string | null): string {
  if (!raw) return 'POS-01';
  const trimmed = raw.trim().toUpperCase();
  const match = trimmed.match(/POS[-_ ]?(\d{1,2})/);
  if (match) {
    return `POS-${match[1].padStart(2, '0')}`;
  }
  const kasirMatch = trimmed.match(/KASIR[-_ ]?(\d{1,2})/);
  if (kasirMatch) {
    return `POS-${kasirMatch[1].padStart(2, '0')}`;
  }
  const tMatch = trimmed.match(/^T-(\d{1,2})$/);
  if (tMatch) {
    return `POS-${tMatch[1].padStart(2, '0')}`;
  }
  return trimmed.startsWith('POS-') ? trimmed : 'POS-01';
}

export function normalizeStationReceiptTag(stationCodeOrId?: string | null): string {
  const normalized = normalizeStationCode(stationCodeOrId);
  return normalized.replace(/[^A-Z0-9]/g, '');
}

export function getSectorTerminalSubtitle(
  sector?: string | null,
  primaryBusinessModel?: BusinessModelId | string | null
): string {
  const modelUpper = String(primaryBusinessModel || '').trim().toUpperCase();
  const sectorUpper = String(sector || '').trim().toUpperCase();

  if (
    modelUpper === 'BENGKEL_OTOMOTIF' ||
    modelUpper === 'WORKSHOP' ||
    modelUpper.includes('BENGKEL') ||
    modelUpper.includes('OTOMOTIF')
  ) {
    return 'Bengkel & Otomotif Terminal';
  }
  if (
    modelUpper === 'ELEKTRONIK_GADGET' ||
    modelUpper === 'ELECTRONICS' ||
    modelUpper.includes('ELEKTRONIK') ||
    modelUpper.includes('GADGET')
  ) {
    return 'Elektronik & Gadget Terminal';
  }
  if (
    modelUpper === 'TOKO_OBAT_KESEHATAN' ||
    modelUpper === 'PHARMACY' ||
    modelUpper.includes('APOTEK') ||
    modelUpper.includes('OBAT')
  ) {
    return 'Apotek & Kesehatan Terminal';
  }
  if (modelUpper === 'DISTRIBUTOR_B2B' || modelUpper.includes('B2B')) {
    return 'Distributor B2B Terminal';
  }
  if (
    modelUpper === 'GROSIR_BESAR' ||
    modelUpper === 'GROSIR_KECIL' ||
    modelUpper === 'DEPO_DISTRIBUTOR' ||
    modelUpper === 'WHOLESALE' ||
    modelUpper.includes('GROSIR')
  ) {
    return 'Grosir & Distribusi Terminal';
  }
  if (modelUpper === 'LAUNDRY' || modelUpper.includes('LAUNDRY') || modelUpper.includes('BINATU')) {
    return 'Laundry & Binatu Terminal';
  }
  if (
    sectorUpper === 'SERVICE' ||
    modelUpper === 'BARBERSHOP_SALON' ||
    modelUpper.includes('BARBER') ||
    modelUpper.includes('SALON')
  ) {
    return 'Barbershop & Salon Terminal';
  }
  if (
    sectorUpper === 'FNB' ||
    modelUpper === 'RESTO_CAFE' ||
    modelUpper.includes('RESTO') ||
    modelUpper.includes('CAFE') ||
    modelUpper.includes('FNB')
  ) {
    return 'F&B & Resto Terminal';
  }
  if (
    sectorUpper === 'FASHION' ||
    modelUpper === 'FASHION_BUTIK' ||
    modelUpper.includes('FASHION') ||
    modelUpper.includes('BUTIK')
  ) {
    return 'Fashion & Butik Terminal';
  }
  if (
    sectorUpper === 'BUILDING' ||
    modelUpper === 'BAHAN_BANGUNAN_MATERIAL' ||
    modelUpper === 'CONSTRUCTION' ||
    modelUpper.includes('BANGUNAN') ||
    modelUpper.includes('MATERIAL')
  ) {
    return 'Depo Material & Bangunan Terminal';
  }
  return 'Minimarket & Ritel Terminal';
}

export function getSectorPosModeLabel(
  sector?: string | null,
  primaryBusinessModel?: BusinessModelId | string | null
): string {
  const modelUpper = String(primaryBusinessModel || '').trim().toUpperCase();
  const sectorUpper = String(sector || '').trim().toUpperCase();

  if (
    modelUpper === 'BENGKEL_OTOMOTIF' ||
    modelUpper === 'WORKSHOP' ||
    modelUpper.includes('BENGKEL') ||
    modelUpper.includes('OTOMOTIF')
  ) {
    return 'POS Bengkel & Otomotif';
  }
  if (
    modelUpper === 'ELEKTRONIK_GADGET' ||
    modelUpper === 'ELECTRONICS' ||
    modelUpper.includes('ELEKTRONIK') ||
    modelUpper.includes('GADGET')
  ) {
    return 'POS Elektronik & Gadget';
  }
  if (
    modelUpper === 'TOKO_OBAT_KESEHATAN' ||
    modelUpper === 'PHARMACY' ||
    modelUpper.includes('APOTEK') ||
    modelUpper.includes('OBAT')
  ) {
    return 'POS Apotek & Kesehatan';
  }
  if (modelUpper === 'LAUNDRY' || modelUpper.includes('LAUNDRY') || modelUpper.includes('BINATU')) {
    return 'POS Laundry & Binatu';
  }
  if (
    sectorUpper === 'SERVICE' ||
    modelUpper === 'BARBERSHOP_SALON' ||
    modelUpper.includes('BARBER') ||
    modelUpper.includes('SALON')
  ) {
    return 'POS Salon & Barbershop';
  }
  if (
    sectorUpper === 'FNB' ||
    modelUpper === 'RESTO_CAFE' ||
    modelUpper.includes('RESTO') ||
    modelUpper.includes('CAFE') ||
    modelUpper.includes('FNB')
  ) {
    return 'POS F&B (Resto & Cafe)';
  }
  if (
    sectorUpper === 'FASHION' ||
    modelUpper === 'FASHION_BUTIK' ||
    modelUpper.includes('FASHION') ||
    modelUpper.includes('BUTIK')
  ) {
    return 'POS Fashion & Butik';
  }
  if (
    sectorUpper === 'BUILDING' ||
    modelUpper === 'BAHAN_BANGUNAN_MATERIAL' ||
    modelUpper === 'CONSTRUCTION' ||
    modelUpper.includes('BANGUNAN') ||
    modelUpper.includes('MATERIAL')
  ) {
    return 'POS Bahan Bangunan & Material';
  }
  if (modelUpper === 'DISTRIBUTOR_B2B' || modelUpper.includes('B2B')) {
    return 'POS Distributor B2B';
  }
  if (
    modelUpper === 'GROSIR_BESAR' ||
    modelUpper === 'GROSIR_KECIL' ||
    modelUpper === 'DEPO_DISTRIBUTOR' ||
    modelUpper === 'WHOLESALE' ||
    modelUpper.includes('GROSIR')
  ) {
    return 'POS Grosir & Distribusi';
  }
  return 'POS Minimarket & Ritel';
}

export function resolveSynchronizedTerminalDisplayName(
  stationOrTerminal?: string | null,
  sector?: string | null,
  primaryBusinessModel?: BusinessModelId | string | null
): string {
  const stationCode = normalizeStationCode(stationOrTerminal || 'POS-01');
  const modeLabel = getSectorPosModeLabel(sector, primaryBusinessModel);
  return `${stationCode} · ${modeLabel}`;
}

export function generatePosStations(
  stationCount: number = 1,
  activePosTypes: ActivePosType[] = ['POS_RETAIL'],
  primaryBusinessModel?: BusinessModelId
): PosStationDescriptor[] {
  const safeCount = Math.max(1, Math.min(10, Number(stationCount) || 1));
  const safePosTypes: ActivePosType[] =
    activePosTypes && activePosTypes.length > 0 ? activePosTypes : ['POS_RETAIL'];

  return Array.from({ length: safeCount }).map((_, idx) => {
    const slotNum = idx + 1;
    const numStr = String(slotNum).padStart(2, '0');
    const stationCode = `POS-${numStr}`;
    const receiptPrefixTag = `POS${numStr}`;
    const posType = safePosTypes[idx % safePosTypes.length];
    const opt = getActivePosTypeOption(posType);
    const isFashionPrimary =
      posType === 'POS_RETAIL' &&
      primaryBusinessModel === 'FASHION_BUTIK' &&
      safePosTypes.length === 1;
    const isLaundryPrimary =
      posType === 'POS_JASA_LAYANAN' &&
      primaryBusinessModel === 'LAUNDRY';
    const isWorkshopPrimary =
      (posType === 'POS_JASA_LAYANAN' || posType === 'POS_RETAIL') &&
      primaryBusinessModel === 'BENGKEL_OTOMOTIF' &&
      safePosTypes.length === 1;
    const isElectronicsPrimary =
      posType === 'POS_RETAIL' &&
      primaryBusinessModel === 'ELEKTRONIK_GADGET' &&
      safePosTypes.length === 1;
    const isPharmacyPrimary =
      posType === 'POS_RETAIL' &&
      primaryBusinessModel === 'TOKO_OBAT_KESEHATAN' &&
      safePosTypes.length === 1;

    const resolvedPosTypeLabel = isLaundryPrimary
      ? 'POS Laundry & Binatu'
      : isFashionPrimary
      ? 'POS Fashion & Butik'
      : isWorkshopPrimary
      ? 'POS Bengkel & Otomotif'
      : isElectronicsPrimary
      ? 'POS Elektronik & Gadget'
      : isPharmacyPrimary
      ? 'POS Apotek & Kesehatan'
      : opt.label;

    const resolvedEmoji = isLaundryPrimary
      ? '🧺'
      : isFashionPrimary
      ? '👗'
      : isWorkshopPrimary
      ? '🔧'
      : isElectronicsPrimary
      ? '📱'
      : isPharmacyPrimary
      ? '💊'
      : opt.emoji;

    return {
      stationCode,
      receiptPrefixTag,
      terminalId: stationCode,
      posType,
      posTypeLabel: resolvedPosTypeLabel,
      posCode: opt.code,
      modelType: isFashionPrimary ? 'fashion' : isLaundryPrimary ? 'laundry' : opt.modelType,
      emoji: resolvedEmoji,
      displayName: `${stationCode} · ${resolvedPosTypeLabel}`,
      colorHex: DEFAULT_TERMINAL_COLORS[idx % DEFAULT_TERMINAL_COLORS.length],
    };
  });
}

const STATION_BINDING_STORAGE_KEY = 'jacs_pos_station_binding_v1';
const STATION_RECEIPT_SEQ_KEY = 'jacs_pos_receipt_seq_v1';

export interface PosStationBinding {
  stationCode: string;
  stationName: string;
  posType?: ActivePosType;
  boundAt: string;
  boundBy?: string;
}

export function getBoundPosStation(): PosStationBinding | null {
  try {
    const raw = localStorage.getItem(STATION_BINDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.stationCode === 'string' && parsed.stationCode.trim()) {
      return {
        ...parsed,
        stationCode: normalizeStationCode(parsed.stationCode),
      };
    }
  } catch {}
  return null;
}

export function setBoundPosStation(binding: PosStationBinding): PosStationBinding {
  const normalized: PosStationBinding = {
    ...binding,
    stationCode: normalizeStationCode(binding.stationCode),
  };
  try {
    localStorage.setItem(STATION_BINDING_STORAGE_KEY, JSON.stringify(normalized));
  } catch {}
  return normalized;
}

export function clearBoundPosStation(): void {
  try {
    localStorage.removeItem(STATION_BINDING_STORAGE_KEY);
  } catch {}
}

export function peekStationReceiptNumber(stationCode?: string | null): string {
  const tag = normalizeStationReceiptTag(stationCode || getBoundPosStation()?.stationCode || 'POS-01');
  const now = new Date();
  const yymmdd = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const seqKey = `${tag}_${yymmdd}`;
  let currentSeq = 0;
  try {
    const raw = localStorage.getItem(STATION_RECEIPT_SEQ_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, number>;
      currentSeq = Number(map?.[seqKey]) || 0;
    }
  } catch {}
  const nextSeq = String(currentSeq + 1).padStart(4, '0');
  return `INV-${tag}-${yymmdd}-${nextSeq}`;
}

export function commitStationReceiptNumber(stationCode?: string | null): string {
  const tag = normalizeStationReceiptTag(stationCode || getBoundPosStation()?.stationCode || 'POS-01');
  const now = new Date();
  const yymmdd = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const seqKey = `${tag}_${yymmdd}`;
  let nextNum = 1;
  try {
    const raw = localStorage.getItem(STATION_RECEIPT_SEQ_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    nextNum = (Number(map?.[seqKey]) || 0) + 1;
    map[seqKey] = nextNum;
    localStorage.setItem(STATION_RECEIPT_SEQ_KEY, JSON.stringify(map));
  } catch {}
  return `INV-${tag}-${yymmdd}-${String(nextNum).padStart(4, '0')}`;
}

/**
 * Generates terminal configuration metadata based on active unit quota and selected cashier architecture.
 */
export function generateTerminalConfigs(
  posUnitCount: number = 1,
  _cashierArchitecture: string | undefined = 'HYBRID_FRONT_BACK',
  industryCategory: string = 'Modern Retail',
  existingConfigs?: TerminalConfigMetadata[],
  _operationalTopology?: OperationalTopologyMode
): TerminalConfigMetadata[] {
  const effectiveCount = Math.max(1, Math.min(10, posUnitCount || 1));
  const industry = industryCategory || 'Modern Retail';

  return Array.from({ length: effectiveCount }).map((_, idx) => {
    const slotNum = idx + 1;
    const numStr = String(slotNum).padStart(2, '0');
    const id = `POS-${numStr}`;
    const name = `LOKET ${id}`;

    const role: TerminalRole = 'HYBRID_BACKEND';

    const prev = existingConfigs?.find((c) => c.id === id);

    return {
      id,
      name,
      industry: prev?.industry || industry,
      role,
      colorTheme: prev?.colorTheme || DEFAULT_TERMINAL_COLORS[idx % DEFAULT_TERMINAL_COLORS.length],
      pinRequired: true,
    };
  });
}

// ==========================================
// TERMINAL PROFILE (POS-01..0N) PRESETS, STORAGE & SCOPED DOC NUMBERING
// ==========================================

export const TERMINAL_PROFILES_STORAGE_KEY = 'jacs_terminal_profiles_v1';
export const SCOPED_DOC_SEQ_STORAGE_KEY = 'jacs_doc_seq_scoped_v1';
export const DEVICE_ID_STORAGE_KEY = 'jacs_device_id_v1';

export interface TerminalLaneProfileMeta {
  id: TerminalLaneProfile;
  label: string;
  shortLabel: string;
  description: string;
  defaultLabelSuffix: string;
  defaultPrefix: TerminalDocPrefix;
  defaultPermissions: TerminalProfilePermissions;
}

export const TERMINAL_LANE_PROFILE_META: Record<TerminalLaneProfile, TerminalLaneProfileMeta> = {
  B2B_INVOICE: {
    id: 'B2B_INVOICE',
    label: 'B2B Invoice (Meja Faktur)',
    shortLabel: 'B2B Invoice',
    description: 'Faktur B2B, harga tier, & termin tempo. Override limit kredit wajib PIN/approval.',
    defaultLabelSuffix: 'Meja Faktur B2B',
    defaultPrefix: { invoice: 'INV-B2B', do: 'DO-B2B', creditNote: 'CN-B2B' },
    defaultPermissions: {
      can_create_b2b_invoice: true,
      can_approve_credit_override: false,
      can_dispatch_do: false,
      can_edit_price_tier: true,
      can_issue_credit_terms: true,
    },
  },
  DO_DISPATCH: {
    id: 'DO_DISPATCH',
    label: 'DO Dispatch (Loket DO & Armada)',
    shortLabel: 'DO Dispatch',
    description: 'Cetak & dispatch DO/surat jalan armada. Tidak boleh ubah harga/diskon atau tempo.',
    defaultLabelSuffix: 'Loket DO & Armada',
    defaultPrefix: { invoice: 'INV-B2B', do: 'DO-ARM', creditNote: 'CN-B2B' },
    defaultPermissions: {
      can_create_b2b_invoice: false,
      can_approve_credit_override: false,
      can_dispatch_do: true,
      can_edit_price_tier: false,
      can_issue_credit_terms: false,
    },
  },
  B2B_CASH: {
    id: 'B2B_CASH',
    label: 'B2B Cash (Kasir Tunai B2B)',
    shortLabel: 'B2B Cash',
    description: 'Transaksi tunai/QRIS B2B langsung. Tidak boleh menerbitkan faktur tempo baru.',
    defaultLabelSuffix: 'Kasir Tunai B2B',
    defaultPrefix: { invoice: 'CSH-B2B', do: 'DO-B2B', creditNote: 'CN-B2B' },
    defaultPermissions: {
      can_create_b2b_invoice: true,
      can_approve_credit_override: false,
      can_dispatch_do: false,
      can_edit_price_tier: false,
      can_issue_credit_terms: false,
    },
  },
  WHOLESALE_POS: {
    id: 'WHOLESALE_POS',
    label: 'Wholesale POS (Grosir)',
    shortLabel: 'Wholesale POS',
    description: 'Loket grosir/partai besar dengan tier harga dus/karton & opsi tempo sesuai otoritas.',
    defaultLabelSuffix: 'Loket Grosir',
    defaultPrefix: { invoice: 'INV-GRS', do: 'DO-GRS', creditNote: 'CN-GRS' },
    defaultPermissions: {
      can_create_b2b_invoice: true,
      can_approve_credit_override: false,
      can_dispatch_do: true,
      can_edit_price_tier: true,
      can_issue_credit_terms: true,
    },
  },
  RETAIL_POS: {
    id: 'RETAIL_POS',
    label: 'Retail POS (Kasir Cepat)',
    shortLabel: 'Retail POS',
    description: 'Kasir ritel harian barcode cepat, tunai/QRIS/member tanpa termin tempo B2B.',
    defaultLabelSuffix: 'Kasir Ritel',
    defaultPrefix: { invoice: 'INV', do: 'DO', creditNote: 'CN' },
    defaultPermissions: {
      can_create_b2b_invoice: false,
      can_approve_credit_override: false,
      can_dispatch_do: false,
      can_edit_price_tier: true,
      can_issue_credit_terms: false,
    },
  },
};

export const TERMINAL_LANE_PROFILE_LIST: TerminalLaneProfile[] = [
  'B2B_INVOICE',
  'DO_DISPATCH',
  'B2B_CASH',
  'WHOLESALE_POS',
  'RETAIL_POS',
];

export function sanitizeDocPrefixToken(raw?: string | null, fallback: string = 'INV'): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 12);
  return cleaned || fallback;
}

export function getAllowedLaneProfilesForDomain(
  primaryBusinessModel?: BusinessModelId | string | null,
  activePosTypes?: ActivePosType[] | null,
  isHybridMultiUnit?: boolean
): TerminalLaneProfile[] {
  if (isHybridMultiUnit) {
    return [...TERMINAL_LANE_PROFILE_LIST];
  }
  const modelUpper = String(primaryBusinessModel || '').toUpperCase();
  const posList = Array.isArray(activePosTypes) ? activePosTypes : [];
  if (modelUpper === 'DISTRIBUTOR_B2B' || posList.includes('POS_DISTRIBUTOR_B2B')) {
    return ['B2B_INVOICE', 'DO_DISPATCH', 'B2B_CASH'];
  }
  if (
    modelUpper === 'GROSIR_BESAR' ||
    modelUpper === 'GROSIR_KECIL' ||
    modelUpper === 'DEPO_DISTRIBUTOR' ||
    posList.includes('POS_GROSIR_DISTRIBUSI')
  ) {
    return ['WHOLESALE_POS', 'DO_DISPATCH', 'B2B_CASH'];
  }
  if (
    modelUpper === 'BAHAN_BANGUNAN_MATERIAL' ||
    posList.includes('POS_BANGUNAN')
  ) {
    return ['RETAIL_POS', 'DO_DISPATCH'];
  }
  return ['RETAIL_POS'];
}

export function getDefaultTerminalProfileForSlot(
  slotNumber: number,
  primaryBusinessModel?: BusinessModelId | string | null,
  activePosTypes?: ActivePosType[] | null
): TerminalProfile {
  const safeSlot = Math.max(1, Math.min(10, Math.floor(slotNumber) || 1));
  const terminalCode = `POS-${String(safeSlot).padStart(2, '0')}`;
  const modelUpper = String(primaryBusinessModel || '').toUpperCase();
  const isB2b =
    modelUpper === 'DISTRIBUTOR_B2B' ||
    (Array.isArray(activePosTypes) && activePosTypes.includes('POS_DISTRIBUTOR_B2B'));
  const isWholesale =
    !isB2b &&
    (modelUpper === 'GROSIR_BESAR' ||
      modelUpper === 'GROSIR_KECIL' ||
      modelUpper === 'DEPO_DISTRIBUTOR' ||
      (Array.isArray(activePosTypes) && activePosTypes.includes('POS_GROSIR_DISTRIBUSI')));

  let lane: TerminalLaneProfile = 'RETAIL_POS';
  if (isB2b) {
    if (safeSlot === 1) lane = 'B2B_INVOICE';
    else if (safeSlot === 2) lane = 'DO_DISPATCH';
    else lane = 'B2B_CASH';
  } else if (isWholesale) {
    lane = 'WHOLESALE_POS';
  }

  const meta = TERMINAL_LANE_PROFILE_META[lane];
  return {
    terminal_code: terminalCode,
    lane_profile: lane,
    display_label: `${terminalCode} · ${meta.defaultLabelSuffix}`,
    doc_prefix: { ...meta.defaultPrefix },
    permissions: { ...meta.defaultPermissions },
    pin_scope: 'TERMINAL_SESSION',
    is_manual_override: false,
  };
}

export function applyLaneProfilePreset(
  existing: TerminalProfile,
  nextLane: TerminalLaneProfile
): TerminalProfile {
  const meta = TERMINAL_LANE_PROFILE_META[nextLane];
  return {
    ...existing,
    lane_profile: nextLane,
    display_label: `${existing.terminal_code} · ${meta.defaultLabelSuffix}`,
    doc_prefix: { ...meta.defaultPrefix },
    permissions: { ...meta.defaultPermissions },
    pin_scope: 'TERMINAL_SESSION',
    is_manual_override: true,
  };
}

export function syncTerminalProfiles(
  stationCount: number,
  existingProfiles?: TerminalProfile[] | null,
  primaryBusinessModel?: BusinessModelId | string | null,
  activePosTypes?: ActivePosType[] | null,
  options?: { resetManualOverrides?: boolean; isHybridMultiUnit?: boolean }
): TerminalProfile[] {
  const safeCount = Math.max(1, Math.min(10, Number(stationCount) || 1));
  const safeExisting = Array.isArray(existingProfiles) ? existingProfiles : [];
  const resetOverrides = Boolean(options?.resetManualOverrides);
  const allowedLanes = getAllowedLaneProfilesForDomain(
    primaryBusinessModel,
    activePosTypes,
    options?.isHybridMultiUnit
  );

  return Array.from({ length: safeCount }, (_, idx) => {
    const slotNum = idx + 1;
    const code = `POS-${String(slotNum).padStart(2, '0')}`;
    const preset = getDefaultTerminalProfileForSlot(slotNum, primaryBusinessModel, activePosTypes);
    const prev = safeExisting.find(
      (p) => normalizeStationCode(p?.terminal_code) === code
    );

    if (!prev || (resetOverrides && !prev.is_manual_override)) {
      return preset;
    }

    if (prev.is_manual_override && !resetOverrides) {
      const isCompatibleLane = allowedLanes.includes(prev.lane_profile);
      if (!isCompatibleLane && options?.isHybridMultiUnit === false) {
        return preset;
      }
      const meta = TERMINAL_LANE_PROFILE_META[prev.lane_profile] || TERMINAL_LANE_PROFILE_META[preset.lane_profile];
      return {
        terminal_code: code,
        lane_profile: meta.id,
        display_label: (prev.display_label || '').trim() || `${code} · ${meta.defaultLabelSuffix}`,
        doc_prefix: {
          invoice: sanitizeDocPrefixToken(prev.doc_prefix?.invoice, meta.defaultPrefix.invoice),
          do: sanitizeDocPrefixToken(prev.doc_prefix?.do, meta.defaultPrefix.do),
          creditNote: sanitizeDocPrefixToken(prev.doc_prefix?.creditNote, meta.defaultPrefix.creditNote),
        },
        permissions: {
          ...meta.defaultPermissions,
          ...(prev.permissions || {}),
        },
        pin_scope: 'TERMINAL_SESSION',
        is_manual_override: true,
      };
    }

    return preset;
  });
}

export function summarizeTerminalLanes(
  profiles: TerminalProfile[]
): { lane: TerminalLaneProfile; shortLabel: string; count: number; codes: string[] }[] {
  const grouped = new Map<TerminalLaneProfile, string[]>();
  (profiles || []).forEach((p) => {
    const existing = grouped.get(p.lane_profile) || [];
    existing.push(p.terminal_code);
    grouped.set(p.lane_profile, existing);
  });
  return Array.from(grouped.entries()).map(([lane, codes]) => ({
    lane,
    shortLabel: TERMINAL_LANE_PROFILE_META[lane]?.shortLabel || lane,
    count: codes.length,
    codes,
  }));
}

export function saveTerminalProfilesToStorage(profiles: TerminalProfile[]): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(TERMINAL_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch {}
}

export function loadTerminalProfilesFromStorage(): TerminalProfile[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TERMINAL_PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function resolveActiveTerminalProfile(
  stationCode: string | null | undefined,
  profiles?: TerminalProfile[] | null,
  primaryBusinessModel?: BusinessModelId | string | null,
  activePosTypes?: ActivePosType[] | null
): TerminalProfile {
  const normalizedCode = normalizeStationCode(stationCode || 'POS-01');
  const pool =
    Array.isArray(profiles) && profiles.length > 0
      ? profiles
      : loadTerminalProfilesFromStorage();
  const matched = pool.find((p) => normalizeStationCode(p.terminal_code) === normalizedCode);
  if (matched) {
    return matched;
  }
  const slotNum = parseInt(normalizedCode.replace(/\D/g, ''), 10) || 1;
  return getDefaultTerminalProfileForSlot(slotNum, primaryBusinessModel, activePosTypes);
}

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return 'DEV-LOCAL-SERVER';
  }
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim()) return existing.trim();
    const generated = `DEV-${Math.random().toString(36).slice(2, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'DEV-LOCAL-FALLBACK';
  }
}

function getTodayYymmdd(): string {
  const now = new Date();
  return `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
}

export interface ScopedDocNumberParams {
  branchId?: string | null;
  terminalCode?: string | null;
  docType: TerminalDocType;
  prefix: string;
}

export function buildScopedDocNumber(params: ScopedDocNumberParams, seqNumber: number): string {
  const cleanPrefix = sanitizeDocPrefixToken(params.prefix, 'INV');
  const termTag = normalizeStationReceiptTag(params.terminalCode || 'POS-01');
  const yymmdd = getTodayYymmdd();
  const seq = String(Math.max(1, seqNumber)).padStart(4, '0');
  return `${cleanPrefix}-${termTag}-${yymmdd}-${seq}`;
}

export function peekScopedDocNumber(params: ScopedDocNumberParams): string {
  const branchKey = String(params.branchId || 'HQ').trim().toUpperCase() || 'HQ';
  const termCode = normalizeStationCode(params.terminalCode || 'POS-01');
  const yymmdd = getTodayYymmdd();
  const seqKey = `${branchKey}::${termCode}::${params.docType}::${yymmdd}`;
  let currentSeq = 0;
  try {
    const raw = localStorage.getItem(SCOPED_DOC_SEQ_STORAGE_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, number>;
      currentSeq = Number(map?.[seqKey]) || 0;
    }
  } catch {}
  return buildScopedDocNumber(params, currentSeq + 1);
}

export function commitScopedDocNumber(params: ScopedDocNumberParams): string {
  const branchKey = String(params.branchId || 'HQ').trim().toUpperCase() || 'HQ';
  const termCode = normalizeStationCode(params.terminalCode || 'POS-01');
  const yymmdd = getTodayYymmdd();
  const seqKey = `${branchKey}::${termCode}::${params.docType}::${yymmdd}`;
  let nextNum = 1;
  try {
    const raw = localStorage.getItem(SCOPED_DOC_SEQ_STORAGE_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    nextNum = (Number(map?.[seqKey]) || 0) + 1;
    map[seqKey] = nextNum;
    localStorage.setItem(SCOPED_DOC_SEQ_STORAGE_KEY, JSON.stringify(map));
  } catch {}
  return buildScopedDocNumber(params, nextNum);
}

export function generateIdempotencyKey(
  terminalCode: string,
  docType: TerminalDocType,
  docNumber: string
): string {
  const deviceId = getOrCreateDeviceId();
  const safeTerm = normalizeStationCode(terminalCode);
  return `${deviceId}::${safeTerm}::${docType}::${docNumber}`;
}


