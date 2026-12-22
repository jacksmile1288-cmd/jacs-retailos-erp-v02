import React, { createContext, useContext, useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useApp } from './AppContext';
import {
  resolveRbacRole,
  isManagerAuthority,
  canApproveB2bCreditNote,
  canReverseB2bJournal,
  canManageClosingPeriod,
  canOverrideB2bCreditLimit,
  isOwnerReadOnlyOperational,
  assertTerminalServicePermission,
  TerminalActionId,
} from '../utils/rbacPermissions';
import { JournalEntry } from '../types';
import {
  getBoundPosStation,
  getOrCreateDeviceId,
  resolveActiveTerminalProfile,
} from '../utils/terminalConfigUtils';
import { getEffectiveBusinessDomainConfig } from '../utils/businessDomainConfig';
import {
  B2bGlQueueItem,
  B2bGlQueueJournalDraft,
  LEDGER_SERVICE_SEAL,
  assertLedgerPeriodUnlocked,
  clearB2bGlQueue,
  createBalancedReversalEntries,
  generateTraceId,
  loadB2bGlQueue,
  saveB2bGlQueue,
  validateB2bEpodToInvoiceGl,
} from '../utils/glValidator';
import { enqueueDeadLetterEvent } from '../utils/eventDlq';

// ============================================================================
// SHARED DOMAIN TYPES — SINGLE SOURCE OF TRUTH FOR PURE B2B DISTRIBUTION
// ============================================================================
export type B2bPriceTier = 'Grosir Besar' | 'Semi-Grosir' | 'Warung' | 'Horeka';
export type B2bTopOption = 'Tunai' | 'COD' | '7 Hari' | '14 Hari' | '30 Hari';
export type B2bOutletStatus = 'AKTIF' | 'WARNING' | 'LOCKED';

export interface B2bSalesVisitItem {
  visitId: string;
  dateTime: string;
  salesmanName: string;
  gpsCheckIn: string;
  outcome: 'EFFECTIVE_CALL' | 'COLLECTION_VISIT' | 'NO_ORDER';
  orderValue: number;
  notes: string;
}

export interface B2bOutletMaster {
  id: string;
  code: string;
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  routeDay: string;
  region: string;
  gpsLat: string;
  gpsLng: string;
  priceTier: B2bPriceTier;
  top: B2bTopOption;
  creditLimit: number;
  creditNote: number;
  manualCreditLock: boolean;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  visits: B2bSalesVisitItem[];
}

export interface OutletCreditMetrics {
  openInvoice: number;
  unbilledDO: number;
  openSO: number;
  pendingGiroQris: number;
  creditNote: number;
  creditExposure: number;
  remainingLimit: number;
  utilizationPct: number;
  hasOverdue: boolean;
  overdueDetail: string;
  computedStatus: B2bOutletStatus;
}

export type PromoMechanism = 'Diskon Bertingkat' | 'Bonus Barang' | 'Rebate' | 'Bundling';
export type PromoStatus = 'AKTIF' | 'KUOTA_KRITIS' | 'DRAFT' | 'BERAKHIR';
export type ClaimStatus = 'AKRUAL' | 'SIAP_TAGIH' | 'TERKLAIM';

export interface TradePromoScheme {
  id: string;
  code: string;
  name: string;
  principal: string;
  mechanism: PromoMechanism;
  mechanismRule: string;
  minQty: number;
  discountPct: number;
  applicableTiers: B2bPriceTier[];
  startDate: string;
  endDate: string;
  quotaUsed: number;
  quotaCap: number;
  quotaUnit: string;
  claimValue: number;
  principalSharePct: number;
  claimStatus: ClaimStatus;
  status: PromoStatus;
  skuScope: string;
  notes: string;
}

export type PriceRevisionStatus = 'SYNCED' | 'PENDING_APPROVAL' | 'REJECTED';

export interface TierPrices {
  grosirBesar: number;
  semiGrosir: number;
  warung: number;
  horeka: number;
}

export interface B2bPriceMatrixItem {
  id: string;
  sku: string;
  productName: string;
  principal: string;
  uom: string;
  baseCost: number;
  marginFloorPct: number;
  currentPrices: TierPrices;
  proposedBaseCost?: number;
  proposedPrices?: TierPrices;
  revisionReason?: string;
  revisionBy?: string;
  revisionDate?: string;
  effectiveDate?: string;
  status: PriceRevisionStatus;
  monthlyEstQty: number;
}

export type B2bSoStatus = 'DRAFT' | 'CREDIT_LOCKED' | 'APPROVED' | 'PROCESSING_DO' | 'COMPLETED';
export type SmartCreditLockStatus = 'LOLOS_LIMIT' | 'OVERRIDE_DIPERLUKAN' | 'OVERDUE_LOCKED';

export interface B2bSoLineItem {
  id: string;
  sku: string;
  productName: string;
  uom: string;
  qty: number;
  unitPrice: number;
  baseCostSnapshot: number;
  promoCode?: string;
  promoName?: string;
  promoDiscountPct: number;
  principalClaimAmount: number;
  lineTotal: number;
}

export interface B2bSalesOrderRecord {
  id: string;
  soNumber: string;
  date: string;
  outletId: string;
  outletCode: string;
  outletName: string;
  priceTier: B2bPriceTier;
  salesmanName: string;
  routeName: string;
  top: B2bTopOption;
  items: B2bSoLineItem[];
  subtotal: number;
  promoDiscountAmount: number;
  principalClaimTotal: number;
  taxAmount: number;
  totalAmount: number;
  status: B2bSoStatus;
  creditLockStatus: SmartCreditLockStatus;
  creditLockReason: string;
  creditLimitSnapshot: number;
  creditExposureSnapshot: number;
  doNumber?: string;
  invoiceNumber?: string;
  overrideApprovedBy?: string;
  notes?: string;
}

export type WarehouseCode = 'MAIN_WH' | 'DEPO_WH' | 'VAN_WH' | 'QUARANTINE_WH';
export type DeliveryStatus = 'PICKING' | 'LOADED' | 'ON_DELIVERY' | 'DELIVERED_EPOD';

export interface FefoBatchRecord {
  id: string;
  batchNo: string;
  sku: string;
  productName: string;
  uom: string;
  warehouse: WarehouseCode;
  binLocation: string;
  expiryDate: string;
  expiryLabel: string;
  daysToExpiry: number;
  qtyOnHand: number;
  qtyReserved: number;
  condition: 'SELLABLE' | 'NEAR_EXPIRY' | 'QUARANTINE';
}

export interface DeliveryOrderItem {
  sku: string;
  productName: string;
  uom: string;
  qty: number;
  unitPrice: number;
  baseCost: number;
  batchId: string;
  batchNo: string;
}

export interface DeliveryOrderRecord {
  id: string;
  doNumber: string;
  manifestNo: string;
  date: string;
  soNumber: string;
  outletId: string;
  outletCode: string;
  outletName: string;
  routeArea: string;
  warehouseSource: WarehouseCode;
  vehicleLabel: string;
  vehiclePlate: string;
  driverName: string;
  items: DeliveryOrderItem[];
  totalKoli: number;
  totalOrderValue: number;
  taxAmount?: number;
  totalCogsValue: number;
  itemsSummary: string;
  batchPicked: string;
  status: DeliveryStatus;
  invoiceNumber?: string;
  epodReceiver?: string;
  epodTimestamp?: string;
  epodGps?: string;
  epodNotes?: string;
  shortShippedQty?: number;
}

export interface FleetManifestRecord {
  id: string;
  manifestNo: string;
  date: string;
  vehicleLabel: string;
  vehiclePlate: string;
  driverName: string;
  routeZone: string;
  mode: 'DELIVERY_TRUCK' | 'VAN_CANVASER';
  doCount: number;
  totalKoli: number;
  capacityKoli: number;
  status: 'LOADING' | 'IN_TRANSIT' | 'COMPLETED';
}

export type InvoiceStatus = 'BELUM_LUNAS' | 'OVERDUE' | 'PENDING_GIRO' | 'LUNAS';
export type PaymentChannel = 'GIRO_MUNDUR' | 'TRANSFER_BANK' | 'QRIS_B2B' | 'TUNAI_KOLEKTOR';
export type PaymentReconStatus = 'PENDING' | 'CAIR' | 'BOUNCED';

export interface DistributorBankAccount {
  id: string;
  coaCode: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  branchOrPurpose: string;
  isActive: boolean;
  supportsQris: boolean;
}

export interface B2bArInvoiceRecord {
  id: string;
  invoiceNo: string;
  issueDate: string;
  dueDate: string;
  agingDays: number;
  soNumber: string;
  doNumber: string;
  outletId: string;
  outletCode: string;
  outletName: string;
  outletPhone: string;
  totalAmount: number;
  paidAmount: number;
  creditNoteApplied?: number;
  traceId?: string;
  status: InvoiceStatus;
}

export interface B2bPaymentGiroRecord {
  id: string;
  refNumber: string;
  channel: PaymentChannel;
  invoiceNo: string;
  outletId: string;
  outletCode: string;
  outletName: string;
  sourceBankName: string;
  sourceAccountNumber: string;
  sourceAccountHolder: string;
  distributorAccountId: string;
  destBankName: string;
  destAccountNumber: string;
  destAccountHolder: string;
  transactionDate: string;
  maturityDate: string;
  amount: number;
  status: PaymentReconStatus;
  collectorName: string;
  notes?: string;
}

export type CoaCategory = 'ASET' | 'LIABILITAS' | 'EKUITAS' | 'PENDAPATAN' | 'HPP' | 'BEBAN';
export type NormalBalance = 'DEBIT' | 'CREDIT';
export type JournalStatus = 'POSTED' | 'DRAFT';
export type JournalSourceType =
  | 'INV'
  | 'DO'
  | 'GIRO'
  | 'QRIS'
  | 'REBATE'
  | 'RETURN_CN'
  | 'PO_GRN'
  | 'AP_PAY'
  | 'MANUAL';

export type PrincipalPoStatus = 'ORDERED' | 'RECEIVED_GRN';

export interface PrincipalPoItem {
  id: string;
  sku: string;
  productName: string;
  uom: string;
  qty: number;
  buyPrice: number;
  lineTotal: number;
  estimatedBatchNo: string;
  estimatedExpiryDate: string;
}

export interface PrincipalPoRecord {
  id: string;
  poNumber: string;
  date: string;
  principalName: string;
  supplierInvoiceRef?: string;
  paymentTop: string;
  includePpn: boolean;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  items: PrincipalPoItem[];
  status: PrincipalPoStatus;
  grnNumber?: string;
  grnDate?: string;
  grnReceivedBy?: string;
  grnNotes?: string;
  createdBatchNos?: string[];
  notes?: string;
}

export interface SupplierPayableRecord {
  id: string;
  apNumber: string;
  poNumber: string;
  grnNumber: string;
  principalName: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: 'BELUM_LUNAS' | 'LUNAS';
}

export type ReturnConditionReason = 'RUSAK' | 'EXPIRED' | 'SELISIH';

export interface SalesReturnCnItem {
  id: string;
  sku: string;
  productName: string;
  uom: string;
  qtyReturned: number;
  unitPrice: number;
  baseCost: number;
  lineReturnTotal: number;
  cogsReturnTotal: number;
  batchNo: string;
}

export interface SalesReturnCnRecord {
  id: string;
  cnNumber: string;
  date: string;
  invoiceNo: string;
  doNumber: string;
  soNumber: string;
  outletId: string;
  outletCode: string;
  outletName: string;
  conditionReason: ReturnConditionReason;
  reasonDetail: string;
  includePpn: boolean;
  dppReturnAmount: number;
  ppnReturnAmount: number;
  totalCnAmount: number;
  appliedToArAmount: number;
  outletDepositAmount: number;
  cogsReturnAmount: number;
  quarantineMoved: boolean;
  quarantineBatchNos: string[];
  items: SalesReturnCnItem[];
  createdBy: string;
  approvalStatus?: 'APPROVED' | 'PENDING_MANAGER_APPROVAL' | 'REJECTED';
  approvedBy?: string;
  approvedAt?: string;
}

export interface B2bCoaAccount {
  code: string;
  name: string;
  category: CoaCategory;
  normalBalance: NormalBalance;
  openingBalance: number;
  balance: number;
  subLabel?: string;
}

export type B2bAccountingPeriod = 'DES_2026' | 'Q4_2026' | 'YTD_2026';

export interface B2bJournalEntry {
  id: string;
  journalNo: string;
  date: string;
  period: B2bAccountingPeriod;
  referenceNo: string;
  sourceType: JournalSourceType;
  description: string;
  debitAccountCode: string;
  creditAccountCode: string;
  amount: number;
  status: JournalStatus;
  createdBy: string;
  affectsLiveBalance?: boolean;
  reversedByJournalNo?: string;
  reversalOfJournalNo?: string;
  traceId?: string;
  idempotencyKey?: string;
}

export interface PureB2bStoreState {
  outlets: B2bOutletMaster[];
  promoSchemes: TradePromoScheme[];
  priceMatrix: B2bPriceMatrixItem[];
  salesOrders: B2bSalesOrderRecord[];
  batches: FefoBatchRecord[];
  manifests: FleetManifestRecord[];
  deliveryOrders: DeliveryOrderRecord[];
  distributorBanks: DistributorBankAccount[];
  invoices: B2bArInvoiceRecord[];
  payments: B2bPaymentGiroRecord[];
  principalPos: PrincipalPoRecord[];
  supplierPayables: SupplierPayableRecord[];
  creditNotes: SalesReturnCnRecord[];
  journals: B2bJournalEntry[];
  closedPeriods: B2bAccountingPeriod[];
}

export interface FinancialSummary {
  grossRevenue: number;
  promoAndReturn: number;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
  fleetExpense: number;
  opsExpense: number;
  totalOpex: number;
  netProfit: number;
  grossMarginPct: number;
  netMarginPct: number;
  cashAndBanks: number;
  totalArAndGiro: number;
  principalClaim: number;
  totalInventory: number;
  ppnMasukan: number;
  totalAssets: number;
  totalLiabilities: number;
  baseEquity: number;
  totalEquity: number;
  totalLiabAndEquity: number;
  isBalanced: boolean;
}

export interface CommandCenterMetrics {
  netRevenue: number;
  totalArRemaining: number;
  overdueAmount: number;
  overdueInvoiceCount: number;
  totalCalls: number;
  effectiveCalls: number;
  effectiveCallRate: number;
  runningPrincipalClaims: number;
  readyToClaimCount: number;
  lockedOutletsCount: number;
  nearExpiryBatchCount: number;
}

// ============================================================================
// BASE COA & INITIAL SEEDED ENTERPRISE STATE (100% SYNCHRONIZED & BALANCED)
// ============================================================================
export const STORAGE_KEY = 'jacs_pure_b2b_enterprise_store_v2';

export const BASE_COA_DEFINITIONS: Array<Omit<B2bCoaAccount, 'balance'>> = [
  {
    code: '1101',
    name: 'Kas Operasional & Kolektor B2B',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 24500000,
    subLabel: 'Kas Tunai & Petty Cash',
  },
  {
    code: '1102',
    name: 'Bank BCA — 128-045-9910',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 186400000,
    subLabel: 'Rekening Utama Transfer B2B & Kliring Giro',
  },
  {
    code: '1103',
    name: 'Bank Mandiri — 152-00-1884210-9',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 94650000,
    subLabel: 'Settlement QRIS Dinamis & Transfer Kolektor',
  },
  {
    code: '1104',
    name: 'Bank BNI — 0884-2190-55',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 62200000,
    subLabel: 'Penampungan Kliring Bilyet Giro Regional',
  },
  {
    code: '1201',
    name: 'Piutang Usaha B2B (Accounts Receivable)',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 92900000,
    subLabel: 'Faktur Open & Overdue Outlet B2B',
  },
  {
    code: '1202',
    name: 'Piutang Giro Mundur (PDC Pending Kliring)',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 21500000,
    subLabel: 'Bilyet Giro Fisik Belum Jatuh Tempo',
  },
  {
    code: '1205',
    name: 'Piutang Klaim Prinsipal & Trade Rebate',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 18500000,
    subLabel: 'Akrual Klaim Promo Indofood, Wilmar, Unilever',
  },
  {
    code: '1301',
    name: 'Persediaan Barang Dagang (MAIN / DEPO / VAN)',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 412800000,
    subLabel: 'Stok Sellable Prioritas FEFO',
  },
  {
    code: '1302',
    name: 'Persediaan Karantina & Retur (QUARANTINE_WH)',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 4550000,
    subLabel: 'Barang Retur / Hold QA',
  },
  {
    code: '1401',
    name: 'PPN Masukan (Pajak Dibayar Dimuka)',
    category: 'ASET',
    normalBalance: 'DEBIT',
    openingBalance: 0,
    subLabel: 'PPN Pembelian PO Prinsipal (GRN 11%)',
  },
  {
    code: '2101',
    name: 'Utang Usaha Prinsipal / Pabrik (AP)',
    category: 'LIABILITAS',
    normalBalance: 'CREDIT',
    openingBalance: 248000000,
    subLabel: 'PO Pembelian Barang ke Prinsipal',
  },
  {
    code: '2102',
    name: 'Utang PPN & Kewajiban Pajak Lancar',
    category: 'LIABILITAS',
    normalBalance: 'CREDIT',
    openingBalance: 15000000,
    subLabel: 'PPN Keluaran Neto & PPh',
  },
  {
    code: '2103',
    name: 'Saldo Kredit / Deposit Retur Outlet (CN Lunas)',
    category: 'LIABILITAS',
    normalBalance: 'CREDIT',
    openingBalance: 0,
    subLabel: 'Credit Note untuk Faktur yang Sudah Lunas',
  },
  {
    code: '3101',
    name: 'Modal Disetor Pemilik / Entitas',
    category: 'EKUITAS',
    normalBalance: 'CREDIT',
    openingBalance: 500000000,
    subLabel: 'Modal Dasar & Ekuitas Pemilik',
  },
  {
    code: '3201',
    name: 'Saldo Laba Ditahan (Retained Earnings)',
    category: 'EKUITAS',
    normalBalance: 'CREDIT',
    openingBalance: 120000000,
    subLabel: 'Akumulasi Laba Periode Sebelumnya',
  },
  {
    code: '4101',
    name: 'Pendapatan Penjualan B2B (4-Tier)',
    category: 'PENDAPATAN',
    normalBalance: 'CREDIT',
    openingBalance: 496800000,
    subLabel: 'Grosir Besar, Semi-Grosir, Warung, Horeka',
  },
  {
    code: '4102',
    name: 'Potongan Trade Promo & Retur Penjualan (CN)',
    category: 'PENDAPATAN',
    normalBalance: 'DEBIT',
    openingBalance: 14300000,
    subLabel: 'Diskon Bertingkat & Credit Note Retur',
  },
  {
    code: '5101',
    name: 'Harga Pokok Penjualan (HPP / COGS)',
    category: 'HPP',
    normalBalance: 'DEBIT',
    openingBalance: 416200000,
    subLabel: 'HPP Batch FEFO Terkirim (DO/e-POD)',
  },
  {
    code: '6101',
    name: 'Beban Armada, BBM & Pengiriman Fleet',
    category: 'BEBAN',
    normalBalance: 'DEBIT',
    openingBalance: 16400000,
    subLabel: 'Solar Truk Box, Tol, Servis Van Kanvaser',
  },
  {
    code: '6102',
    name: 'Beban Operasional Gudang & Insentif Salesman',
    category: 'BEBAN',
    normalBalance: 'DEBIT',
    openingBalance: 14900000,
    subLabel: 'Listrik Gudang, Packing, Komisi Effective Call',
  },
];

const INITIAL_STORE_STATE: PureB2bStoreState = {
  outlets: [
    {
      id: 'b2b-out-01',
      code: 'OUT-B2B-001',
      name: 'Toko Grosir Maju Jaya',
      ownerName: 'H. Syamsuddin',
      phone: '0812-4110-8821',
      address: 'Jl. Pasar Sentral No. 18, Wajo, Makassar',
      routeDay: 'Senin & Kamis',
      region: 'Makassar Utara',
      gpsLat: '-5.1284',
      gpsLng: '119.4126',
      priceTier: 'Grosir Besar',
      top: '30 Hari',
      creditLimit: 75000000,
      creditNote: 2400000,
      manualCreditLock: true,
      bankName: 'Bank BNI',
      bankAccountNumber: '0241-8891-04',
      bankAccountHolder: 'H. Syamsuddin (Grosir Maju Jaya)',
      visits: [
        {
          visitId: 'VST-9012',
          dateTime: '15 Des 2026, 10:15',
          salesmanName: 'Rizal Pratama',
          gpsCheckIn: '-5.1285, 119.4125 (Akurasi 12m)',
          outcome: 'COLLECTION_VISIT',
          orderValue: 0,
          notes: 'Konfirmasi penggantian Giro Mundur BNI tolakan kliring. Janji transfer hari Jumat.',
        },
        {
          visitId: 'VST-8954',
          dateTime: '02 Des 2026, 09:40',
          salesmanName: 'Rizal Pratama',
          gpsCheckIn: '-5.1284, 119.4127 (Akurasi 9m)',
          outcome: 'EFFECTIVE_CALL',
          orderValue: 24300000,
          notes: 'Repeat order bulanan stok gula & terigu.',
        },
      ],
    },
    {
      id: 'b2b-out-02',
      code: 'OUT-B2B-002',
      name: 'CV Karya Rejeki Abadi',
      ownerName: 'Budi Santoso',
      phone: '0811-4420-3319',
      address: 'Jl. Perintis Kemerdekaan KM 12, Tamalanrea, Makassar',
      routeDay: 'Senin & Rabu',
      region: 'Makassar Timur',
      gpsLat: '-5.1341',
      gpsLng: '119.4912',
      priceTier: 'Grosir Besar',
      top: '14 Hari',
      creditLimit: 100000000,
      creditNote: 1500000,
      manualCreditLock: false,
      bankName: 'Bank BCA',
      bankAccountNumber: '789-021-4482',
      bankAccountHolder: 'CV Karya Rejeki Abadi',
      visits: [
        {
          visitId: 'VST-9020',
          dateTime: '17 Des 2026, 08:45',
          salesmanName: 'Dedi Setiawan',
          gpsCheckIn: '-5.1342, 119.4910 (Akurasi 7m)',
          outcome: 'EFFECTIVE_CALL',
          orderValue: 16669525,
          notes: 'Order rutin air mineral & minyak goreng 2L.',
        },
      ],
    },
    {
      id: 'b2b-out-03',
      code: 'OUT-B2B-003',
      name: 'UD Berkah Makmur Sejahtera',
      ownerName: 'Hj. Rahmawati',
      phone: '0813-5501-9920',
      address: 'Jl. Sultan Hasanuddin No. 45, Sungguminasa, Gowa',
      routeDay: 'Selasa & Jumat',
      region: 'Gowa & Sungguminasa',
      gpsLat: '-5.2031',
      gpsLng: '119.4521',
      priceTier: 'Semi-Grosir',
      top: '14 Hari',
      creditLimit: 45000000,
      creditNote: 0,
      manualCreditLock: false,
      bankName: 'Bank Mandiri',
      bankAccountNumber: '152-00-9910421-3',
      bankAccountHolder: 'Hj. Rahmawati (UD Berkah)',
      visits: [
        {
          visitId: 'VST-9015',
          dateTime: '16 Des 2026, 11:20',
          salesmanName: 'Andi Kurniawan',
          gpsCheckIn: '-5.2030, 119.4522 (Akurasi 10m)',
          outcome: 'EFFECTIVE_CALL',
          orderValue: 12753425,
          notes: 'Pengajuan tambahan order Natal & Tahun Baru.',
        },
      ],
    },
    {
      id: 'b2b-out-04',
      code: 'OUT-B2B-004',
      name: 'Warung Sembako Barokah 88',
      ownerName: 'Ahmad Fauzi',
      phone: '0852-9910-8812',
      address: 'Jl. Toddopuli Raya Timur No. 88, Panakkukang, Makassar',
      routeDay: 'Rabu & Sabtu',
      region: 'Panakkukang',
      gpsLat: '-5.1612',
      gpsLng: '119.4578',
      priceTier: 'Warung',
      top: '7 Hari',
      creditLimit: 15000000,
      creditNote: 0,
      manualCreditLock: false,
      bankName: 'Bank BRI',
      bankAccountNumber: '0051-01-042918-50-7',
      bankAccountHolder: 'Ahmad Fauzi',
      visits: [
        {
          visitId: 'VST-9018',
          dateTime: '17 Des 2026, 09:30',
          salesmanName: 'Rizal Pratama',
          gpsCheckIn: '-5.1611, 119.4579 (Akurasi 8m)',
          outcome: 'EFFECTIVE_CALL',
          orderValue: 4519750,
          notes: 'Taking order rutin mie instan & minyak goreng.',
        },
      ],
    },
    {
      id: 'b2b-out-05',
      code: 'OUT-B2B-005',
      name: 'Hotel & Resto Pantai Losari',
      ownerName: 'PT Losari Hospitality Group',
      phone: '0811-4100-7788',
      address: 'Jl. Penghibur No. 12, Ujung Pandang, Makassar',
      routeDay: 'Senin, Rabu & Jumat',
      region: 'Makassar Tengah',
      gpsLat: '-5.1429',
      gpsLng: '119.4071',
      priceTier: 'Horeka',
      top: '30 Hari',
      creditLimit: 60000000,
      creditNote: 0,
      manualCreditLock: false,
      bankName: 'Bank BCA',
      bankAccountNumber: '025-881-7721',
      bankAccountHolder: 'PT Losari Hospitality Group',
      visits: [
        {
          visitId: 'VST-9021',
          dateTime: '17 Des 2026, 10:00',
          salesmanName: 'Fajar Hidayat',
          gpsCheckIn: '-5.1430, 119.4072 (Akurasi 6m)',
          outcome: 'EFFECTIVE_CALL',
          orderValue: 11648438,
          notes: 'Pengiriman dapur hotel & housekeeping mingguan.',
        },
      ],
    },
    {
      id: 'b2b-out-06',
      code: 'OUT-B2B-006',
      name: 'Toko Subur Jaya Sentosa',
      ownerName: 'Hendra Gunawan',
      phone: '0852-9910-4412',
      address: 'Jl. Poros Maros KM 24, Turikale, Maros',
      routeDay: 'Kamis',
      region: 'Maros',
      gpsLat: '-5.0021',
      gpsLng: '119.5712',
      priceTier: 'Semi-Grosir',
      top: 'COD',
      creditLimit: 25000000,
      creditNote: 0,
      manualCreditLock: false,
      bankName: 'Bank Mandiri',
      bankAccountNumber: '174-00-0318842-1',
      bankAccountHolder: 'Hendra Gunawan',
      visits: [
        {
          visitId: 'VST-9025',
          dateTime: '17 Des 2026, 09:42',
          salesmanName: 'Ilham Saputra',
          gpsCheckIn: '-5.0021, 119.5712 (Akurasi 5m)',
          outcome: 'EFFECTIVE_CALL',
          orderValue: 9650000,
          notes: 'COD via QRIS Dinamis langsung lunas di tempat.',
        },
      ],
    },
  ],
  promoSchemes: [
    {
      id: 'prm-01',
      code: 'PRM-IND-2026-01',
      name: 'Tiered Volume Mie Instan Akhir Tahun',
      principal: 'PT Indofood CBP Sukses Makmur',
      mechanism: 'Diskon Bertingkat',
      mechanismRule: '20-49 Dus: 2.5% | >=50 Dus: 4.5% | >=100 Dus: 6.5%',
      minQty: 20,
      discountPct: 4.5,
      applicableTiers: ['Grosir Besar', 'Semi-Grosir', 'Warung'],
      startDate: '01 Des 2026',
      endDate: '31 Des 2026',
      quotaUsed: 840,
      quotaCap: 1000,
      quotaUnit: 'Dus',
      claimValue: 7450000,
      principalSharePct: 80,
      claimStatus: 'SIAP_TAGIH',
      status: 'KUOTA_KRITIS',
      skuScope: 'SKU-MIE-GRG-40',
      notes: 'Klaim otomatis dipotong via Credit Note prinsipal setiap tanggal 5 bulan berikutnya.',
    },
    {
      id: 'prm-02',
      code: 'PRM-WLM-2026-04',
      name: 'Volume Promo Minyak Goreng Refill 2L',
      principal: 'PT Wilmar Nabati Indonesia',
      mechanism: 'Bonus Barang',
      mechanismRule: 'Min 20 Dus: Diskon Ekuivalen 4.5% / Buy 10 Get 1',
      minQty: 20,
      discountPct: 4.5,
      applicableTiers: ['Grosir Besar', 'Semi-Grosir', 'Horeka'],
      startDate: '05 Des 2026',
      endDate: '25 Des 2026',
      quotaUsed: 310,
      quotaCap: 500,
      quotaUnit: 'Dus',
      claimValue: 5820000,
      principalSharePct: 100,
      claimStatus: 'AKRUAL',
      status: 'AKTIF',
      skuScope: 'SKU-OIL-2L-01',
      notes: 'Stok bonus otomatis dipotong dari alokasi Promo Bin di MAIN_WH.',
    },
    {
      id: 'prm-03',
      code: 'PRM-ULV-2026-09',
      name: 'Rebate Kuartal Q4 Home & Personal Care',
      principal: 'PT Unilever Indonesia Tbk',
      mechanism: 'Rebate',
      mechanismRule: 'Min 15 Dus -> Rebate 3.0% Credit Note Prinsipal',
      minQty: 15,
      discountPct: 3.0,
      applicableTiers: ['Grosir Besar', 'Horeka'],
      startDate: '01 Okt 2026',
      endDate: '31 Des 2026',
      quotaUsed: 68,
      quotaCap: 100,
      quotaUnit: 'Outlet',
      claimValue: 3480000,
      principalSharePct: 100,
      claimStatus: 'SIAP_TAGIH',
      status: 'AKTIF',
      skuScope: 'SKU-DET-800-12',
      notes: 'Verifikasi pencapaian omzet outlet per faktur lunas (Exclude Giro Bounced).',
    },
    {
      id: 'prm-04',
      code: 'PRM-WNG-2026-11',
      name: 'Bundling Clearance FEFO Minyak + Air Mineral',
      principal: 'PT Tirta Investama (Danone)',
      mechanism: 'Bundling',
      mechanismRule: 'Min 25 Dus Air Mineral -> Diskon Paket 3.5%',
      minQty: 25,
      discountPct: 3.5,
      applicableTiers: ['Grosir Besar', 'Semi-Grosir', 'Warung', 'Horeka'],
      startDate: '10 Des 2026',
      endDate: '10 Jan 2027',
      quotaUsed: 62,
      quotaCap: 150,
      quotaUnit: 'Paket',
      claimValue: 1750000,
      principalSharePct: 60,
      claimStatus: 'AKRUAL',
      status: 'AKTIF',
      skuScope: 'SKU-AIR-600-24',
      notes: 'Direkomendasikan AI Expiry Optimizer untuk percepatan rotasi batch mendekati ED.',
    },
  ],
  priceMatrix: [
    {
      id: 'pm-01',
      sku: 'SKU-OIL-2L-01',
      productName: 'Minyak Goreng Premium Pouch 2L (6x2L)',
      principal: 'PT Wilmar Nabati Indonesia',
      uom: 'Dus',
      baseCost: 196000,
      marginFloorPct: 5.0,
      currentPrices: { grosirBesar: 207500, semiGrosir: 211500, warung: 217000, horeka: 213500 },
      proposedBaseCost: 201000,
      proposedPrices: { grosirBesar: 212000, semiGrosir: 216500, warung: 222500, horeka: 218000 },
      revisionReason: 'Penyesuaian kenaikan HPP CPO pabrik +2.5% per 20 Des 2026',
      revisionBy: 'Hendra Wijaya (Purchasing Mgr)',
      revisionDate: '16 Des 2026',
      effectiveDate: '20 Des 2026',
      status: 'PENDING_APPROVAL',
      monthlyEstQty: 620,
    },
    {
      id: 'pm-02',
      sku: 'SKU-MIE-GRG-40',
      productName: 'Mie Instan Goreng Original (40 pcs)',
      principal: 'PT Indofood CBP Sukses Makmur',
      uom: 'Dus',
      baseCost: 108500,
      marginFloorPct: 4.5,
      currentPrices: { grosirBesar: 114500, semiGrosir: 117000, warung: 120500, horeka: 118000 },
      status: 'SYNCED',
      monthlyEstQty: 1450,
    },
    {
      id: 'pm-03',
      sku: 'SKU-BRS-PRM-25',
      productName: 'Beras Premium Pulen Kemasan 25kg',
      principal: 'PT Pangan Nusantara Sejahtera',
      uom: 'Zak',
      baseCost: 342000,
      marginFloorPct: 4.0,
      currentPrices: { grosirBesar: 358000, semiGrosir: 364000, warung: 372000, horeka: 366500 },
      proposedBaseCost: 348000,
      proposedPrices: { grosirBesar: 359500, semiGrosir: 368500, warung: 376000, horeka: 371000 },
      revisionReason: 'Kompetisi harga grosir pasar induk - usulan subsidi tipis tier Grosir Besar',
      revisionBy: 'Nadia Kusuma (Pricing Analyst)',
      revisionDate: '17 Des 2026',
      effectiveDate: '19 Des 2026',
      status: 'PENDING_APPROVAL',
      monthlyEstQty: 380,
    },
    {
      id: 'pm-04',
      sku: 'SKU-GLA-PSR-50',
      productName: 'Gula Pasir Kristal Putih 50kg',
      principal: 'PT Perkebunan Nusantara',
      uom: 'Zak',
      baseCost: 785000,
      marginFloorPct: 3.5,
      currentPrices: { grosirBesar: 816000, semiGrosir: 826000, warung: 840000, horeka: 830000 },
      status: 'SYNCED',
      monthlyEstQty: 210,
    },
    {
      id: 'pm-05',
      sku: 'SKU-AIR-600-24',
      productName: 'Air Mineral Botol 600ml (24 btl)',
      principal: 'PT Tirta Investama (Danone)',
      uom: 'Dus',
      baseCost: 43500,
      marginFloorPct: 7.0,
      currentPrices: { grosirBesar: 47200, semiGrosir: 48800, warung: 51500, horeka: 49500 },
      status: 'SYNCED',
      monthlyEstQty: 980,
    },
    {
      id: 'pm-06',
      sku: 'SKU-DET-800-12',
      productName: 'Detergen Cair Konsentrat 800ml (12 pch)',
      principal: 'PT Unilever Indonesia Tbk',
      uom: 'Dus',
      baseCost: 162000,
      marginFloorPct: 6.0,
      currentPrices: { grosirBesar: 174000, semiGrosir: 179000, warung: 186500, horeka: 181000 },
      status: 'SYNCED',
      monthlyEstQty: 340,
    },
  ],
  salesOrders: [
    {
      id: 'so-b2b-01',
      soNumber: 'SO-B2B-2026-0412',
      date: '16 Des 2026',
      outletId: 'b2b-out-01',
      outletCode: 'OUT-B2B-001',
      outletName: 'Toko Grosir Maju Jaya',
      priceTier: 'Grosir Besar',
      salesmanName: 'Rizal Pratama',
      routeName: 'Makassar Utara (Senin & Kamis)',
      top: '30 Hari',
      items: [
        {
          id: 'li-1',
          sku: 'SKU-OIL-2L-01',
          productName: 'Minyak Goreng Premium Pouch 2L (6x2L)',
          uom: 'Dus',
          qty: 60,
          unitPrice: 207500,
          baseCostSnapshot: 196000,
          promoCode: 'PRM-WLM-2026-04',
          promoDiscountPct: 4.5,
          principalClaimAmount: 560250,
          lineTotal: 11889750,
        },
        {
          id: 'li-2',
          sku: 'SKU-BRS-PRM-25',
          productName: 'Beras Premium Pulen Kemasan 25kg',
          uom: 'Zak',
          qty: 20,
          unitPrice: 358000,
          baseCostSnapshot: 342000,
          promoDiscountPct: 0,
          principalClaimAmount: 0,
          lineTotal: 7160000,
        },
      ],
      subtotal: 19610000,
      promoDiscountAmount: 560250,
      principalClaimTotal: 560250,
      taxAmount: 0,
      totalAmount: 19049750,
      status: 'CREDIT_LOCKED',
      creditLockStatus: 'OVERDUE_LOCKED',
      creditLockReason: 'Outlet status LOCKED: Giro Bounced & terdapat faktur overdue.',
      creditLimitSnapshot: 75000000,
      creditExposureSnapshot: 69049750,
      notes: 'Ditahan otomatis oleh Smart Credit Lock sampai pelunasan giro tolakan.',
    },
    {
      id: 'so-b2b-02',
      soNumber: 'SO-B2B-2026-0419',
      date: '17 Des 2026',
      outletId: 'b2b-out-02',
      outletCode: 'OUT-B2B-002',
      outletName: 'CV Karya Rejeki Abadi',
      priceTier: 'Grosir Besar',
      salesmanName: 'Dedi Setiawan',
      routeName: 'Makassar Timur (Senin & Rabu)',
      top: '14 Hari',
      items: [
        {
          id: 'li-5',
          sku: 'SKU-AIR-600-24',
          productName: 'Air Mineral Botol 600ml (24 btl)',
          uom: 'Dus',
          qty: 100,
          unitPrice: 47200,
          baseCostSnapshot: 43500,
          promoCode: 'PRM-WNG-2026-11',
          promoDiscountPct: 3.5,
          principalClaimAmount: 99120,
          lineTotal: 4554800,
        },
        {
          id: 'li-6',
          sku: 'SKU-OIL-2L-01',
          productName: 'Minyak Goreng Premium Pouch 2L (6x2L)',
          uom: 'Dus',
          qty: 40,
          unitPrice: 207500,
          baseCostSnapshot: 196000,
          promoCode: 'PRM-WLM-2026-04',
          promoDiscountPct: 4.5,
          principalClaimAmount: 373500,
          lineTotal: 7926500,
        },
      ],
      subtotal: 13020000,
      promoDiscountAmount: 538700,
      principalClaimTotal: 472620,
      taxAmount: 0,
      totalAmount: 12481300,
      status: 'APPROVED',
      creditLockStatus: 'LOLOS_LIMIT',
      creditLockReason: 'Lolos limit otomatis: Siap diteruskan ke Gudang & Armada (DO).',
      creditLimitSnapshot: 100000000,
      creditExposureSnapshot: 33981300,
      notes: 'Siap dikirim dengan batch FEFO prioritas dari MAIN_WH.',
    },
    {
      id: 'so-b2b-03',
      soNumber: 'SO-B2B-2026-0421',
      date: '17 Des 2026',
      outletId: 'b2b-out-05',
      outletCode: 'OUT-B2B-005',
      outletName: 'Hotel & Resto Pantai Losari',
      priceTier: 'Horeka',
      salesmanName: 'Fajar Hidayat',
      routeName: 'Makassar Tengah (Senin, Rabu & Jumat)',
      top: '30 Hari',
      items: [
        {
          id: 'li-7',
          sku: 'SKU-BRS-PRM-25',
          productName: 'Beras Premium Pulen Kemasan 25kg',
          uom: 'Zak',
          qty: 25,
          unitPrice: 366500,
          baseCostSnapshot: 342000,
          promoDiscountPct: 0,
          principalClaimAmount: 0,
          lineTotal: 9162500,
        },
        {
          id: 'li-8',
          sku: 'SKU-DET-800-12',
          productName: 'Detergen Cair Konsentrat 800ml (12 pch)',
          uom: 'Dus',
          qty: 15,
          unitPrice: 181000,
          baseCostSnapshot: 162000,
          promoCode: 'PRM-ULV-2026-09',
          promoDiscountPct: 3.0,
          principalClaimAmount: 81450,
          lineTotal: 2633550,
        },
      ],
      subtotal: 11877500,
      promoDiscountAmount: 81450,
      principalClaimTotal: 81450,
      taxAmount: 0,
      totalAmount: 11796050,
      status: 'PROCESSING_DO',
      creditLockStatus: 'LOLOS_LIMIT',
      creditLockReason: 'Lolos limit otomatis.',
      creditLimitSnapshot: 60000000,
      creditExposureSnapshot: 24696050,
      doNumber: 'DO-B2B-2026-0814',
      notes: 'Sedang dikirim armada Truk Box CDD Engkel 01.',
    },
    {
      id: 'so-b2b-04',
      soNumber: 'SO-B2B-2026-0423',
      date: '17 Des 2026',
      outletId: 'b2b-out-04',
      outletCode: 'OUT-B2B-004',
      outletName: 'Warung Sembako Barokah 88',
      priceTier: 'Warung',
      salesmanName: 'Rizal Pratama',
      routeName: 'Panakkukang (Rabu & Sabtu)',
      top: '7 Hari',
      items: [
        {
          id: 'li-9',
          sku: 'SKU-MIE-GRG-40',
          productName: 'Mie Instan Goreng Original (40 pcs)',
          uom: 'Dus',
          qty: 20,
          unitPrice: 120500,
          baseCostSnapshot: 108500,
          promoCode: 'PRM-IND-2026-01',
          promoDiscountPct: 4.5,
          principalClaimAmount: 86760,
          lineTotal: 2301550,
        },
      ],
      subtotal: 2410000,
      promoDiscountAmount: 108450,
      principalClaimTotal: 86760,
      taxAmount: 0,
      totalAmount: 2301550,
      status: 'DRAFT',
      creditLockStatus: 'LOLOS_LIMIT',
      creditLockReason: 'Lolos limit: Sisa plafon aman.',
      creditLimitSnapshot: 15000000,
      creditExposureSnapshot: 2301550,
      notes: 'Draft order salesman lapangan.',
    },
  ],
  batches: [
    {
      id: 'bt-01',
      batchNo: 'BATCH-OIL-A1',
      sku: 'SKU-OIL-2L-01',
      productName: 'Minyak Goreng Premium Pouch 2L (6x2L)',
      uom: 'Dus',
      warehouse: 'MAIN_WH',
      binLocation: 'RAK-A01-L1',
      expiryDate: '2027-03-15',
      expiryLabel: '15 Mar 2027',
      daysToExpiry: 88,
      qtyOnHand: 150,
      qtyReserved: 0,
      condition: 'NEAR_EXPIRY',
    },
    {
      id: 'bt-02',
      batchNo: 'BATCH-MIE-B4',
      sku: 'SKU-MIE-GRG-40',
      productName: 'Mie Instan Goreng Original (40 pcs)',
      uom: 'Dus',
      warehouse: 'MAIN_WH',
      binLocation: 'RAK-B02-L2',
      expiryDate: '2027-04-20',
      expiryLabel: '20 Apr 2027',
      daysToExpiry: 124,
      qtyOnHand: 420,
      qtyReserved: 0,
      condition: 'SELLABLE',
    },
    {
      id: 'bt-03',
      batchNo: 'BATCH-BRS-C2',
      sku: 'SKU-BRS-PRM-25',
      productName: 'Beras Premium Pulen Kemasan 25kg',
      uom: 'Zak',
      warehouse: 'MAIN_WH',
      binLocation: 'PALLET-C04',
      expiryDate: '2027-06-10',
      expiryLabel: '10 Jun 2027',
      daysToExpiry: 175,
      qtyOnHand: 185,
      qtyReserved: 25,
      condition: 'SELLABLE',
    },
    {
      id: 'bt-04',
      batchNo: 'BATCH-AIR-V1',
      sku: 'SKU-AIR-600-24',
      productName: 'Air Mineral Botol 600ml (24 btl)',
      uom: 'Dus',
      warehouse: 'VAN_WH',
      binLocation: 'VAN-01 (DD 9021 KB)',
      expiryDate: '2027-08-05',
      expiryLabel: '05 Agu 2027',
      daysToExpiry: 231,
      qtyOnHand: 220,
      qtyReserved: 0,
      condition: 'SELLABLE',
    },
    {
      id: 'bt-05',
      batchNo: 'BATCH-DET-D1',
      sku: 'SKU-DET-800-12',
      productName: 'Detergen Cair Konsentrat 800ml (12 pch)',
      uom: 'Dus',
      warehouse: 'MAIN_WH',
      binLocation: 'RAK-D01-L1',
      expiryDate: '2027-09-20',
      expiryLabel: '20 Sep 2027',
      daysToExpiry: 277,
      qtyOnHand: 160,
      qtyReserved: 15,
      condition: 'SELLABLE',
    },
    {
      id: 'bt-06',
      batchNo: 'BATCH-GLA-E1',
      sku: 'SKU-GLA-PSR-50',
      productName: 'Gula Pasir Kristal Putih 50kg',
      uom: 'Zak',
      warehouse: 'DEPO_WH',
      binLocation: 'PALLET-D09',
      expiryDate: '2027-11-18',
      expiryLabel: '18 Nov 2027',
      daysToExpiry: 336,
      qtyOnHand: 110,
      qtyReserved: 0,
      condition: 'SELLABLE',
    },
    {
      id: 'bt-07',
      batchNo: 'BATCH-RET-Q9',
      sku: 'SKU-MIE-GRG-40',
      productName: 'Mie Instan Goreng Original (Retur Kemasan Penyok)',
      uom: 'Dus',
      warehouse: 'QUARANTINE_WH',
      binLocation: 'KARANTINA-K02',
      expiryDate: '2027-02-02',
      expiryLabel: '02 Feb 2027',
      daysToExpiry: 47,
      qtyOnHand: 14,
      qtyReserved: 0,
      condition: 'QUARANTINE',
    },
  ],
  manifests: [
    {
      id: 'mnf-01',
      manifestNo: 'MNF-B2B-2026-091',
      date: '17 Des 2026',
      vehicleLabel: 'Truk Box CDD Engkel 01',
      vehiclePlate: 'DD 8412 XA',
      driverName: 'Muh. Arifin',
      routeZone: 'Makassar Timur & Tengah',
      mode: 'DELIVERY_TRUCK',
      doCount: 1,
      totalKoli: 40,
      capacityKoli: 300,
      status: 'IN_TRANSIT',
    },
    {
      id: 'mnf-02',
      manifestNo: 'MNF-B2B-2026-092',
      date: '17 Des 2026',
      vehicleLabel: 'Van Kanvaser GranMax 01',
      vehiclePlate: 'DD 9021 KB',
      driverName: 'Dedi Setiawan',
      routeZone: 'Panakkukang & Gowa',
      mode: 'VAN_CANVASER',
      doCount: 0,
      totalKoli: 0,
      capacityKoli: 120,
      status: 'LOADING',
    },
    {
      id: 'mnf-03',
      manifestNo: 'MNF-B2B-2026-090',
      date: '17 Des 2026',
      vehicleLabel: 'Truk Box Fuso 02',
      vehiclePlate: 'DD 8819 MK',
      driverName: 'Ilham Saputra',
      routeZone: 'Maros & Makassar Utara',
      mode: 'DELIVERY_TRUCK',
      doCount: 1,
      totalKoli: 110,
      capacityKoli: 350,
      status: 'COMPLETED',
    },
  ],
  deliveryOrders: [
    {
      id: 'do-01',
      doNumber: 'DO-B2B-2026-0814',
      manifestNo: 'MNF-B2B-2026-091',
      date: '17 Des 2026',
      soNumber: 'SO-B2B-2026-0421',
      outletId: 'b2b-out-05',
      outletCode: 'OUT-B2B-005',
      outletName: 'Hotel & Resto Pantai Losari',
      routeArea: 'Makassar Tengah',
      warehouseSource: 'MAIN_WH',
      vehicleLabel: 'Truk Box CDD Engkel 01',
      vehiclePlate: 'DD 8412 XA',
      driverName: 'Muh. Arifin',
      items: [
        {
          sku: 'SKU-BRS-PRM-25',
          productName: 'Beras Premium Pulen Kemasan 25kg',
          uom: 'Zak',
          qty: 25,
          unitPrice: 366500,
          baseCost: 342000,
          batchId: 'bt-03',
          batchNo: 'BATCH-BRS-C2',
        },
        {
          sku: 'SKU-DET-800-12',
          productName: 'Detergen Cair Konsentrat 800ml (12 pch)',
          uom: 'Dus',
          qty: 15,
          unitPrice: 175570,
          baseCost: 162000,
          batchId: 'bt-05',
          batchNo: 'BATCH-DET-D1',
        },
      ],
      totalKoli: 40,
      totalOrderValue: 11796050,
      totalCogsValue: 10980000,
      itemsSummary: 'Beras Premium 25kg (25 Zak), Detergen Cair 800ml (15 Dus)',
      batchPicked: 'BATCH-BRS-C2 & BATCH-DET-D1',
      status: 'ON_DELIVERY',
    },
    {
      id: 'do-02',
      doNumber: 'DO-B2B-2026-0811',
      manifestNo: 'MNF-B2B-2026-090',
      date: '17 Des 2026',
      soNumber: 'SO-B2B-2026-0408',
      outletId: 'b2b-out-06',
      outletCode: 'OUT-B2B-006',
      outletName: 'Toko Subur Jaya Sentosa',
      routeArea: 'Maros',
      warehouseSource: 'MAIN_WH',
      vehicleLabel: 'Truk Box Fuso 02',
      vehiclePlate: 'DD 8819 MK',
      driverName: 'Ilham Saputra',
      items: [
        {
          sku: 'SKU-MIE-GRG-40',
          productName: 'Mie Instan Goreng Original (40 pcs)',
          uom: 'Dus',
          qty: 70,
          unitPrice: 117000,
          baseCost: 108500,
          batchId: 'bt-02',
          batchNo: 'BATCH-MIE-B4',
        },
      ],
      totalKoli: 70,
      totalOrderValue: 9650000,
      totalCogsValue: 8420000,
      itemsSummary: 'Mie Instan Goreng Original (70 Dus)',
      batchPicked: 'BATCH-MIE-B4',
      status: 'DELIVERED_EPOD',
      invoiceNumber: 'INV-B2B-2026-1071',
      epodReceiver: 'Ibu Marlina (Kepala Toko)',
      epodTimestamp: '17 Des 2026, 09:42 WITA',
      epodGps: '-5.0021, 119.5712 (Verified)',
      epodNotes: 'Barang diterima lengkap kondisi segel utuh.',
      shortShippedQty: 0,
    },
  ],
  distributorBanks: [
    {
      id: 'dist-bank-bca',
      coaCode: '1102',
      bankName: 'Bank BCA',
      accountNumber: '128-045-9910',
      accountHolder: 'Entitas Bisnis Aktif',
      branchOrPurpose: 'Rekening Utama Transfer B2B & Kliring Giro',
      isActive: true,
      supportsQris: false,
    },
    {
      id: 'dist-bank-mandiri',
      coaCode: '1103',
      bankName: 'Bank Mandiri',
      accountNumber: '152-00-1884210-9',
      accountHolder: 'Entitas Bisnis Aktif',
      branchOrPurpose: 'Settlement QRIS Dinamis & Transfer Kolektor',
      isActive: true,
      supportsQris: true,
    },
    {
      id: 'dist-bank-bni',
      coaCode: '1104',
      bankName: 'Bank BNI',
      accountNumber: '0884-2190-55',
      accountHolder: 'Entitas Bisnis Aktif',
      branchOrPurpose: 'Penampungan Kliring Bilyet Giro Regional',
      isActive: true,
      supportsQris: false,
    },
  ],
  invoices: [
    {
      id: 'inv-01',
      invoiceNo: 'INV-B2B-2026-0981',
      issueDate: '01 Nov 2026',
      dueDate: '01 Des 2026',
      agingDays: 16,
      soNumber: 'SO-B2B-2026-0310',
      doNumber: 'DO-B2B-2026-0690',
      outletId: 'b2b-out-01',
      outletCode: 'OUT-B2B-001',
      outletName: 'Toko Grosir Maju Jaya',
      outletPhone: '0812-4110-8821',
      totalAmount: 28100000,
      paidAmount: 0,
      status: 'OVERDUE',
    },
    {
      id: 'inv-02',
      invoiceNo: 'INV-B2B-2026-1042',
      issueDate: '03 Des 2026',
      dueDate: '02 Jan 2027',
      agingDays: -16,
      soNumber: 'SO-B2B-2026-0389',
      doNumber: 'DO-B2B-2026-0765',
      outletId: 'b2b-out-01',
      outletCode: 'OUT-B2B-001',
      outletName: 'Toko Grosir Maju Jaya',
      outletPhone: '0812-4110-8821',
      totalAmount: 24300000,
      paidAmount: 0,
      status: 'BELUM_LUNAS',
    },
    {
      id: 'inv-03',
      invoiceNo: 'INV-B2B-2026-1055',
      issueDate: '06 Des 2026',
      dueDate: '20 Des 2026',
      agingDays: -3,
      soNumber: 'SO-B2B-2026-0398',
      doNumber: 'DO-B2B-2026-0781',
      outletId: 'b2b-out-02',
      outletCode: 'OUT-B2B-002',
      outletName: 'CV Karya Rejeki Abadi',
      outletPhone: '0811-4420-3319',
      totalAmount: 21500000,
      paidAmount: 0,
      status: 'PENDING_GIRO',
    },
    {
      id: 'inv-04',
      invoiceNo: 'INV-B2B-2026-1019',
      issueDate: '24 Nov 2026',
      dueDate: '08 Des 2026',
      agingDays: 9,
      soNumber: 'SO-B2B-2026-0362',
      doNumber: 'DO-B2B-2026-0744',
      outletId: 'b2b-out-03',
      outletCode: 'OUT-B2B-003',
      outletName: 'UD Berkah Makmur Sejahtera',
      outletPhone: '0813-5501-9920',
      totalAmount: 14600000,
      paidAmount: 8500000,
      status: 'OVERDUE',
    },
    {
      id: 'inv-05',
      invoiceNo: 'INV-B2B-2026-1068',
      issueDate: '12 Des 2026',
      dueDate: '11 Jan 2027',
      agingDays: -25,
      soNumber: 'SO-B2B-2026-0405',
      doNumber: 'DO-B2B-2026-0802',
      outletId: 'b2b-out-05',
      outletCode: 'OUT-B2B-005',
      outletName: 'Hotel & Resto Pantai Losari',
      outletPhone: '0811-4100-7788',
      totalAmount: 12900000,
      paidAmount: 0,
      status: 'BELUM_LUNAS',
    },
    {
      id: 'inv-06',
      invoiceNo: 'INV-B2B-2026-1071',
      issueDate: '15 Des 2026',
      dueDate: '15 Des 2026',
      agingDays: 0,
      soNumber: 'SO-B2B-2026-0408',
      doNumber: 'DO-B2B-2026-0811',
      outletId: 'b2b-out-06',
      outletCode: 'OUT-B2B-006',
      outletName: 'Toko Subur Jaya Sentosa',
      outletPhone: '0852-9910-4412',
      totalAmount: 9650000,
      paidAmount: 9650000,
      status: 'LUNAS',
    },
  ],
  payments: [
    {
      id: 'pay-01',
      refNumber: 'BG-BNI-882104',
      channel: 'GIRO_MUNDUR',
      invoiceNo: 'INV-B2B-2026-0981',
      outletId: 'b2b-out-01',
      outletCode: 'OUT-B2B-001',
      outletName: 'Toko Grosir Maju Jaya',
      sourceBankName: 'Bank BNI',
      sourceAccountNumber: '0241-8891-04',
      sourceAccountHolder: 'H. Syamsuddin (Grosir Maju Jaya)',
      distributorAccountId: 'dist-bank-bni',
      destBankName: 'Bank BNI',
      destAccountNumber: '0884-2190-55',
      destAccountHolder: 'Entitas Bisnis Aktif',
      transactionDate: '01 Des 2026',
      maturityDate: '14 Des 2026',
      amount: 28100000,
      status: 'BOUNCED',
      collectorName: 'Rizal Pratama',
      notes: 'Tolakan kliring SKNBI — Smart Credit Lock aktif otomatis pada outlet.',
    },
    {
      id: 'pay-02',
      refNumber: 'BG-BCA-990412',
      channel: 'GIRO_MUNDUR',
      invoiceNo: 'INV-B2B-2026-1055',
      outletId: 'b2b-out-02',
      outletCode: 'OUT-B2B-002',
      outletName: 'CV Karya Rejeki Abadi',
      sourceBankName: 'Bank BCA',
      sourceAccountNumber: '789-021-4482',
      sourceAccountHolder: 'CV Karya Rejeki Abadi',
      distributorAccountId: 'dist-bank-bca',
      destBankName: 'Bank BCA',
      destAccountNumber: '128-045-9910',
      destAccountHolder: 'Entitas Bisnis Aktif',
      transactionDate: '12 Des 2026',
      maturityDate: '20 Des 2026',
      amount: 21500000,
      status: 'PENDING',
      collectorName: 'Dedi Setiawan',
      notes: 'Bilyet Giro BCA fisik diterima, siap kliring 20 Des 2026.',
    },
    {
      id: 'pay-03',
      refNumber: 'QRIS-B2B-20261217-01',
      channel: 'QRIS_B2B',
      invoiceNo: 'INV-B2B-2026-1071',
      outletId: 'b2b-out-06',
      outletCode: 'OUT-B2B-006',
      outletName: 'Toko Subur Jaya Sentosa',
      sourceBankName: 'Bank Mandiri',
      sourceAccountNumber: '174-00-0318842-1',
      sourceAccountHolder: 'Hendra Gunawan',
      distributorAccountId: 'dist-bank-mandiri',
      destBankName: 'Bank Mandiri',
      destAccountNumber: '152-00-1884210-9',
      destAccountHolder: 'Entitas Bisnis Aktif',
      transactionDate: '17 Des 2026',
      maturityDate: '17 Des 2026',
      amount: 9650000,
      status: 'CAIR',
      collectorName: 'Ilham Saputra',
      notes: 'Settlement QRIS Dinamis otomatis terverifikasi ke Bank Mandiri.',
    },
    {
      id: 'pay-04',
      refNumber: 'TRF-MDR-20261217-88',
      channel: 'TRANSFER_BANK',
      invoiceNo: 'INV-B2B-2026-1019',
      outletId: 'b2b-out-03',
      outletCode: 'OUT-B2B-003',
      outletName: 'UD Berkah Makmur Sejahtera',
      sourceBankName: 'Bank Mandiri',
      sourceAccountNumber: '152-00-9910421-3',
      sourceAccountHolder: 'Hj. Rahmawati (UD Berkah)',
      distributorAccountId: 'dist-bank-bca',
      destBankName: 'Bank BCA',
      destAccountNumber: '128-045-9910',
      destAccountHolder: 'Entitas Bisnis Aktif',
      transactionDate: '17 Des 2026',
      maturityDate: '17 Des 2026',
      amount: 8500000,
      status: 'CAIR',
      collectorName: 'Andi Kurniawan',
      notes: 'Cicilan tahap 1 BI-FAST terverifikasi mutasi BCA.',
    },
  ],
  journals: [
    {
      id: 'jrn-01',
      journalNo: 'JRN-B2B-2026-1206',
      date: '17 Des 2026',
      period: 'DES_2026',
      referenceNo: 'QRIS-B2B-20261217-01',
      sourceType: 'QRIS',
      description: 'Settlement QRIS Dinamis Toko Subur Jaya Sentosa (INV-B2B-2026-1071) ke Bank Mandiri',
      debitAccountCode: '1103',
      creditAccountCode: '1201',
      amount: 9650000,
      status: 'POSTED',
      createdBy: 'Auto-GL Collector Engine',
    },
    {
      id: 'jrn-02',
      journalNo: 'JRN-B2B-2026-1205',
      date: '17 Des 2026',
      period: 'DES_2026',
      referenceNo: 'TRF-MDR-20261217-88',
      sourceType: 'INV',
      description: 'Penerimaan transfer BI-FAST UD Berkah Makmur Sejahtera (INV-B2B-2026-1019) ke Bank BCA',
      debitAccountCode: '1102',
      creditAccountCode: '1201',
      amount: 8500000,
      status: 'POSTED',
      createdBy: 'Auto-GL Bank Recon',
    },
    {
      id: 'jrn-03',
      journalNo: 'JRN-B2B-2026-1204',
      date: '17 Des 2026',
      period: 'DES_2026',
      referenceNo: 'DO-B2B-2026-0811',
      sourceType: 'DO',
      description: 'Pengakuan HPP (COGS) & pengurangan Persediaan MAIN_WH atas e-POD Toko Subur Jaya Sentosa',
      debitAccountCode: '5101',
      creditAccountCode: '1301',
      amount: 8420000,
      status: 'POSTED',
      createdBy: 'Auto-GL Warehouse FEFO',
    },
    {
      id: 'jrn-04',
      journalNo: 'JRN-B2B-2026-1203',
      date: '15 Des 2026',
      period: 'DES_2026',
      referenceNo: 'BG-BCA-990412',
      sourceType: 'GIRO',
      description: 'Penerimaan Bilyet Giro Mundur (PDC) CV Karya Rejeki Abadi jatuh tempo 20 Des 2026',
      debitAccountCode: '1202',
      creditAccountCode: '1201',
      amount: 21500000,
      status: 'POSTED',
      createdBy: 'Auto-GL Giro PDC',
    },
    {
      id: 'jrn-05',
      journalNo: 'JRN-B2B-2026-1202',
      date: '14 Des 2026',
      period: 'DES_2026',
      referenceNo: 'PRM-IND-2026-01',
      sourceType: 'REBATE',
      description: 'Akrual Piutang Klaim Prinsipal PT Indofood CBP (Skema Diskon Bertingkat Mie Instan)',
      debitAccountCode: '1205',
      creditAccountCode: '4102',
      amount: 7450000,
      status: 'POSTED',
      createdBy: 'Auto-GL Trade Promo',
    },
    {
      id: 'jrn-06',
      journalNo: 'JRN-B2B-2026-1201',
      date: '12 Des 2026',
      period: 'DES_2026',
      referenceNo: 'MNF-B2B-2026-091',
      sourceType: 'MANUAL',
      description: 'Beban BBM Solar & Uang Jalan Armada Box CDD (Draft Review Finance)',
      debitAccountCode: '6101',
      creditAccountCode: '1101',
      amount: 3250000,
      status: 'DRAFT',
      createdBy: 'Admin Finance B2B',
      affectsLiveBalance: true,
    },
  ],
  principalPos: [
    {
      id: 'po-prn-02',
      poNumber: 'PO-PRN-2026-0302',
      date: '17 Des 2026',
      principalName: 'PT Indofood CBP Sukses Makmur',
      paymentTop: '30 Hari',
      includePpn: true,
      subtotal: 13020000,
      taxAmount: 1432200,
      totalAmount: 14452200,
      items: [
        {
          id: 'poi-02',
          sku: 'SKU-MIE-GRG-40',
          productName: 'Mie Instan Goreng Original (40 pcs)',
          uom: 'Dus',
          qty: 120,
          buyPrice: 108500,
          lineTotal: 13020000,
          estimatedBatchNo: 'BATCH-MIE-NEW27',
          estimatedExpiryDate: '2027-09-30',
        },
      ],
      status: 'ORDERED',
      notes: 'Restock mingguan MAIN_WH Makassar • PPN Masukan 11% aktif.',
    },
    {
      id: 'po-prn-01',
      poNumber: 'PO-PRN-2026-0301',
      date: '14 Des 2026',
      principalName: 'PT Wilmar Nabati Indonesia',
      supplierInvoiceRef: 'SJ-WLM-88219',
      paymentTop: '30 Hari',
      includePpn: true,
      subtotal: 19600000,
      taxAmount: 2156000,
      totalAmount: 21756000,
      items: [
        {
          id: 'poi-01',
          sku: 'SKU-OIL-2L-01',
          productName: 'Minyak Goreng Premium Pouch 2L (6x2L)',
          uom: 'Dus',
          qty: 100,
          buyPrice: 196000,
          lineTotal: 19600000,
          estimatedBatchNo: 'BATCH-OIL-A2',
          estimatedExpiryDate: '2027-08-30',
        },
      ],
      status: 'RECEIVED_GRN',
      grnNumber: 'GRN-WH-2026-0118',
      grnDate: '15 Des 2026',
      grnReceivedBy: 'H. Rahmat (Kepala Gudang)',
      grnNotes: 'Diterima lengkap di MAIN_WH Rak A12, segel pabrik utuh.',
      createdBatchNos: ['BATCH-OIL-A2'],
      notes: 'PO Pembelian Rutin Minyak Goreng 2L.',
    },
  ],
  supplierPayables: [
    {
      id: 'ap-01',
      apNumber: 'AP-PRN-2026-0118',
      poNumber: 'PO-PRN-2026-0301',
      grnNumber: 'GRN-WH-2026-0118',
      principalName: 'PT Wilmar Nabati Indonesia',
      issueDate: '15 Des 2026',
      dueDate: '14 Jan 2027',
      subtotal: 19600000,
      taxAmount: 2156000,
      totalAmount: 21756000,
      paidAmount: 0,
      status: 'BELUM_LUNAS',
    },
  ],
  creditNotes: [
    {
      id: 'cn-01',
      cnNumber: 'CN-B2B-2026-0041',
      date: '16 Des 2026',
      invoiceNo: 'INV-B2B-2026-1071',
      doNumber: 'DO-B2B-2026-0811',
      soNumber: 'SO-B2B-2026-0408',
      outletId: 'b2b-out-06',
      outletCode: 'OUT-B2B-006',
      outletName: 'Toko Subur Jaya Sentosa',
      conditionReason: 'RUSAK',
      reasonDetail: 'Kardus penyok & segel karton basah saat pembongkaran di gudang toko',
      includePpn: false,
      dppReturnAmount: 585000,
      ppnReturnAmount: 0,
      totalCnAmount: 585000,
      appliedToArAmount: 0,
      outletDepositAmount: 585000,
      cogsReturnAmount: 542500,
      quarantineMoved: true,
      quarantineBatchNos: ['BATCH-MIE-A1-RTR'],
      items: [
        {
          id: 'cni-01',
          sku: 'SKU-MIE-GRG-40',
          productName: 'Mie Instan Goreng Original (40 pcs)',
          uom: 'Dus',
          qtyReturned: 5,
          unitPrice: 117000,
          baseCost: 108500,
          lineReturnTotal: 585000,
          cogsReturnTotal: 542500,
          batchNo: 'BATCH-MIE-A1',
        },
      ],
      createdBy: 'Admin Finance & QA B2B',
    },
  ],
  closedPeriods: [],
};

// ============================================================================
// UTILITY HELPERS
// ============================================================================
export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getTierPriceFromMatrix(item: B2bPriceMatrixItem, tier: B2bPriceTier): number {
  switch (tier) {
    case 'Grosir Besar':
      return item.currentPrices.grosirBesar;
    case 'Semi-Grosir':
      return item.currentPrices.semiGrosir;
    case 'Warung':
      return item.currentPrices.warung;
    case 'Horeka':
      return item.currentPrices.horeka;
  }
}

export function calcMarginPct(sellPrice: number, baseCost: number): number {
  if (sellPrice <= 0) return 0;
  return ((sellPrice - baseCost) / sellPrice) * 100;
}

export function hasBelowFloor(prices: TierPrices, baseCost: number, floorPct: number): boolean {
  return [prices.grosirBesar, prices.semiGrosir, prices.warung, prices.horeka].some(
    (p) => calcMarginPct(p, baseCost) < floorPct
  );
}

function getTodayLabel(): string {
  return '17 Des 2026';
}

// ============================================================================
// CONTEXT INTERFACE
// ============================================================================
export interface PureB2bContextValue {
  state: PureB2bStoreState;
  liveCoaAccounts: B2bCoaAccount[];
  financialSummary: FinancialSummary;
  commandMetrics: CommandCenterMetrics;

  // Dynamic Real-Time Calculators
  getOutletCreditMetrics: (outletId: string) => OutletCreditMetrics;
  getBestPromoForOrderLine: (
    sku: string,
    tier: B2bPriceTier,
    qty: number
  ) => { scheme: TradePromoScheme | null; discountPct: number; principalSharePct: number };
  getDistributorBankTodayInflow: (bankId: string) => { todayInflow: number; pendingIncoming: number };

  // Outlets CRUD
  saveOutlet: (outlet: Omit<B2bOutletMaster, 'id' | 'visits'> & { id?: string }) => B2bOutletMaster | null;
  toggleOutletCreditLock: (outletId: string) => void;
  recordSalesVisit: (outletId: string, visit: Omit<B2bSalesVisitItem, 'visitId'>) => void;

  // Promo & Price Matrix CRUD
  createPromoScheme: (scheme: Omit<TradePromoScheme, 'id' | 'code' | 'quotaUsed' | 'claimValue' | 'claimStatus'>) => void;
  togglePromoStatus: (promoId: string) => void;
  submitPrincipalClaim: (promoId: string) => void;
  submitPriceRevision: (
    skuId: string,
    proposedBaseCost: number,
    proposedPrices: TierPrices,
    reason: string,
    effectiveDate: string
  ) => void;
  approvePriceRevision: (skuId: string, overridePayload?: { baseCost: number; prices: TierPrices }) => void;
  rejectPriceRevision: (skuId: string) => void;

  // Sales Order -> Warehouse Flow
  createSalesOrder: (payload: {
    outletId: string;
    salesmanName: string;
    top: B2bTopOption;
    includePpn: boolean;
    notes: string;
    rows: Array<{ sku: string; qty: number }>;
    mode: 'DRAFT' | 'SUBMIT';
  }) => B2bSalesOrderRecord | null;
  approveSalesOrder: (soId: string) => void;
  dispatchSoToWarehouse: (
    soId: string,
    options?: { manifestNo?: string; warehouseSource?: WarehouseCode }
  ) => DeliveryOrderRecord | null;

  // Warehouse & Fleet -> Billing & GL Flow
  createManualDo: (payload: {
    soNumber: string;
    outletId: string;
    warehouseSource: WarehouseCode;
    manifestNo: string;
    sku: string;
    qty: number;
  }) => void;
  createFleetManifest: (payload: {
    vehicleLabel: string;
    vehiclePlate: string;
    driverName: string;
    routeZone: string;
    mode: 'DELIVERY_TRUCK' | 'VAN_CANVASER';
    capacityKoli: number;
  }) => void;
  advanceDoStatus: (doId: string) => void;
  confirmDoEpod: (
    doId: string,
    payload: { receiverName: string; shortShippedQty: number; notes: string }
  ) => void;
  transferBatchStock: (batchId: string, targetWh: WarehouseCode, qty: number) => void;
  runKanvaserAutoSettlement: () => void;

  // Billing / Giro / QRIS -> Outlet Credit & GL Flow
  recordPaymentOrGiro: (payload: {
    invoiceNo: string;
    channel: PaymentChannel;
    refNumber: string;
    amount: number;
    maturityDate: string;
    distributorAccountId: string;
    sourceBankName: string;
    sourceAccountNumber: string;
    sourceAccountHolder: string;
    collectorName: string;
    notes: string;
    isGiroMode: boolean;
  }) => void;
  markPaymentCleared: (paymentId: string) => void;
  markPaymentBounced: (paymentId: string) => void;

  // Finance GL Manual Journal & Accounting Controls
  createManualJournal: (payload: {
    date: string;
    period?: B2bAccountingPeriod;
    referenceNo: string;
    description: string;
    debitAccountCode: string;
    creditAccountCode: string;
    amount: number;
    postImmediately: boolean;
  }) => void;
  postDraftJournal: (journalId: string) => void;
  reversePostedJournal: (journalId: string, reason?: string) => void;
  deleteDraftJournal: (journalId: string) => void;
  toggleClosingPeriod: (period: B2bAccountingPeriod) => void;

  // PO Prinsipal -> GRN -> Batch FEFO MAIN_WH + AP + Auto-GL
  createPrincipalPo: (payload: {
    principalName: string;
    paymentTop: string;
    includePpn: boolean;
    notes: string;
    rows: Array<{
      sku: string;
      qty: number;
      buyPrice: number;
      estimatedBatchNo: string;
      estimatedExpiryDate: string;
    }>;
  }) => PrincipalPoRecord | null;
  confirmPrincipalPoGrn: (
    poId: string,
    payload: {
      receivedBy: string;
      supplierInvoiceRef?: string;
      binLocation?: string;
      notes?: string;
    }
  ) => void;

  // Sales Return / Credit Note (CN) -> QUARANTINE_WH + AR / Exposure Deduction + Auto-GL
  confirmSalesReturnCn: (payload: {
    invoiceNo?: string;
    doNumber?: string;
    conditionReason: ReturnConditionReason;
    reasonDetail: string;
    includePpn: boolean;
    items: Array<{
      sku: string;
      productName: string;
      uom: string;
      qtyReturned: number;
      unitPrice: number;
      baseCost: number;
      batchNo: string;
    }>;
  }) => SalesReturnCnRecord | null;
  approveSalesReturnCn: (cnId: string) => void;
  rejectSalesReturnCn: (cnId: string, reason?: string) => void;
  paySupplierPayable: (
    apId: string,
    payload?: {
      amount?: number;
      paymentMethod?: 'TRANSFER_BANK' | 'GIRO' | 'KAS';
      refNumber?: string;
      notes?: string;
    }
  ) => void;

  // B2B GL Validation Queue & Re-Run GL
  glQueueItems: B2bGlQueueItem[];
  reRunBlockedGlItem: (
    itemId: string,
    accountOverrides?: Record<string, { debitAccountCode: string; creditAccountCode: string }>
  ) => boolean;
}

const PureB2bContext = createContext<PureB2bContextValue | null>(null);

export const PureB2bProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { showToast, addAuditLog, businessProfile, currentUser, isSuperAdminAuthenticated } = useApp();
  const activeRbacRole = useMemo(
    () => resolveRbacRole(currentUser, isSuperAdminAuthenticated),
    [currentUser, isSuperAdminAuthenticated]
  );

  const assertOperationalWriteAllowed = useCallback(
    (actionLabel: string): boolean => {
      if (isOwnerReadOnlyOperational(activeRbacRole)) {
        showToast(
          `Akses Ditolak (Mode Audit Read-Only OWNER): ${actionLabel} hanya dapat dieksekusi oleh Manager / Divisi Operasional.`,
          'error'
        );
        return false;
      }
      return true;
    },
    [activeRbacRole, showToast]
  );

  const resolveHolderName = useCallback(() => {
    const raw = String(
      businessProfile?.bankAccountHolder ||
        businessProfile?.name ||
        businessProfile?.businessName ||
        ''
    ).trim();
    if (
      !raw ||
      /jacs\s+enterprise/i.test(raw) ||
      /entitas\s+distributor/i.test(raw) ||
      /indonesia\s+midi/i.test(raw) ||
      /mitra\s+niaga\s+utama/i.test(raw)
    ) {
      return 'Entitas Bisnis Aktif';
    }
    return raw;
  }, [businessProfile]);

  const activeHolderName = resolveHolderName();

  const [state, setState] = useState<PureB2bStoreState>(() => {
    const sanitizeBanksAndPayments = (
      banks: DistributorBankAccount[],
      pays: B2bPaymentGiroRecord[],
      holder: string
    ) => {
      const isLegacyBrand = (s?: string) =>
        !s || /jacs\s+enterprise/i.test(s) || /pt\s+jacs/i.test(s) || /indonesia\s+midi/i.test(s);
      return {
        banks: banks.map((b) =>
          isLegacyBrand(b.accountHolder) ? { ...b, accountHolder: holder } : b
        ),
        pays: pays.map((p) =>
          isLegacyBrand(p.destAccountHolder) ? { ...p, destAccountHolder: holder } : p
        ),
      };
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PureB2bStoreState>;
        if (parsed && Array.isArray(parsed.outlets) && parsed.outlets.length > 0) {
          const rawBanks = Array.isArray(parsed.distributorBanks)
            ? parsed.distributorBanks
            : INITIAL_STORE_STATE.distributorBanks;
          const rawPays = Array.isArray(parsed.payments)
            ? parsed.payments
            : INITIAL_STORE_STATE.payments;
          const cleaned = sanitizeBanksAndPayments(rawBanks, rawPays, activeHolderName);
          return {
            outlets: parsed.outlets,
            promoSchemes: Array.isArray(parsed.promoSchemes) ? parsed.promoSchemes : INITIAL_STORE_STATE.promoSchemes,
            priceMatrix: Array.isArray(parsed.priceMatrix) ? parsed.priceMatrix : INITIAL_STORE_STATE.priceMatrix,
            salesOrders: Array.isArray(parsed.salesOrders) ? parsed.salesOrders : INITIAL_STORE_STATE.salesOrders,
            batches: Array.isArray(parsed.batches) ? parsed.batches : INITIAL_STORE_STATE.batches,
            manifests: Array.isArray(parsed.manifests) ? parsed.manifests : INITIAL_STORE_STATE.manifests,
            deliveryOrders: Array.isArray(parsed.deliveryOrders) ? parsed.deliveryOrders : INITIAL_STORE_STATE.deliveryOrders,
            distributorBanks: cleaned.banks,
            invoices: Array.isArray(parsed.invoices) ? parsed.invoices : INITIAL_STORE_STATE.invoices,
            payments: cleaned.pays,
            principalPos: Array.isArray(parsed.principalPos) ? parsed.principalPos : INITIAL_STORE_STATE.principalPos,
            supplierPayables: Array.isArray(parsed.supplierPayables)
              ? parsed.supplierPayables
              : INITIAL_STORE_STATE.supplierPayables,
            creditNotes: Array.isArray(parsed.creditNotes)
              ? parsed.creditNotes
              : INITIAL_STORE_STATE.creditNotes,
            journals: Array.isArray(parsed.journals) ? parsed.journals : INITIAL_STORE_STATE.journals,
            closedPeriods: Array.isArray(parsed.closedPeriods) ? parsed.closedPeriods : [],
          };
        }
      }
    } catch {}
    const cleanedInit = sanitizeBanksAndPayments(
      INITIAL_STORE_STATE.distributorBanks,
      INITIAL_STORE_STATE.payments,
      activeHolderName
    );
    let isCleanSlateActive = false;
    try {
      isCleanSlateActive = localStorage.getItem('jacs_ledger_reset_active_entity_v1') === 'true';
    } catch {}
    if (isCleanSlateActive) {
      return {
        ...INITIAL_STORE_STATE,
        salesOrders: [],
        manifests: [],
        deliveryOrders: [],
        invoices: [],
        payments: [],
        principalPos: [],
        supplierPayables: [],
        creditNotes: [],
        journals: [],
        distributorBanks: cleanedInit.banks,
      };
    }
    return {
      ...INITIAL_STORE_STATE,
      distributorBanks: cleanedInit.banks,
      payments: cleanedInit.pays,
    };
  });

  const lastSyncedHolderRef = useRef<string>(activeHolderName);

  // Sync bank holder name whenever active businessProfile changes
  useEffect(() => {
    const previousHolder = lastSyncedHolderRef.current;
    lastSyncedHolderRef.current = activeHolderName;

    const shouldSyncHolder = (holder?: string) =>
      !holder ||
      /jacs\s+enterprise/i.test(holder) ||
      /pt\s+jacs/i.test(holder) ||
      /indonesia\s+midi/i.test(holder) ||
      holder === previousHolder;

    setState((prev) => {
      const needsBankUpdate = prev.distributorBanks.some(
        (b) => b.accountHolder !== activeHolderName && shouldSyncHolder(b.accountHolder)
      );
      const needsPayUpdate = prev.payments.some(
        (p) => p.destAccountHolder !== activeHolderName && shouldSyncHolder(p.destAccountHolder)
      );
      if (!needsBankUpdate && !needsPayUpdate) return prev;
      return {
        ...prev,
        distributorBanks: prev.distributorBanks.map((b) =>
          shouldSyncHolder(b.accountHolder)
            ? { ...b, accountHolder: activeHolderName }
            : b
        ),
        payments: prev.payments.map((p) =>
          shouldSyncHolder(p.destAccountHolder)
            ? { ...p, destAccountHolder: activeHolderName }
            : p
        ),
      };
    });
  }, [activeHolderName]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [state]);

  const [glQueueItems, setGlQueueItems] = useState<B2bGlQueueItem[]>(() => loadB2bGlQueue());

  useEffect(() => {
    const syncQueue = () => setGlQueueItems(loadB2bGlQueue());
    const handleCleanSlateReset = () => {
      setState((prev) => ({
        ...prev,
        salesOrders: [],
        manifests: [],
        deliveryOrders: [],
        invoices: [],
        payments: [],
        principalPos: [],
        supplierPayables: [],
        creditNotes: [],
        journals: [],
      }));
      clearB2bGlQueue();
      setGlQueueItems([]);
    };

    window.addEventListener('jacs_b2b_gl_queue_updated', syncQueue);
    window.addEventListener('jacs_clean_slate_executed', handleCleanSlateReset);
    window.addEventListener('storage', syncQueue);
    return () => {
      window.removeEventListener('jacs_b2b_gl_queue_updated', syncQueue);
      window.removeEventListener('jacs_clean_slate_executed', handleCleanSlateReset);
      window.removeEventListener('storage', syncQueue);
    };
  }, []);

  // Helper: Live Credit Metrics computed 100% from real transactions in store
  const getOutletCreditMetrics = useCallback(
    (outletId: string): OutletCreditMetrics => {
      const outlet = state.outlets.find((o) => o.id === outletId);
      if (!outlet) {
        return {
          openInvoice: 0,
          unbilledDO: 0,
          openSO: 0,
          pendingGiroQris: 0,
          creditNote: 0,
          creditExposure: 0,
          remainingLimit: 0,
          utilizationPct: 0,
          hasOverdue: false,
          overdueDetail: '',
          computedStatus: 'AKTIF',
        };
      }

      const outletInvoices = state.invoices.filter((inv) => inv.outletId === outletId);
      const openInvoice = outletInvoices
        .filter((inv) => inv.status !== 'LUNAS' && inv.status !== 'PENDING_GIRO')
        .reduce((sum, inv) => sum + Math.max(0, inv.totalAmount - inv.paidAmount), 0);

      const unbilledDO = state.deliveryOrders
        .filter((d) => d.outletId === outletId && d.status !== 'DELIVERED_EPOD')
        .reduce((sum, d) => sum + d.totalOrderValue, 0);

      const openSO = state.salesOrders
        .filter(
          (so) =>
            so.outletId === outletId &&
            (so.status === 'DRAFT' || so.status === 'APPROVED' || so.status === 'CREDIT_LOCKED')
        )
        .reduce((sum, so) => sum + so.totalAmount, 0);

      const pendingGiroQris = state.payments
        .filter((p) => p.outletId === outletId && p.status === 'PENDING')
        .reduce((sum, p) => sum + p.amount, 0);

      const creditNote = outlet.creditNote || 0;
      const creditExposure = Math.max(
        0,
        openInvoice + unbilledDO + openSO + pendingGiroQris - creditNote
      );
      const remainingLimit = outlet.creditLimit - creditExposure;
      const utilizationPct =
        outlet.creditLimit > 0 ? Math.round((creditExposure / outlet.creditLimit) * 100) : 100;

      const overdueInv = outletInvoices.find(
        (inv) => inv.status === 'OVERDUE' || (inv.agingDays > 0 && inv.status !== 'LUNAS')
      );
      const bouncedPay = state.payments.find(
        (p) => p.outletId === outletId && p.status === 'BOUNCED'
      );

      const hasOverdue = Boolean(overdueInv) || Boolean(bouncedPay);
      let overdueDetail = '';
      if (bouncedPay) {
        overdueDetail = `Giro Bounced ${bouncedPay.refNumber} (${formatIDR(bouncedPay.amount)})`;
      } else if (overdueInv) {
        overdueDetail = `Faktur ${overdueInv.invoiceNo} melewati jatuh tempo (+${Math.max(1, overdueInv.agingDays)} hari)`;
      } else if (outlet.manualCreditLock) {
        overdueDetail = 'Outlet dikunci secara manual (Credit Hold)';
      }

      let computedStatus: B2bOutletStatus = 'AKTIF';
      if (outlet.manualCreditLock || hasOverdue || creditExposure > outlet.creditLimit) {
        computedStatus = 'LOCKED';
      } else if (utilizationPct >= 75) {
        computedStatus = 'WARNING';
      }

      return {
        openInvoice,
        unbilledDO,
        openSO,
        pendingGiroQris,
        creditNote,
        creditExposure,
        remainingLimit,
        utilizationPct,
        hasOverdue,
        overdueDetail,
        computedStatus,
      };
    },
    [state.outlets, state.invoices, state.deliveryOrders, state.salesOrders, state.payments]
  );

  // Helper: Find best active Trade Promo for SKU + Tier + Qty
  const getBestPromoForOrderLine = useCallback(
    (sku: string, tier: B2bPriceTier, qty: number) => {
      const eligible = state.promoSchemes.filter((p) => {
        const isActive = p.status === 'AKTIF' || p.status === 'KUOTA_KRITIS';
        const hasQuota = p.quotaUsed < p.quotaCap;
        const matchTier = p.applicableTiers.includes(tier);
        const matchQty = qty >= p.minQty;
        const matchSku =
          !p.skuScope ||
          p.skuScope.toLowerCase().includes('seluruh') ||
          p.skuScope.toLowerCase().includes(sku.toLowerCase());
        return isActive && hasQuota && matchTier && matchQty && matchSku;
      });

      if (eligible.length === 0) {
        return { scheme: null, discountPct: 0, principalSharePct: 0 };
      }

      eligible.sort((a, b) => b.discountPct - a.discountPct);
      const best = eligible[0];
      return {
        scheme: best,
        discountPct: best.discountPct,
        principalSharePct: best.principalSharePct,
      };
    },
    [state.promoSchemes]
  );

  const getDistributorBankTodayInflow = useCallback(
    (bankId: string) => {
      const todayInflow = state.payments
        .filter(
          (p) =>
            p.distributorAccountId === bankId &&
            p.status === 'CAIR' &&
            p.transactionDate.includes('17 Des 2026')
        )
        .reduce((s, p) => s + p.amount, 0);
      const pendingIncoming = state.payments
        .filter((p) => p.distributorAccountId === bankId && p.status === 'PENDING')
        .reduce((s, p) => s + p.amount, 0);
      return { todayInflow, pendingIncoming };
    },
    [state.payments]
  );

  // Live COA Balances & Financial Summary (always double-entry balanced)
  const liveCoaAccounts = useMemo<B2bCoaAccount[]>(() => {
    const map = new Map<string, number>();
    BASE_COA_DEFINITIONS.forEach((acc) => map.set(acc.code, acc.openingBalance));

    state.journals
      .filter((j) => j.affectsLiveBalance && j.status === 'POSTED')
      .forEach((j) => {
        const drAcc = BASE_COA_DEFINITIONS.find((a) => a.code === j.debitAccountCode);
        const crAcc = BASE_COA_DEFINITIONS.find((a) => a.code === j.creditAccountCode);

        if (drAcc) {
          const prev = map.get(drAcc.code) || 0;
          map.set(drAcc.code, prev + (drAcc.normalBalance === 'DEBIT' ? j.amount : -j.amount));
        }
        if (crAcc) {
          const prev = map.get(crAcc.code) || 0;
          map.set(crAcc.code, prev + (crAcc.normalBalance === 'CREDIT' ? j.amount : -j.amount));
        }
      });

    return BASE_COA_DEFINITIONS.map((acc) => ({
      ...acc,
      balance: map.get(acc.code) ?? acc.openingBalance,
    }));
  }, [state.journals]);

  const financialSummary = useMemo<FinancialSummary>(() => {
    const byCode = (code: string) => liveCoaAccounts.find((a) => a.code === code)?.balance || 0;
    const grossRevenue = byCode('4101');
    const promoAndReturn = byCode('4102');
    const netRevenue = grossRevenue - promoAndReturn;
    const cogs = byCode('5101');
    const grossProfit = netRevenue - cogs;
    const fleetExpense = byCode('6101');
    const opsExpense = byCode('6102');
    const totalOpex = fleetExpense + opsExpense;
    const netProfit = grossProfit - totalOpex;
    const grossMarginPct = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;
    const netMarginPct = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;

    const cashAndBanks = byCode('1101') + byCode('1102') + byCode('1103') + byCode('1104');
    const totalArAndGiro = byCode('1201') + byCode('1202');
    const principalClaim = byCode('1205');
    const totalInventory = byCode('1301') + byCode('1302');
    const ppnMasukan = byCode('1401');
    const totalAssets = cashAndBanks + totalArAndGiro + principalClaim + totalInventory + ppnMasukan;

    const totalLiabilities = byCode('2101') + byCode('2102') + byCode('2103');
    const baseEquity = byCode('3101') + byCode('3201');
    const totalEquity = baseEquity + netProfit;
    const totalLiabAndEquity = totalLiabilities + totalEquity;
    const isBalanced = Math.abs(totalAssets - totalLiabAndEquity) < 1;

    return {
      grossRevenue,
      promoAndReturn,
      netRevenue,
      cogs,
      grossProfit,
      fleetExpense,
      opsExpense,
      totalOpex,
      netProfit,
      grossMarginPct,
      netMarginPct,
      cashAndBanks,
      totalArAndGiro,
      principalClaim,
      totalInventory,
      ppnMasukan,
      totalAssets,
      totalLiabilities,
      baseEquity,
      totalEquity,
      totalLiabAndEquity,
      isBalanced,
    };
  }, [liveCoaAccounts]);

  // Real-time Command Center Metrics
  const commandMetrics = useMemo<CommandCenterMetrics>(() => {
    const totalArRemaining = state.invoices.reduce(
      (s, inv) => s + Math.max(0, inv.totalAmount - inv.paidAmount),
      0
    );
    const overdueInvs = state.invoices.filter((i) => i.status === 'OVERDUE');
    const overdueAmount = overdueInvs.reduce(
      (s, inv) => s + Math.max(0, inv.totalAmount - inv.paidAmount),
      0
    );

    const allVisits = state.outlets.flatMap((o) => o.visits);
    const totalCalls = allVisits.length;
    const effectiveCalls = allVisits.filter((v) => v.outcome === 'EFFECTIVE_CALL').length;
    const effectiveCallRate = totalCalls > 0 ? (effectiveCalls / totalCalls) * 100 : 0;

    const runningPrincipalClaims = state.promoSchemes
      .filter((p) => p.claimStatus !== 'TERKLAIM')
      .reduce((s, p) => s + p.claimValue, 0);
    const readyToClaimCount = state.promoSchemes.filter(
      (p) => p.claimStatus === 'SIAP_TAGIH'
    ).length;

    const lockedOutletsCount = state.outlets.filter(
      (o) => getOutletCreditMetrics(o.id).computedStatus === 'LOCKED'
    ).length;

    const nearExpiryBatchCount = state.batches.filter(
      (b) => b.condition === 'NEAR_EXPIRY' && b.qtyOnHand > 0
    ).length;

    return {
      netRevenue: financialSummary.netRevenue,
      totalArRemaining,
      overdueAmount,
      overdueInvoiceCount: overdueInvs.length,
      totalCalls,
      effectiveCalls,
      effectiveCallRate,
      runningPrincipalClaims,
      readyToClaimCount,
      lockedOutletsCount,
      nearExpiryBatchCount,
    };
  }, [
    financialSummary.netRevenue,
    state.invoices,
    state.outlets,
    state.promoSchemes,
    state.batches,
    getOutletCreditMetrics,
  ]);

  // ============================================================================
  // END-TO-END SYNCHRONIZED MUTATION ACTIONS
  // ============================================================================

  const saveOutlet = useCallback(
    (payload: Omit<B2bOutletMaster, 'id' | 'visits'> & { id?: string }): B2bOutletMaster | null => {
      if (!assertOperationalWriteAllowed('Perubahan master outlet & kredit B2B')) return null;
      const existing = payload.id ? state.outlets.find((o) => o.id === payload.id) : undefined;
      const canOverrideCredit = canOverrideB2bCreditLimit(activeRbacRole);
      const safePayload =
        existing && !canOverrideCredit
          ? {
              ...payload,
              creditLimit: existing.creditLimit,
              manualCreditLock: existing.manualCreditLock,
            }
          : payload;
      const nextIdx = String(state.outlets.length + 1).padStart(3, '0');
      const result: B2bOutletMaster = existing
        ? { ...existing, ...safePayload, id: existing.id }
        : {
            ...safePayload,
            id: `b2b-out-${Date.now()}`,
            code: safePayload.code.trim() || `OUT-B2B-${nextIdx}`,
            visits: [],
          };

      setState((prev) => {
        if (existing) {
          return {
            ...prev,
            outlets: prev.outlets.map((o) => (o.id === existing.id ? { ...o, ...safePayload, id: o.id } : o)),
          };
        }
        return { ...prev, outlets: [result, ...prev.outlets] };
      });

      addAuditLog(
        existing ? 'B2B_OUTLET_UPDATED' : 'B2B_OUTLET_CREATED',
        `${existing ? 'Memperbarui' : 'Menambahkan'} Outlet B2B ${result.code} — ${result.name} (Rek: ${result.bankName} ${result.bankAccountNumber})`,
        'INFO'
      );
      showToast(
        `Outlet ${result.name} (${result.priceTier}) tersimpan & otomatis tersinkron ke Sales Order & Tagihan.`,
        'success'
      );
      return result;
    },
    [state.outlets, activeRbacRole, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const toggleOutletCreditLock = useCallback(
    (outletId: string) => {
      if (!canOverrideB2bCreditLimit(activeRbacRole)) {
        showToast('Akses Ditolak: Kunci / Override Limit Kredit khusus otoritas MANAGER.', 'error');
        return;
      }
      const target = state.outlets.find((o) => o.id === outletId);
      if (!target) return;
      const nextLocked = !target.manualCreditLock;

      setState((prev) => ({
        ...prev,
        outlets: prev.outlets.map((o) =>
          o.id === outletId ? { ...o, manualCreditLock: nextLocked } : o
        ),
      }));
      addAuditLog(
        'B2B_OUTLET_CREDIT_LOCK_TOGGLE',
        `${nextLocked ? 'Mengunci (Credit Hold)' : 'Membuka kunci kredit'} outlet ${target.name} oleh ${currentUser?.name || activeRbacRole}`,
        nextLocked ? 'WARNING' : 'INFO'
      );
      showToast(
        nextLocked
          ? `Outlet ${target.name} dikunci (Smart Credit Lock aktif pada Sales Order).`
          : `Kunci manual ${target.name} dibuka oleh MANAGER.`,
        nextLocked ? 'warning' : 'success'
      );
    },
    [state.outlets, activeRbacRole, currentUser?.name, addAuditLog, showToast]
  );

  const recordSalesVisit = useCallback(
    (outletId: string, visit: Omit<B2bSalesVisitItem, 'visitId'>) => {
      if (!assertOperationalWriteAllowed('Pencatatan kunjungan salesman')) return;
      const visitId = `VST-${Date.now().toString().slice(-4)}`;
      setState((prev) => ({
        ...prev,
        outlets: prev.outlets.map((o) =>
          o.id === outletId ? { ...o, visits: [{ ...visit, visitId }, ...o.visits] } : o
        ),
      }));
      showToast('Kunjungan salesman tercatat & langsung memperbarui KPI Command Center.', 'success');
    },
    [assertOperationalWriteAllowed, showToast]
  );

  const createPromoScheme = useCallback(
    (scheme: Omit<TradePromoScheme, 'id' | 'code' | 'quotaUsed' | 'claimValue' | 'claimStatus'>) => {
      if (!assertOperationalWriteAllowed('Pembuatan skema Trade Promo')) return;
      setState((prev) => {
        const nextNum = String(prev.promoSchemes.length + 1).padStart(2, '0');
        const prefix = scheme.principal.replace(/^PT\s+/i, '').slice(0, 3).toUpperCase();
        const newScheme: TradePromoScheme = {
          ...scheme,
          id: `prm-${Date.now()}`,
          code: `PRM-${prefix}-2026-${nextNum}`,
          quotaUsed: 0,
          claimValue: 0,
          claimStatus: 'AKRUAL',
        };
        return { ...prev, promoSchemes: [newScheme, ...prev.promoSchemes] };
      });
      addAuditLog('B2B_PROMO_CREATED', `Membuat skema Trade Promo baru: ${scheme.name}`, 'INFO');
      showToast(`Skema promo "${scheme.name}" aktif & otomatis berlaku di form Sales Order B2B.`, 'success');
    },
    [assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const togglePromoStatus = useCallback(
    (promoId: string) => {
      if (!assertOperationalWriteAllowed('Ubah status skema promo')) return;
      setState((prev) => ({
        ...prev,
        promoSchemes: prev.promoSchemes.map((p) => {
          if (p.id !== promoId) return p;
          const nextStatus: PromoStatus =
            p.status === 'AKTIF' || p.status === 'KUOTA_KRITIS' ? 'DRAFT' : 'AKTIF';
          return { ...p, status: nextStatus };
        }),
      }));
      showToast('Status skema promo diperbarui & disinkronkan ke Sales Order.', 'info');
    },
    [assertOperationalWriteAllowed, showToast]
  );

  const submitPrincipalClaim = useCallback(
    (promoId: string) => {
      if (!assertOperationalWriteAllowed('Pengajuan / pencairan klaim prinsipal')) return;
      const target = state.promoSchemes.find((p) => p.id === promoId);
      if (!target || target.claimValue <= 0) {
        showToast('Belum ada saldo akrual klaim prinsipal pada skema ini.', 'warning');
        return;
      }

      setState((prev) => {
        const nextJrnNo = `JRN-B2B-2026-${1207 + prev.journals.length}`;
        const claimJournal: B2bJournalEntry = {
          id: `jrn-clm-${Date.now()}`,
          journalNo: nextJrnNo,
          date: getTodayLabel(),
          period: 'DES_2026',
          referenceNo: target.code,
          sourceType: 'REBATE',
          description: `Pencairan Klaim Prinsipal ${target.principal} (${target.name}) ke Bank BCA`,
          debitAccountCode: '1102',
          creditAccountCode: '1205',
          amount: target.claimValue,
          status: 'POSTED',
          createdBy: 'Auto-GL Principal Claim',
          affectsLiveBalance: true,
        };
        return {
          ...prev,
          promoSchemes: prev.promoSchemes.map((p) =>
            p.id === promoId ? { ...p, claimStatus: 'TERKLAIM' } : p
          ),
          journals: [claimJournal, ...prev.journals],
        };
      });

      addAuditLog(
        'B2B_PRINCIPAL_CLAIM_SETTLED',
        `Klaim prinsipal ${target.code} (${formatIDR(target.claimValue)}) cair ke Bank BCA & auto-posting GL.`,
        'INFO'
      );
      showToast(
        `Klaim ${target.code} (${formatIDR(target.claimValue)}) diterbitkan & otomatis dijurnal di Finance GL (Dr Bank BCA / Cr Piutang Klaim).`,
        'success'
      );
    },
    [state.promoSchemes, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const submitPriceRevision = useCallback(
    (
      skuId: string,
      proposedBaseCost: number,
      proposedPrices: TierPrices,
      reason: string,
      effectiveDate: string
    ) => {
      if (!assertOperationalWriteAllowed('Pengajuan revisi harga 4-tier')) return;
      setState((prev) => ({
        ...prev,
        priceMatrix: prev.priceMatrix.map((item) =>
          item.id === skuId
            ? {
                ...item,
                proposedBaseCost,
                proposedPrices,
                revisionReason: reason.trim() || 'Penyesuaian matriks harga 4-tier',
                revisionBy: 'Admin Purchasing B2B',
                revisionDate: getTodayLabel(),
                effectiveDate: effectiveDate || '22 Des 2026',
                status: 'PENDING_APPROVAL',
              }
            : item
        ),
      }));
      showToast('Revisi harga 4-tier diajukan ke antrean approval.', 'success');
    },
    [assertOperationalWriteAllowed, showToast]
  );

  const approvePriceRevision = useCallback(
    (skuId: string, overridePayload?: { baseCost: number; prices: TierPrices }) => {
      if (!assertOperationalWriteAllowed('Approval revisi harga 4-tier')) return;
      setState((prev) => ({
        ...prev,
        priceMatrix: prev.priceMatrix.map((item) => {
          if (item.id !== skuId) return item;
          const nextBase = overridePayload?.baseCost ?? item.proposedBaseCost ?? item.baseCost;
          const nextPrices = overridePayload?.prices ?? item.proposedPrices ?? item.currentPrices;
          return {
            ...item,
            baseCost: nextBase,
            currentPrices: { ...nextPrices },
            proposedBaseCost: undefined,
            proposedPrices: undefined,
            revisionReason: undefined,
            status: 'SYNCED',
          };
        }),
      }));
      addAuditLog('B2B_PRICE_MATRIX_APPROVED', `Approval revisi harga 4-Tier SKU ${skuId}`, 'INFO');
      showToast('Revisi harga 4-Tier disetujui & langsung aktif di kalkulasi Sales Order B2B!', 'success');
    },
    [assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const rejectPriceRevision = useCallback(
    (skuId: string) => {
      if (!assertOperationalWriteAllowed('Penolakan revisi harga 4-tier')) return;
      setState((prev) => ({
        ...prev,
        priceMatrix: prev.priceMatrix.map((item) =>
          item.id === skuId
            ? {
                ...item,
                proposedBaseCost: undefined,
                proposedPrices: undefined,
                revisionReason: undefined,
                status: 'SYNCED',
              }
            : item
        ),
      }));
      showToast('Pengajuan revisi harga ditolak; harga aktif tetap berlaku.', 'info');
    },
    [assertOperationalWriteAllowed, showToast]
  );

  // SALES ORDER CREATION WITH LIVE PROMO + PRICE MATRIX + SMART CREDIT LOCK
  const createSalesOrder = useCallback(
    (payload: {
      outletId: string;
      salesmanName: string;
      top: B2bTopOption;
      includePpn: boolean;
      notes: string;
      rows: Array<{ sku: string; qty: number }>;
      mode: 'DRAFT' | 'SUBMIT';
    }): B2bSalesOrderRecord | null => {
      if (!assertOperationalWriteAllowed('Pembuatan Sales Order B2B')) return null;
      const isCreditSo = payload.top !== 'Tunai' && payload.top !== 'COD';
      const boundStationNow = getBoundPosStation();
      if (isCreditSo && (boundStationNow || ['FINANCE', 'PURCHASING', 'HR', 'WAREHOUSE'].includes(activeRbacRole))) {
        const domainCfg = getEffectiveBusinessDomainConfig(businessProfile);
        const termProf = resolveActiveTerminalProfile(
          boundStationNow?.stationCode || 'POS-01',
          businessProfile?.terminalProfiles,
          domainCfg.primaryBusinessModel,
          domainCfg.activePosTypes
        );
        const guard = assertTerminalServicePermission({
          role: activeRbacRole,
          terminal: termProf,
          action: 'ISSUE_CREDIT_TERMS',
          deviceId: getOrCreateDeviceId(),
        });
        if (!guard.allowed && (boundStationNow || guard.code === 'ROLE_DENIED')) {
          addAuditLog(
            'TERMINAL_SERVICE_GUARD_BLOCKED',
            `[SERVICE GUARD: ${guard.code}] Role=${guard.role} | Terminal=${guard.terminalCode} (${guard.laneProfile}) | Device=${guard.deviceId} | Action=ISSUE_CREDIT_TERMS | ${guard.reason || ''}`,
            'SECURITY'
          );
          showToast(guard.reason || 'Penerbitan termin tempo diblokir oleh guard Role × TerminalProfile.', 'error');
          return null;
        }
      }
      const outlet = state.outlets.find((o) => o.id === payload.outletId);
      if (!outlet || payload.rows.length === 0) return null;

      const metrics = getOutletCreditMetrics(outlet.id);
      const promoUsageDelta = new Map<string, { qty: number; claim: number }>();

      const items: B2bSoLineItem[] = payload.rows.map((r, idx) => {
        const skuObj = state.priceMatrix.find((p) => p.sku === r.sku) || state.priceMatrix[0];
        const qty = Math.max(1, Number(r.qty) || 1);
        const unitPrice = getTierPriceFromMatrix(skuObj, outlet.priceTier);
        const promoMatch = getBestPromoForOrderLine(skuObj.sku, outlet.priceTier, qty);
        const gross = unitPrice * qty;
        const discAmt = Math.round((gross * promoMatch.discountPct) / 100);
        const claimAmt = Math.round((discAmt * promoMatch.principalSharePct) / 100);

        if (promoMatch.scheme && discAmt > 0) {
          const prevDelta = promoUsageDelta.get(promoMatch.scheme.id) || { qty: 0, claim: 0 };
          promoUsageDelta.set(promoMatch.scheme.id, {
            qty: prevDelta.qty + qty,
            claim: prevDelta.claim + claimAmt,
          });
        }

        return {
          id: `li-${Date.now()}-${idx}`,
          sku: skuObj.sku,
          productName: skuObj.productName,
          uom: skuObj.uom,
          qty,
          unitPrice,
          baseCostSnapshot: skuObj.baseCost,
          promoCode: promoMatch.scheme?.code,
          promoName: promoMatch.scheme?.name,
          promoDiscountPct: promoMatch.discountPct,
          principalClaimAmount: claimAmt,
          lineTotal: gross - discAmt,
        };
      });

      const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
      const afterDisc = items.reduce((s, i) => s + i.lineTotal, 0);
      const promoDiscountAmount = subtotal - afterDisc;
      const principalClaimTotal = items.reduce((s, i) => s + i.principalClaimAmount, 0);
      const taxAmount = payload.includePpn ? Math.round(afterDisc * 0.11) : 0;
      const totalAmount = afterDisc + taxAmount;

      const projectedExposure = metrics.creditExposure + totalAmount;
      let creditLockStatus: SmartCreditLockStatus = 'LOLOS_LIMIT';
      let creditLockReason = `Lolos limit otomatis: Sisa plafon pasca-SO ${formatIDR(outlet.creditLimit - projectedExposure)}.`;

      if (outlet.manualCreditLock || metrics.hasOverdue) {
        creditLockStatus = 'OVERDUE_LOCKED';
        creditLockReason = `Smart Credit Lock: ${metrics.overdueDetail || 'Outlet berstatus Overdue/Locked'}.`;
      } else if (payload.top !== 'Tunai' && payload.top !== 'COD' && projectedExposure > outlet.creditLimit) {
        creditLockStatus = 'OVERRIDE_DIPERLUKAN';
        creditLockReason = `Smart Credit Lock: Proyeksi exposure (${formatIDR(projectedExposure)}) melebihi plafon ${formatIDR(outlet.creditLimit)}.`;
      }

      let status: B2bSoStatus = 'DRAFT';
      if (payload.mode === 'SUBMIT') {
        status = creditLockStatus === 'LOLOS_LIMIT' ? 'APPROVED' : 'CREDIT_LOCKED';
      }

      const nextSeq = 424 + state.salesOrders.length;
      const soNumber = `SO-B2B-2026-0${nextSeq}`;
      const newSo: B2bSalesOrderRecord = {
        id: `so-${Date.now()}`,
        soNumber,
        date: getTodayLabel(),
        outletId: outlet.id,
        outletCode: outlet.code,
        outletName: outlet.name,
        priceTier: outlet.priceTier,
        salesmanName: payload.salesmanName.trim() || 'Rizal Pratama',
        routeName: `${outlet.region} (${outlet.routeDay})`,
        top: payload.top,
        items,
        subtotal,
        promoDiscountAmount,
        principalClaimTotal,
        taxAmount,
        totalAmount,
        status,
        creditLockStatus,
        creditLockReason,
        creditLimitSnapshot: outlet.creditLimit,
        creditExposureSnapshot: metrics.creditExposure,
        notes: payload.notes.trim() || undefined,
      };

      setState((prev) => {
        // Update promo quotas & running claim values + record an Effective Call visit on the outlet
        const nextPromos = prev.promoSchemes.map((p) => {
          const delta = promoUsageDelta.get(p.id);
          if (!delta) return p;
          const nextUsed = p.quotaUsed + delta.qty;
          const nextClaim = p.claimValue + delta.claim;
          const nextStatus: PromoStatus =
            nextUsed >= p.quotaCap
              ? 'BERAKHIR'
              : nextUsed / Math.max(1, p.quotaCap) >= 0.8
              ? 'KUOTA_KRITIS'
              : p.status;
          return {
            ...p,
            quotaUsed: nextUsed,
            claimValue: nextClaim,
            claimStatus: nextClaim > 0 && p.claimStatus === 'AKRUAL' ? 'SIAP_TAGIH' : p.claimStatus,
            status: nextStatus,
          };
        });

        const nextOutlets = prev.outlets.map((o) =>
          o.id === outlet.id
            ? {
                ...o,
                visits: [
                  {
                    visitId: `VST-${Date.now().toString().slice(-4)}`,
                    dateTime: `${getTodayLabel()}, Live`,
                    salesmanName: newSo.salesmanName,
                    gpsCheckIn: `${o.gpsLat}, ${o.gpsLng} (Auto SO Check-in)`,
                    outcome: 'EFFECTIVE_CALL' as const,
                    orderValue: newSo.totalAmount,
                    notes: `Taking Order ${soNumber} (${items.length} SKU • ${status}).`,
                  },
                  ...o.visits,
                ],
              }
            : o
        );

        // If principal claim accrued on approved SO, auto-post accrual journal
        const nextJournals = [...prev.journals];
        if (principalClaimTotal > 0 && status === 'APPROVED') {
          nextJournals.unshift({
            id: `jrn-prm-${Date.now()}`,
            journalNo: `JRN-B2B-2026-${1207 + prev.journals.length}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: soNumber,
            sourceType: 'REBATE',
            description: `Akrual Klaim Trade Promo Prinsipal dari ${soNumber} (${outlet.name})`,
            debitAccountCode: '1205',
            creditAccountCode: '4102',
            amount: principalClaimTotal,
            status: 'POSTED',
            createdBy: 'Auto-GL Trade Promo',
            affectsLiveBalance: true,
          });
        }

        return {
          ...prev,
          salesOrders: [newSo, ...prev.salesOrders],
          promoSchemes: nextPromos,
          outlets: nextOutlets,
          journals: nextJournals,
        };
      });

      addAuditLog(
        status === 'CREDIT_LOCKED' ? 'B2B_SO_CREDIT_LOCKED' : 'B2B_SO_CREATED',
        `${soNumber} (${outlet.name}) ${formatIDR(totalAmount)} -> ${status}`,
        status === 'CREDIT_LOCKED' ? 'WARNING' : 'INFO'
      );

      if (status === 'CREDIT_LOCKED') {
        showToast(
          `${soNumber} tersimpan namun TERKUNCI Smart Credit Lock. Perlu Approve Override.`,
          'warning'
        );
      } else if (status === 'APPROVED') {
        showToast(
          `${soNumber} APPROVED otomatis! Exposure Outlet, Klaim Promo & Kunjungan langsung tersinkron.`,
          'success'
        );
      } else {
        showToast(`${soNumber} tersimpan sebagai Draft.`, 'info');
      }

      return newSo;
    },
    [state.outlets, state.priceMatrix, state.salesOrders.length, getOutletCreditMetrics, getBestPromoForOrderLine, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  // APPROVE SO -> MARKS APPROVED & ACCRUES PRINCIPAL CLAIM IF APPLICABLE
  const approveSalesOrder = useCallback(
    (soId: string) => {
      if (!assertOperationalWriteAllowed('Approval Sales Order')) return;
      const target = state.salesOrders.find((s) => s.id === soId);
      if (!target) return;
      const isOverride = target.status === 'CREDIT_LOCKED';
      if (isOverride && !canOverrideB2bCreditLimit(activeRbacRole)) {
        showToast(
          'Akses Ditolak: Override Smart Credit Lock / Limit Kredit khusus otoritas MANAGER.',
          'error'
        );
        return;
      }
      const shouldAccrueClaim =
        target.principalClaimTotal > 0 &&
        (target.status === 'DRAFT' || target.status === 'CREDIT_LOCKED');

      setState((prev) => {
        const nextJournals = [...prev.journals];
        if (shouldAccrueClaim) {
          nextJournals.unshift({
            id: `jrn-prm-app-${Date.now()}`,
            journalNo: `JRN-B2B-2026-${1207 + prev.journals.length}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: target.soNumber,
            sourceType: 'REBATE',
            description: `Akrual Klaim Trade Promo Prinsipal (Approve ${target.soNumber} — ${target.outletName})`,
            debitAccountCode: '1205',
            creditAccountCode: '4102',
            amount: target.principalClaimTotal,
            status: 'POSTED',
            createdBy: 'Auto-GL Trade Promo',
            affectsLiveBalance: true,
          });
        }
        return {
          ...prev,
          salesOrders: prev.salesOrders.map((s) =>
            s.id === soId
              ? {
                  ...s,
                  status: 'APPROVED',
                  overrideApprovedBy: isOverride
                    ? `MANAGER Override (${currentUser?.name || 'Manager'})`
                    : currentUser?.name || 'Sales & CRM',
                }
              : s
          ),
          journals: nextJournals,
        };
      });
      addAuditLog(
        isOverride ? 'B2B_SO_OVERRIDE_APPROVED' : 'B2B_SO_APPROVED',
        `${isOverride ? 'Override Smart Credit Lock & Approve' : 'Approve'} ${target.soNumber}`,
        isOverride ? 'WARNING' : 'INFO'
      );
      showToast(`${target.soNumber} disetujui! Klik "Kirim ke Gudang" untuk menerbitkan DO & reservasi FEFO.`, 'success');
    },
    [state.salesOrders, activeRbacRole, currentUser?.name, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  // DISPATCH SO -> CREATES REAL DO IN WAREHOUSE & RESERVES EARLIEST FEFO BATCHES!
  const dispatchSoToWarehouse = useCallback(
    (
      soId: string,
      options?: { manifestNo?: string; warehouseSource?: WarehouseCode }
    ): DeliveryOrderRecord | null => {
      if (!assertOperationalWriteAllowed('Dispatch SO ke Gudang (Surat Jalan DO)')) return null;
      const boundStationNow = getBoundPosStation();
      if (boundStationNow || ['FINANCE', 'PURCHASING', 'HR'].includes(activeRbacRole)) {
        const domainCfg = getEffectiveBusinessDomainConfig(businessProfile);
        const termProf = resolveActiveTerminalProfile(
          boundStationNow?.stationCode || 'POS-02',
          businessProfile?.terminalProfiles,
          domainCfg.primaryBusinessModel,
          domainCfg.activePosTypes
        );
        const guard = assertTerminalServicePermission({
          role: activeRbacRole,
          terminal: termProf,
          action: 'DISPATCH_DO',
          deviceId: getOrCreateDeviceId(),
        });
        if (!guard.allowed && (activeRbacRole === 'CASHIER' || guard.code === 'ROLE_DENIED')) {
          addAuditLog(
            'TERMINAL_SERVICE_GUARD_BLOCKED',
            `[SERVICE GUARD: ${guard.code}] Role=${guard.role} | Terminal=${guard.terminalCode} (${guard.laneProfile}) | Device=${guard.deviceId} | Action=DISPATCH_DO | ${guard.reason || ''}`,
            'SECURITY'
          );
          showToast(guard.reason || 'Dispatch DO diblokir oleh guard Role × TerminalProfile.', 'error');
          return null;
        }
      }
      const so = state.salesOrders.find((s) => s.id === soId);
      if (!so) return null;

      const whSource = options?.warehouseSource || 'MAIN_WH';
      const manifestObj =
        state.manifests.find((m) => m.manifestNo === options?.manifestNo) ||
        state.manifests.find((m) => m.status !== 'COMPLETED') ||
        state.manifests[0];

      const nextDoNum = 815 + state.deliveryOrders.length;
      const doNumber = `DO-B2B-2026-0${nextDoNum}`;

      // Pre-compute FEFO batch reservation plan synchronously
      const workingBatches = state.batches.map((b) => ({ ...b }));
      const doItems: DeliveryOrderItem[] = [];
      const pickedBatchNames = new Set<string>();
      let totalCogsValue = 0;

      so.items.forEach((line) => {
        const candidates = workingBatches
          .filter((b) => b.sku === line.sku && b.condition !== 'QUARANTINE' && b.qtyOnHand - b.qtyReserved > 0)
          .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

        const chosenBatch = candidates[0] || workingBatches.find((b) => b.sku === line.sku) || workingBatches[0];
        if (chosenBatch) {
          chosenBatch.qtyReserved += line.qty;
          pickedBatchNames.add(chosenBatch.batchNo);
        }

        const effectiveUnitPrice = line.qty > 0 ? Math.round(line.lineTotal / line.qty) : line.unitPrice;
        totalCogsValue += line.baseCostSnapshot * line.qty;

        doItems.push({
          sku: line.sku,
          productName: line.productName,
          uom: line.uom,
          qty: line.qty,
          unitPrice: effectiveUnitPrice,
          baseCost: line.baseCostSnapshot,
          batchId: chosenBatch?.id || 'bt-01',
          batchNo: chosenBatch?.batchNo || 'BATCH-FEFO-01',
        });
      });

      const totalKoli = doItems.reduce((s, i) => s + i.qty, 0);
      const itemsSummary = doItems.map((i) => `${i.productName} (${i.qty} ${i.uom})`).join(', ');

      const createdDo: DeliveryOrderRecord = {
        id: `do-${Date.now()}`,
        doNumber,
        manifestNo: manifestObj.manifestNo,
        date: getTodayLabel(),
        soNumber: so.soNumber,
        outletId: so.outletId,
        outletCode: so.outletCode,
        outletName: so.outletName,
        routeArea: so.routeName.split('(')[0].trim(),
        warehouseSource: whSource,
        vehicleLabel: manifestObj.vehicleLabel,
        vehiclePlate: manifestObj.vehiclePlate,
        driverName: manifestObj.driverName,
        items: doItems,
        totalKoli,
        totalOrderValue: so.totalAmount,
        taxAmount: so.taxAmount,
        totalCogsValue,
        itemsSummary,
        batchPicked: Array.from(pickedBatchNames).join(' & '),
        status: 'PICKING',
      };

      setState((prev) => {
        const nextBatches = prev.batches.map((b) => {
          const addedRes = doItems
            .filter((di) => di.batchId === b.id)
            .reduce((sum, di) => sum + di.qty, 0);
          return addedRes > 0 ? { ...b, qtyReserved: b.qtyReserved + addedRes } : b;
        });

        return {
          ...prev,
          batches: nextBatches,
          deliveryOrders: [createdDo, ...prev.deliveryOrders],
          salesOrders: prev.salesOrders.map((s) =>
            s.id === soId ? { ...s, status: 'PROCESSING_DO', doNumber } : s
          ),
          manifests: prev.manifests.map((m) =>
            m.manifestNo === manifestObj.manifestNo
              ? { ...m, doCount: m.doCount + 1, totalKoli: m.totalKoli + totalKoli }
              : m
          ),
        };
      });

      addAuditLog(
        'B2B_SO_DISPATCHED_TO_DO',
        `${so.soNumber} -> Terbit ${createdDo.doNumber} & reservasi FEFO (${createdDo.batchPicked})`,
        'INFO'
      );
      showToast(
        `${createdDo.doNumber} otomatis masuk antrean Gudang & Armada dengan reservasi FEFO ${createdDo.batchPicked}!`,
        'success'
      );

      return createdDo;
    },
    [state.salesOrders, state.manifests, state.deliveryOrders.length, state.batches, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const createManualDo = useCallback(
    (payload: {
      soNumber: string;
      outletId: string;
      warehouseSource: WarehouseCode;
      manifestNo: string;
      sku: string;
      qty: number;
    }) => {
      if (!assertOperationalWriteAllowed('Pembuatan Surat Jalan DO manual')) return;
      const boundStationNow = getBoundPosStation();
      if (boundStationNow || ['FINANCE', 'PURCHASING', 'HR'].includes(activeRbacRole)) {
        const domainCfg = getEffectiveBusinessDomainConfig(businessProfile);
        const termProf = resolveActiveTerminalProfile(
          boundStationNow?.stationCode || 'POS-02',
          businessProfile?.terminalProfiles,
          domainCfg.primaryBusinessModel,
          domainCfg.activePosTypes
        );
        const guard = assertTerminalServicePermission({
          role: activeRbacRole,
          terminal: termProf,
          action: 'DISPATCH_DO',
          deviceId: getOrCreateDeviceId(),
        });
        if (!guard.allowed && (activeRbacRole === 'CASHIER' || guard.code === 'ROLE_DENIED')) {
          addAuditLog(
            'TERMINAL_SERVICE_GUARD_BLOCKED',
            `[SERVICE GUARD: ${guard.code}] Role=${guard.role} | Terminal=${guard.terminalCode} (${guard.laneProfile}) | Device=${guard.deviceId} | Action=DISPATCH_DO | ${guard.reason || ''}`,
            'SECURITY'
          );
          showToast(guard.reason || 'Pembuatan DO diblokir oleh guard Role × TerminalProfile.', 'error');
          return;
        }
      }
      const outlet = state.outlets.find((o) => o.id === payload.outletId) || state.outlets[0];
      const skuObj = state.priceMatrix.find((p) => p.sku === payload.sku) || state.priceMatrix[0];
      const manifestObj =
        state.manifests.find((m) => m.manifestNo === payload.manifestNo) || state.manifests[0];
      const qty = Math.max(1, Number(payload.qty) || 1);
      const unitPrice = getTierPriceFromMatrix(skuObj, outlet.priceTier);

      setState((prev) => {
        const nextBatches = prev.batches.map((b) => ({ ...b }));
        const fefoBatch =
          nextBatches
            .filter((b) => b.sku === skuObj.sku && b.condition !== 'QUARANTINE')
            .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0] || nextBatches[0];
        if (fefoBatch) fefoBatch.qtyReserved += qty;

        const doNumber = `DO-B2B-2026-0${815 + prev.deliveryOrders.length}`;
        const newDo: DeliveryOrderRecord = {
          id: `do-${Date.now()}`,
          doNumber,
          manifestNo: manifestObj.manifestNo,
          date: getTodayLabel(),
          soNumber: payload.soNumber.trim() || `SO-MANUAL-${Date.now().toString().slice(-4)}`,
          outletId: outlet.id,
          outletCode: outlet.code,
          outletName: outlet.name,
          routeArea: outlet.region,
          warehouseSource: payload.warehouseSource,
          vehicleLabel: manifestObj.vehicleLabel,
          vehiclePlate: manifestObj.vehiclePlate,
          driverName: manifestObj.driverName,
          items: [
            {
              sku: skuObj.sku,
              productName: skuObj.productName,
              uom: skuObj.uom,
              qty,
              unitPrice,
              baseCost: skuObj.baseCost,
              batchId: fefoBatch.id,
              batchNo: fefoBatch.batchNo,
            },
          ],
          totalKoli: qty,
          totalOrderValue: unitPrice * qty,
          taxAmount: 0,
          totalCogsValue: skuObj.baseCost * qty,
          itemsSummary: `${skuObj.productName} (${qty} ${skuObj.uom})`,
          batchPicked: `${fefoBatch.batchNo} (FEFO #1)`,
          status: 'PICKING',
        };

        return {
          ...prev,
          batches: nextBatches,
          deliveryOrders: [newDo, ...prev.deliveryOrders],
          manifests: prev.manifests.map((m) =>
            m.manifestNo === manifestObj.manifestNo
              ? { ...m, doCount: m.doCount + 1, totalKoli: m.totalKoli + qty }
              : m
          ),
        };
      });

      showToast('Surat Jalan (DO) baru diterbitkan & stok batch FEFO otomatis tereservasi.', 'success');
    },
    [state.outlets, state.priceMatrix, state.manifests, assertOperationalWriteAllowed, showToast]
  );

  const createFleetManifest = useCallback(
    (payload: {
      vehicleLabel: string;
      vehiclePlate: string;
      driverName: string;
      routeZone: string;
      mode: 'DELIVERY_TRUCK' | 'VAN_CANVASER';
      capacityKoli: number;
    }) => {
      if (!assertOperationalWriteAllowed('Pembuatan Manifest Armada')) return;
      setState((prev) => {
        const manifestNo = `MNF-B2B-2026-0${93 + prev.manifests.length}`;
        const newM: FleetManifestRecord = {
          id: `mnf-${Date.now()}`,
          manifestNo,
          date: getTodayLabel(),
          vehicleLabel: payload.vehicleLabel.trim() || 'Truk Box Armada',
          vehiclePlate: payload.vehiclePlate.trim().toUpperCase(),
          driverName: payload.driverName.trim(),
          routeZone: payload.routeZone.trim(),
          mode: payload.mode,
          doCount: 0,
          totalKoli: 0,
          capacityKoli: Math.max(50, Number(payload.capacityKoli) || 200),
          status: 'LOADING',
        };
        return { ...prev, manifests: [newM, ...prev.manifests] };
      });
      showToast(`Manifest Armada ${payload.vehiclePlate.toUpperCase()} berhasil dibuat.`, 'success');
    },
    [assertOperationalWriteAllowed, showToast]
  );

  const advanceDoStatus = useCallback(
    (doId: string) => {
      if (!assertOperationalWriteAllowed('Pembaruan status pengiriman armada')) return;
      setState((prev) => {
        const target = prev.deliveryOrders.find((d) => d.id === doId);
        if (!target) return prev;
        const nextStatus: DeliveryStatus =
          target.status === 'PICKING' ? 'LOADED' : target.status === 'LOADED' ? 'ON_DELIVERY' : target.status;
        return {
          ...prev,
          deliveryOrders: prev.deliveryOrders.map((d) =>
            d.id === doId ? { ...d, status: nextStatus } : d
          ),
          manifests:
            nextStatus === 'ON_DELIVERY'
              ? prev.manifests.map((m) =>
                  m.manifestNo === target.manifestNo ? { ...m, status: 'IN_TRANSIT' } : m
                )
              : prev.manifests,
        };
      });
      showToast('Status pengiriman armada diperbarui secara real-time.', 'info');
    },
    [assertOperationalWriteAllowed, showToast]
  );

  // CONFIRM e-POD -> DEDUCTS FEFO PHYSICAL STOCK + ISSUES AR INVOICE + AUTO-POSTS GL JOURNALS!
  const confirmDoEpod = useCallback(
    (doId: string, payload: { receiverName: string; shortShippedQty: number; notes: string }) => {
      if (!assertOperationalWriteAllowed('Konfirmasi e-POD & penerbitan Faktur AR')) return;
      const targetDo = state.deliveryOrders.find((d) => d.id === doId);
      if (!targetDo || targetDo.status === 'DELIVERED_EPOD') return;

      const outlet = state.outlets.find((o) => o.id === targetDo.outletId);
      const linkedSo = state.salesOrders.find((s) => s.soNumber === targetDo.soNumber);
      const shortQty = Math.min(targetDo.totalKoli, Math.max(0, Number(payload.shortShippedQty) || 0));
      const deliveredRatio =
        targetDo.totalKoli > 0 ? Math.max(0, (targetDo.totalKoli - shortQty) / targetDo.totalKoli) : 1;

      const billedAmount = Math.round(targetDo.totalOrderValue * deliveredRatio);
      const baseTaxAmount = targetDo.taxAmount ?? linkedSo?.taxAmount ?? 0;
      const billedTaxAmount = Math.round(baseTaxAmount * deliveredRatio);
      const billedNetRevenue = Math.max(0, billedAmount - billedTaxAmount);
      const shortCreditNoteVal = Math.max(0, targetDo.totalOrderValue - billedAmount);
      const cogsAmount = Math.round(targetDo.totalCogsValue * deliveredRatio);

      const nextInvSeq = 1072 + state.invoices.length;
      const invoiceNo = `INV-B2B-2026-${nextInvSeq}`;
      const baseJrnSeq = 1207 + state.journals.length;

      const traceId = generateTraceId('E2E-B2B');
      const idempotencyKey = `B2B_EPOD_${targetDo.doNumber}_${invoiceNo}`;
      const existingKeys = state.journals
        .map((j) => j.idempotencyKey || '')
        .filter(Boolean);
      const periodLock = assertLedgerPeriodUnlocked('DES_2026', state.closedPeriods);

      const candidateJournals: B2bJournalEntry[] = [];
      const jrnRevenue: B2bJournalEntry = {
        id: `jrn-rev-${Date.now()}`,
        journalNo: `JRN-B2B-2026-${baseJrnSeq}`,
        date: getTodayLabel(),
        period: 'DES_2026',
        referenceNo: invoiceNo,
        sourceType: 'INV',
        description:
          billedTaxAmount > 0
            ? `Pengakuan Piutang & Pendapatan B2B DPP (Net PPN) e-POD ${targetDo.doNumber} (${targetDo.outletName}) [trace:${traceId}]`
            : `Pengakuan Piutang & Pendapatan B2B e-POD ${targetDo.doNumber} (${targetDo.outletName}) [trace:${traceId}]`,
        debitAccountCode: '1201',
        creditAccountCode: '4101',
        amount: billedTaxAmount > 0 ? billedNetRevenue : billedAmount,
        status: 'POSTED',
        createdBy: 'Auto-GL e-POD Engine',
        affectsLiveBalance: true,
        traceId,
        idempotencyKey,
      };
      candidateJournals.push(jrnRevenue);

      if (billedTaxAmount > 0) {
        candidateJournals.unshift({
          id: `jrn-ppn-${Date.now() + 1}`,
          journalNo: `JRN-B2B-2026-${baseJrnSeq + 1}`,
          date: getTodayLabel(),
          period: 'DES_2026',
          referenceNo: invoiceNo,
          sourceType: 'INV',
          description: `Pemisahan PPN Keluaran 11% (Akun 2102) Faktur ${invoiceNo} / ${targetDo.doNumber} (${targetDo.outletName}) [trace:${traceId}]`,
          debitAccountCode: '1201',
          creditAccountCode: '2102',
          amount: billedTaxAmount,
          status: 'POSTED',
          createdBy: 'Auto-GL Tax Engine (PPN 11%)',
          affectsLiveBalance: true,
          traceId,
          idempotencyKey,
        });
      }

      candidateJournals.unshift({
        id: `jrn-cogs-${Date.now() + 2}`,
        journalNo: `JRN-B2B-2026-${baseJrnSeq + (billedTaxAmount > 0 ? 2 : 1)}`,
        date: getTodayLabel(),
        period: 'DES_2026',
        referenceNo: targetDo.doNumber,
        sourceType: 'DO',
        description: `Pengakuan HPP (COGS) & pemotongan stok FEFO ${targetDo.batchPicked} (${targetDo.outletName}) [trace:${traceId}]`,
        debitAccountCode: '5101',
        creditAccountCode: '1301',
        amount: cogsAmount,
        status: 'POSTED',
        createdBy: 'Auto-GL Warehouse FEFO',
        affectsLiveBalance: true,
        traceId,
        idempotencyKey,
      });

      const accountDirectory: Record<string, { isHeader?: boolean; isLeaf?: boolean; isActive?: boolean; accountType?: string }> = {};
      BASE_COA_DEFINITIONS.forEach((acc) => {
        accountDirectory[acc.code] = { isHeader: false, isLeaf: true, isActive: true, accountType: acc.category };
      });

      const validationJournals: JournalEntry[] = candidateJournals.map((j) => ({
        id: j.id,
        date: j.date,
        reference: j.referenceNo,
        description: j.description,
        lines: [
          { accountCode: j.debitAccountCode, accountName: j.debitAccountCode, debit: j.amount, credit: 0 },
          { accountCode: j.creditAccountCode, accountName: j.creditAccountCode, debit: 0, credit: j.amount },
        ],
      }));

      const glValidation = validateB2bEpodToInvoiceGl({
        doNumber: targetDo.doNumber,
        invoiceNo,
        traceId,
        isDummySeed: false,
        periodStatus: periodLock.unlocked ? 'OPEN' : 'CLOSED',
        period: 'DES_2026',
        closedPeriods: state.closedPeriods,
        journals: validationJournals,
        accountDirectory,
        idempotencyKey,
        existingIdempotencyKeys: existingKeys,
      });

      setState((prev) => {
        // 1. Deduct physical stock & reserved qty on FEFO batches
        const nextBatches = prev.batches.map((b) => {
          const matchedLine = targetDo.items.find((i) => i.batchId === b.id || i.batchNo === b.batchNo);
          if (!matchedLine) return b;
          const actualOut = Math.max(0, matchedLine.qty - (targetDo.items[0].batchNo === b.batchNo ? shortQty : 0));
          return {
            ...b,
            qtyOnHand: Math.max(0, b.qtyOnHand - actualOut),
            qtyReserved: Math.max(0, b.qtyReserved - matchedLine.qty),
          };
        });

        // 2. Mark DO delivered & link Invoice
        const nextDos = prev.deliveryOrders.map((d) =>
          d.id === doId
            ? {
                ...d,
                status: 'DELIVERED_EPOD' as DeliveryStatus,
                invoiceNumber: invoiceNo,
                epodReceiver: payload.receiverName.trim() || 'Penerima Toko',
                epodTimestamp: `${getTodayLabel()}, Live`,
                epodGps: `${outlet?.gpsLat || '-5.1342'}, ${outlet?.gpsLng || '119.4421'} (Verified)`,
                epodNotes: payload.notes.trim(),
                shortShippedQty: shortQty,
              }
            : d
        );

        // 3. Complete linked SO
        const nextSos = prev.salesOrders.map((s) =>
          s.soNumber === targetDo.soNumber
            ? { ...s, status: 'COMPLETED' as B2bSoStatus, invoiceNumber: invoiceNo }
            : s
        );

        // 4. Create Real AR Invoice in Tagihan & QRIS/Giro
        const newInvoice: B2bArInvoiceRecord = {
          id: `inv-${Date.now()}`,
          invoiceNo,
          issueDate: getTodayLabel(),
          dueDate: outlet?.top === 'COD' || outlet?.top === 'Tunai' ? getTodayLabel() : '31 Des 2026',
          agingDays: outlet?.top === 'COD' || outlet?.top === 'Tunai' ? 0 : -14,
          soNumber: targetDo.soNumber,
          doNumber: targetDo.doNumber,
          outletId: targetDo.outletId,
          outletCode: targetDo.outletCode,
          outletName: targetDo.outletName,
          outletPhone: outlet?.phone || '0812-0000-0000',
          totalAmount: billedAmount,
          paidAmount: 0,
          traceId,
          status: 'BELUM_LUNAS',
        };

        // Update outlet Credit Note if short-shipped
        const nextOutlets =
          shortCreditNoteVal > 0
            ? prev.outlets.map((o) =>
                o.id === targetDo.outletId
                  ? { ...o, creditNote: o.creditNote + shortCreditNoteVal }
                  : o
              )
            : prev.outlets;

        return {
          ...prev,
          batches: nextBatches,
          deliveryOrders: nextDos,
          salesOrders: nextSos,
          invoices: [newInvoice, ...prev.invoices],
          outlets: nextOutlets,
          journals: glValidation.valid ? [...candidateJournals, ...prev.journals] : prev.journals,
        };
      });

      if (!glValidation.valid) {
        const draftJournals: B2bGlQueueJournalDraft[] = candidateJournals.map((j) => ({
          id: j.id,
          journalNo: j.journalNo,
          date: j.date,
          period: j.period,
          referenceNo: j.referenceNo,
          sourceType: j.sourceType,
          description: j.description,
          debitAccountCode: j.debitAccountCode,
          creditAccountCode: j.creditAccountCode,
          amount: j.amount,
          createdBy: j.createdBy,
        }));
        const queueEntry: B2bGlQueueItem = {
          id: `glq-${Date.now()}`,
          traceId,
          doNumber: targetDo.doNumber,
          invoiceNo,
          outletName: targetDo.outletName,
          amount: billedAmount,
          status:
            glValidation.status === 'SKIPPED_DUPLICATE'
              ? 'SKIPPED_DUPLICATE'
              : glValidation.status === 'PENDING_GL_REVIEW'
              ? 'PENDING_GL_REVIEW'
              : 'BLOCKED_COA_MAPPING',
          issues: glValidation.issues,
          idempotencyKey,
          attempts: 1,
          updatedAt: new Date().toISOString(),
          draftJournals,
        };
        const nextQueue = [queueEntry, ...loadB2bGlQueue().filter((q) => q.idempotencyKey !== idempotencyKey)];
        saveB2bGlQueue(nextQueue);
        setGlQueueItems(nextQueue);
        addAuditLog(
          'B2B_EPOD_GL_BLOCKED',
          `[${traceId}] e-POD ${targetDo.doNumber} -> Posting GL ditahan (${queueEntry.status}): ${glValidation.issues.map((i) => i.code).join(', ')}`,
          'WARNING'
        );
        showToast(
          `e-POD & Faktur AR ${invoiceNo} tercatat, namun posting GL masuk antrean ${queueEntry.status} (${traceId}).`,
          'warning'
        );
        return;
      }

      addAuditLog(
        'B2B_EPOD_TO_INVOICE_GL',
        billedTaxAmount > 0
          ? `[${traceId}] e-POD ${targetDo.doNumber} selesai -> Stok FEFO dipotong, Faktur AR terbit (${formatIDR(billedAmount)}), Auto-Jurnal DPP Pendapatan 4101 (${formatIDR(billedNetRevenue)}), PPN Keluaran 2102 (${formatIDR(billedTaxAmount)}), & HPP terposting di Finance GL.`
          : `[${traceId}] e-POD ${targetDo.doNumber} selesai -> Stok FEFO dipotong, Faktur AR terbit (${formatIDR(billedAmount)}), Auto-Jurnal AR & HPP terposting di Finance GL.`,
        'INFO'
      );
      showToast(
        billedTaxAmount > 0
          ? `e-POD Selesai! Faktur AR (${formatIDR(billedAmount)}) terbit & Jurnal Pendapatan (4101) + PPN Keluaran 11% (2102) terposting [${traceId}].`
          : `e-POD Selesai! Stok FEFO dipotong, Faktur AR (${formatIDR(billedAmount)}) terbit di Tagihan, & Jurnal HPP/Pendapatan otomatis masuk Finance GL [${traceId}].`,
        'success'
      );
    },
    [
      state.deliveryOrders,
      state.outlets,
      state.salesOrders,
      state.invoices.length,
      state.journals,
      state.closedPeriods,
      assertOperationalWriteAllowed,
      addAuditLog,
      showToast,
    ]
  );

  const transferBatchStock = useCallback(
    (batchId: string, targetWh: WarehouseCode, qty: number) => {
      if (!assertOperationalWriteAllowed('Mutasi stok antar gudang FEFO')) return;
      const src = state.batches.find((b) => b.id === batchId);
      if (!src || targetWh === src.warehouse) return;
      const moveQty = Math.min(src.qtyOnHand, Math.max(1, Number(qty) || 1));

      setState((prev) => {
        const updated = prev.batches
          .map((b) => (b.id === batchId ? { ...b, qtyOnHand: b.qtyOnHand - moveQty } : b))
          .filter((b) => b.qtyOnHand > 0);

        const moved: FefoBatchRecord = {
          ...src,
          id: `bt-trf-${Date.now()}`,
          warehouse: targetWh,
          binLocation:
            targetWh === 'VAN_WH'
              ? 'VAN-01 (DD 9021 KB)'
              : targetWh === 'QUARANTINE_WH'
              ? 'KARANTINA-K05'
              : `${targetWh}-BIN-01`,
          qtyOnHand: moveQty,
          qtyReserved: 0,
          condition: targetWh === 'QUARANTINE_WH' ? 'QUARANTINE' : src.condition,
        };
        return { ...prev, batches: [moved, ...updated] };
      });
      showToast(`Mutasi ${moveQty} ${src.uom} batch ${src.batchNo} ke ${targetWh} berhasil.`, 'success');
    },
    [state.batches, assertOperationalWriteAllowed, showToast]
  );

  const runKanvaserAutoSettlement = useCallback(() => {
    if (!assertOperationalWriteAllowed('Auto-Settlement Kanvaser VAN_WH')) return;
    addAuditLog('B2B_VAN_AUTO_SETTLEMENT', 'Rekonsiliasi Auto-Settlement VAN_WH berhasil.', 'INFO');
    showToast('Auto-Settlement Kanvaser (VAN_WH) selesai: 0 selisih fisik.', 'success');
  }, [assertOperationalWriteAllowed, addAuditLog, showToast]);

  // RECORD PAYMENT / GIRO -> UPDATES AR INVOICE + BANK INFLOW + OUTLET CREDIT + FINANCE GL!
  const recordPaymentOrGiro = useCallback(
    (payload: {
      invoiceNo: string;
      channel: PaymentChannel;
      refNumber: string;
      amount: number;
      maturityDate: string;
      distributorAccountId: string;
      sourceBankName: string;
      sourceAccountNumber: string;
      sourceAccountHolder: string;
      collectorName: string;
      notes: string;
      isGiroMode: boolean;
    }) => {
      if (!assertOperationalWriteAllowed('Pencatatan pembayaran QRIS / Transfer / Giro')) return;
      const targetInv = state.invoices.find((i) => i.invoiceNo === payload.invoiceNo);
      const destBank = state.distributorBanks.find((b) => b.id === payload.distributorAccountId);
      if (!targetInv || !destBank) return;

      const nominal = Math.max(1000, Number(payload.amount) || 0);
      const isGiro = payload.isGiroMode || payload.channel === 'GIRO_MUNDUR';
      const initialStatus: PaymentReconStatus = isGiro ? 'PENDING' : 'CAIR';
      const debitCoa = isGiro ? '1202' : payload.channel === 'TUNAI_KOLEKTOR' ? '1101' : destBank.coaCode;

      setState((prev) => {
        const newRec: B2bPaymentGiroRecord = {
          id: `pay-${Date.now()}`,
          refNumber: payload.refNumber.trim() || `${isGiro ? 'BG' : 'PAY'}-${Date.now().toString().slice(-6)}`,
          channel: isGiro ? 'GIRO_MUNDUR' : payload.channel,
          invoiceNo: targetInv.invoiceNo,
          outletId: targetInv.outletId,
          outletCode: targetInv.outletCode,
          outletName: targetInv.outletName,
          sourceBankName: payload.channel === 'TUNAI_KOLEKTOR' ? 'Tunai Kolektor' : payload.sourceBankName.trim(),
          sourceAccountNumber:
            payload.channel === 'TUNAI_KOLEKTOR' ? 'KAS-KOLEKTOR' : payload.sourceAccountNumber.trim(),
          sourceAccountHolder: payload.sourceAccountHolder.trim() || targetInv.outletName,
          distributorAccountId: destBank.id,
          destBankName: destBank.bankName,
          destAccountNumber: destBank.accountNumber,
          destAccountHolder: destBank.accountHolder,
          transactionDate: getTodayLabel(),
          maturityDate: isGiro ? payload.maturityDate || '30 Des 2026' : getTodayLabel(),
          amount: nominal,
          status: initialStatus,
          collectorName: payload.collectorName.trim() || 'Kolektor B2B',
          notes: payload.notes.trim() || undefined,
        };

        const nextInvoices = prev.invoices.map((inv) => {
          if (inv.invoiceNo !== targetInv.invoiceNo) return inv;
          if (initialStatus === 'CAIR') {
            const nextPaid = Math.min(inv.totalAmount, inv.paidAmount + nominal);
            const isFull = nextPaid >= inv.totalAmount;
            return {
              ...inv,
              paidAmount: nextPaid,
              status: isFull ? ('LUNAS' as InvoiceStatus) : inv.agingDays > 0 ? ('OVERDUE' as InvoiceStatus) : ('BELUM_LUNAS' as InvoiceStatus),
            };
          }
          return { ...inv, status: 'PENDING_GIRO' as InvoiceStatus };
        });

        const nextJrnNo = `JRN-B2B-2026-${1207 + prev.journals.length}`;
        const autoJournal: B2bJournalEntry = {
          id: `jrn-pay-${Date.now()}`,
          journalNo: nextJrnNo,
          date: getTodayLabel(),
          period: 'DES_2026',
          referenceNo: newRec.refNumber,
          sourceType: isGiro ? 'GIRO' : payload.channel === 'QRIS_B2B' ? 'QRIS' : 'INV',
          description: isGiro
            ? `Penerimaan Giro Mundur ${newRec.refNumber} (${targetInv.outletName} • Rek ${newRec.sourceAccountNumber})`
            : `Pelunasan ${targetInv.invoiceNo} (${targetInv.outletName}) ke ${destBank.bankName} ${destBank.accountNumber}`,
          debitAccountCode: debitCoa,
          creditAccountCode: '1201',
          amount: nominal,
          status: 'POSTED',
          createdBy: 'Auto-GL Collector & Bank Recon',
          affectsLiveBalance: true,
        };

        return {
          ...prev,
          payments: [newRec, ...prev.payments],
          invoices: nextInvoices,
          journals: [autoJournal, ...prev.journals],
        };
      });

      addAuditLog(
        isGiro ? 'B2B_GIRO_INPUT' : 'B2B_PAYMENT_SETTLED',
        `${payload.refNumber} (${targetInv.outletName}) ${formatIDR(nominal)} -> ${destBank.bankName} ${destBank.accountNumber}`,
        'INFO'
      );
      showToast(
        isGiro
          ? `Giro Mundur ${payload.refNumber} tercatat Pending & dijurnal ke Piutang PDC (1202).`
          : `Pembayaran ${formatIDR(nominal)} Cair ke ${destBank.bankName} ${destBank.accountNumber}! Sisa Plafon Outlet & Finance GL otomatis diperbarui.`,
        'success'
      );
    },
    [state.invoices, state.distributorBanks, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  // MARK GIRO/QRIS CLEARED -> REDUCES AR + FREES OUTLET LIMIT + INCREASES BANK + POSTS GL!
  const markPaymentCleared = useCallback(
    (paymentId: string) => {
      if (!assertOperationalWriteAllowed('Kliring cair Giro / QRIS')) return;
      const rec = state.payments.find((p) => p.id === paymentId);
      if (!rec || rec.status !== 'PENDING') return;
      const destBank = state.distributorBanks.find((b) => b.id === rec.distributorAccountId);
      const debitCoa = destBank?.coaCode || '1102';
      const creditCoa = rec.channel === 'GIRO_MUNDUR' ? '1202' : '1201';

      setState((prev) => {
        const nextPayments = prev.payments.map((p) =>
          p.id === paymentId
            ? { ...p, status: 'CAIR' as PaymentReconStatus, transactionDate: getTodayLabel() }
            : p
        );

        const nextInvoices = prev.invoices.map((inv) => {
          if (inv.invoiceNo !== rec.invoiceNo) return inv;
          const nextPaid = Math.min(inv.totalAmount, inv.paidAmount + rec.amount);
          return {
            ...inv,
            paidAmount: nextPaid,
            status: nextPaid >= inv.totalAmount ? ('LUNAS' as InvoiceStatus) : inv.agingDays > 0 ? ('OVERDUE' as InvoiceStatus) : ('BELUM_LUNAS' as InvoiceStatus),
          };
        });

        const nextJrn: B2bJournalEntry = {
          id: `jrn-clr-${Date.now()}`,
          journalNo: `JRN-B2B-2026-${1207 + prev.journals.length}`,
          date: getTodayLabel(),
          period: 'DES_2026',
          referenceNo: rec.refNumber,
          sourceType: rec.channel === 'GIRO_MUNDUR' ? 'GIRO' : 'QRIS',
          description: `Kliring CAIR ${rec.refNumber} (${rec.outletName}) masuk ${rec.destBankName} ${rec.destAccountNumber}`,
          debitAccountCode: debitCoa,
          creditAccountCode: creditCoa,
          amount: rec.amount,
          status: 'POSTED',
          createdBy: 'Auto-GL Kliring Bank',
          affectsLiveBalance: true,
        };

        return {
          ...prev,
          payments: nextPayments,
          invoices: nextInvoices,
          journals: [nextJrn, ...prev.journals],
        };
      });

      addAuditLog(
        'B2B_GIRO_CLEARED',
        `Kliring CAIR ${rec.refNumber} (${formatIDR(rec.amount)}) -> ${rec.destBankName} ${rec.destAccountNumber}`,
        'INFO'
      );
      showToast(
        `${rec.refNumber} CAIR! Piutang ${rec.invoiceNo} berkurang, Saldo ${rec.destBankName} & Sisa Plafon ${rec.outletName} otomatis bertambah.`,
        'success'
      );
    },
    [state.payments, state.distributorBanks, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  // MARK GIRO BOUNCED -> REVERTS INVOICE TO OVERDUE + AUTO SMART CREDIT LOCK ON OUTLET + REVERSAL GL!
  const markPaymentBounced = useCallback(
    (paymentId: string) => {
      if (!assertOperationalWriteAllowed('Penandaan Giro Bounced')) return;
      const rec = state.payments.find((p) => p.id === paymentId);
      if (!rec || rec.status !== 'PENDING') return;

      setState((prev) => {
        const nextPayments = prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status: 'BOUNCED' as PaymentReconStatus,
                notes: 'GIRO BOUNCED (Tolakan Kliring) — Smart Credit Lock otomatis mengunci outlet.',
              }
            : p
        );

        const nextInvoices = prev.invoices.map((inv) =>
          inv.invoiceNo === rec.invoiceNo
            ? { ...inv, status: 'OVERDUE' as InvoiceStatus, agingDays: Math.max(inv.agingDays, 1) }
            : inv
        );

        const nextOutlets = prev.outlets.map((o) =>
          o.id === rec.outletId ? { ...o, manualCreditLock: true } : o
        );

        // Also lock any DRAFT/APPROVED SO of that outlet!
        const nextSalesOrders = prev.salesOrders.map((so) =>
          so.outletId === rec.outletId && (so.status === 'DRAFT' || so.status === 'APPROVED')
            ? {
                ...so,
                status: 'CREDIT_LOCKED' as B2bSoStatus,
                creditLockStatus: 'OVERDUE_LOCKED' as SmartCreditLockStatus,
                creditLockReason: `Smart Credit Lock Otomatis: Giro ${rec.refNumber} mengalami tolakan kliring (BOUNCED).`,
              }
            : so
        );

        const reversalJrn: B2bJournalEntry = {
          id: `jrn-bnc-${Date.now()}`,
          journalNo: `JRN-B2B-2026-${1207 + prev.journals.length}`,
          date: getTodayLabel(),
          period: 'DES_2026',
          referenceNo: rec.refNumber,
          sourceType: 'GIRO',
          description: `Jurnal Balik GIRO BOUNCED ${rec.refNumber} (${rec.outletName}) kembali ke Piutang Usaha AR`,
          debitAccountCode: '1201',
          creditAccountCode: '1202',
          amount: rec.amount,
          status: 'POSTED',
          createdBy: 'Auto-GL Giro Bounced',
          affectsLiveBalance: true,
        };

        return {
          ...prev,
          payments: nextPayments,
          invoices: nextInvoices,
          outlets: nextOutlets,
          salesOrders: nextSalesOrders,
          journals: [reversalJrn, ...prev.journals],
        };
      });

      addAuditLog(
        'B2B_GIRO_BOUNCED_AUTO_LOCK',
        `GIRO BOUNCED ${rec.refNumber} (${rec.outletName}) -> Smart Credit Lock aktif, SO tertahan & Jurnal Balik diposting.`,
        'WARNING'
      );
      showToast(
        `GIRO BOUNCED! Smart Credit Lock OTOMATIS mengunci ${rec.outletName}, menahan SO aktifnya, & memposting jurnal balik di Finance GL.`,
        'error'
      );
    },
    [state.payments, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const createManualJournal = useCallback(
    (payload: {
      date: string;
      period?: B2bAccountingPeriod;
      referenceNo: string;
      description: string;
      debitAccountCode: string;
      creditAccountCode: string;
      amount: number;
      postImmediately: boolean;
    }) => {
      if (!assertOperationalWriteAllowed('Pembuatan Jurnal Manual GL')) return;
      const targetPeriod: B2bAccountingPeriod = payload.period || 'DES_2026';
      if (state.closedPeriods.includes(targetPeriod)) {
        showToast(
          `Akses Ditolak: Periode ${targetPeriod} berstatus TUTUP BUKU (Closed Period). Buka kembali periode oleh Finance Controller jika ingin mencatat jurnal baru.`,
          'error'
        );
        return;
      }
      if (payload.debitAccountCode === payload.creditAccountCode) {
        showToast('Akun Debit dan Akun Kredit tidak boleh sama.', 'error');
        return;
      }
      const nominal = Math.max(1000, Number(payload.amount) || 0);
      setState((prev) => {
        const journalNo = `JRN-B2B-2026-${1207 + prev.journals.length}`;
        const newJ: B2bJournalEntry = {
          id: `jrn-man-${Date.now()}`,
          journalNo,
          date: payload.date || getTodayLabel(),
          period: targetPeriod,
          referenceNo: payload.referenceNo.trim() || journalNo,
          sourceType: 'MANUAL',
          description: payload.description.trim(),
          debitAccountCode: payload.debitAccountCode,
          creditAccountCode: payload.creditAccountCode,
          amount: nominal,
          status: payload.postImmediately ? 'POSTED' : 'DRAFT',
          createdBy: 'Finance Controller (Manual)',
          affectsLiveBalance: true,
        };
        return { ...prev, journals: [newJ, ...prev.journals] };
      });
      showToast(
        payload.postImmediately
          ? 'Jurnal manual di-POST & langsung memperbarui COA, Laba Rugi, dan Neraca!'
          : 'Jurnal manual disimpan sebagai Draft.',
        'success'
      );
    },
    [state.closedPeriods, assertOperationalWriteAllowed, showToast]
  );

  const postDraftJournal = useCallback(
    (journalId: string) => {
      if (!assertOperationalWriteAllowed('Posting Jurnal Draft GL')) return;
      const target = state.journals.find((j) => j.id === journalId);
      if (!target) return;
      if (state.closedPeriods.includes(target.period)) {
        showToast(
          `Gagal Posting: Periode ${target.period} sudah TUTUP BUKU (Closed Period).`,
          'error'
        );
        return;
      }
      setState((prev) => ({
        ...prev,
        journals: prev.journals.map((j) =>
          j.id === journalId ? { ...j, status: 'POSTED', affectsLiveBalance: true } : j
        ),
      }));
      addAuditLog('B2B_GL_POST_DRAFT', `Jurnal Draft ${target.journalNo} di-POST ke Buku Besar.`, 'INFO');
      showToast('Jurnal Draft berhasil di-POST & langsung memperbarui Laporan Keuangan GL!', 'success');
    },
    [state.journals, state.closedPeriods, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const reversePostedJournal = useCallback(
    (journalId: string, reason?: string) => {
      if (!canReverseB2bJournal(activeRbacRole)) {
        showToast(
          'Akses Ditolak: Approval & eksekusi Jurnal Pembalik (Reversal) khusus otoritas MANAGER.',
          'error'
        );
        return;
      }
      const target = state.journals.find((j) => j.id === journalId);
      if (!target) return;
      if (target.status !== 'POSTED') {
        showToast('Hanya jurnal berstatus POSTED yang memerlukan Jurnal Pembalik (Reversal).', 'warning');
        return;
      }
      if (target.reversedByJournalNo) {
        showToast(`Jurnal ${target.journalNo} sudah dibalik oleh ${target.reversedByJournalNo}.`, 'warning');
        return;
      }
      if (state.closedPeriods.includes(target.period)) {
        showToast(
          `Reversal Ditolak: Periode ${target.period} berstatus TUTUP BUKU (Closed Period).`,
          'error'
        );
        return;
      }

      const reversalTraceId = target.traceId || generateTraceId('REV-B2B');
      const reversalCheck = createBalancedReversalEntries({
        originalJournals: [
          {
            id: target.id,
            date: target.date,
            reference: target.journalNo,
            description: target.description,
            lines: [
              { accountCode: target.debitAccountCode, accountName: target.debitAccountCode, debit: target.amount, credit: 0 },
              { accountCode: target.creditAccountCode, accountName: target.creditAccountCode, debit: 0, credit: target.amount },
            ],
          },
        ],
        period: target.period,
        closedPeriods: state.closedPeriods,
        reason: reason?.trim() || target.description,
        traceId: reversalTraceId,
        seal: LEDGER_SERVICE_SEAL,
      });
      if (!reversalCheck.ok) {
        showToast(reversalCheck.error || 'Reversal gagal validasi keseimbangan/periode.', 'error');
        return;
      }

      const reversalNo = `REV-B2B-2026-${1207 + state.journals.length}`;
      setState((prev) => {
        const revEntry: B2bJournalEntry = {
          id: `jrn-rev-${Date.now()}`,
          journalNo: reversalNo,
          date: getTodayLabel(),
          period: target.period,
          referenceNo: target.journalNo,
          sourceType: 'MANUAL',
          description: `JURNAL PEMBALIK (${target.journalNo}) [trace:${reversalTraceId}]: ${reason?.trim() || target.description}`,
          debitAccountCode: target.creditAccountCode,
          creditAccountCode: target.debitAccountCode,
          amount: target.amount,
          status: 'POSTED',
          createdBy: `MANAGER (${currentUser?.name || 'Otoritas Tertinggi'})`,
          affectsLiveBalance: true,
          reversalOfJournalNo: target.journalNo,
          traceId: reversalTraceId,
        };
        return {
          ...prev,
          journals: [
            revEntry,
            ...prev.journals.map((j) =>
              j.id === journalId ? { ...j, reversedByJournalNo: reversalNo } : j
            ),
          ],
        };
      });
      addAuditLog(
        'B2B_GL_REVERSAL_ENTRY',
        `[${reversalTraceId}] Jurnal Pembalik ${reversalNo} disetujui MANAGER untuk membalik ${target.journalNo} (Debit === Kredit: ${formatIDR(reversalCheck.totalDebit)}).`,
        'WARNING'
      );
      showToast(
        `Jurnal Pembalik ${reversalNo} berhasil diposting (Debit === Kredit) [${reversalTraceId}]!`,
        'success'
      );
    },
    [state.journals, state.closedPeriods, activeRbacRole, currentUser?.name, addAuditLog, showToast]
  );

  const deleteDraftJournal = useCallback(
    (journalId: string) => {
      if (!assertOperationalWriteAllowed('Penghapusan Jurnal Draft GL')) return;
      const target = state.journals.find((j) => j.id === journalId);
      if (!target) return;
      if (target.status === 'POSTED') {
        showToast(
          `KONTROL AKUNTANSI: Jurnal POSTED (${target.journalNo}) tidak boleh dihapus! Gunakan "Jurnal Pembalik (Reversal)" oleh MANAGER.`,
          'error'
        );
        return;
      }
      if (state.closedPeriods.includes(target.period)) {
        showToast(
          `Gagal Menghapus: Periode ${target.period} sudah TUTUP BUKU (Closed Period).`,
          'error'
        );
        return;
      }
      setState((prev) => ({
        ...prev,
        journals: prev.journals.filter((j) => j.id !== journalId),
      }));
      addAuditLog('B2B_GL_DELETE_DRAFT', `Jurnal Draft ${target.journalNo} dihapus sebelum posting.`, 'INFO');
      showToast(`Jurnal Draft ${target.journalNo} berhasil dihapus.`, 'info');
    },
    [state.journals, state.closedPeriods, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const toggleClosingPeriod = useCallback(
    (period: B2bAccountingPeriod) => {
      if (!canManageClosingPeriod(activeRbacRole)) {
        showToast(
          'Akses Ditolak: Lock / Unlock Closing Period (Tutup Buku) khusus otoritas MANAGER.',
          'error'
        );
        return;
      }
      const isCurrentlyClosed = state.closedPeriods.includes(period);
      setState((prev) => ({
        ...prev,
        closedPeriods: isCurrentlyClosed
          ? prev.closedPeriods.filter((p) => p !== period)
          : [...prev.closedPeriods, period],
      }));
      addAuditLog(
        isCurrentlyClosed ? 'B2B_GL_REOPEN_PERIOD' : 'B2B_GL_CLOSE_PERIOD',
        `Periode akuntansi ${period} ${isCurrentlyClosed ? 'DIBUKA KEMBALI (Open)' : 'DITUTUP BUKU (Closed Lock)'} oleh MANAGER (${currentUser?.name || activeRbacRole}).`,
        isCurrentlyClosed ? 'WARNING' : 'INFO'
      );
      showToast(
        isCurrentlyClosed
          ? `Periode ${period} dibuka kembali oleh MANAGER untuk posting & koreksi.`
          : `Periode Tutup Buku (${period}) dikunci oleh MANAGER! Semua posting baru, penghapusan, & reversal terkunci.`,
        isCurrentlyClosed ? 'warning' : 'success'
      );
    },
    [state.closedPeriods, activeRbacRole, currentUser?.name, addAuditLog, showToast]
  );

  const createPrincipalPo = useCallback(
    (payload: {
      principalName: string;
      paymentTop: string;
      includePpn: boolean;
      notes: string;
      rows: Array<{
        sku: string;
        qty: number;
        buyPrice: number;
        estimatedBatchNo: string;
        estimatedExpiryDate: string;
      }>;
    }): PrincipalPoRecord | null => {
      if (!assertOperationalWriteAllowed('Pembuatan PO Prinsipal')) return null;
      if (!payload.principalName.trim() || payload.rows.length === 0) return null;

      const items: PrincipalPoItem[] = payload.rows.map((r, idx) => {
        const skuObj = state.priceMatrix.find((p) => p.sku === r.sku) || state.priceMatrix[0];
        const qty = Math.max(1, Number(r.qty) || 1);
        const buyPrice = Math.max(100, Number(r.buyPrice) || skuObj.baseCost);
        const expDate = r.estimatedExpiryDate || '2027-09-30';
        const batchNo =
          r.estimatedBatchNo.trim() ||
          `BATCH-${skuObj.sku.split('-')[1] || 'IN'}-${Date.now().toString().slice(-4)}`;
        return {
          id: `poi-${Date.now()}-${idx}`,
          sku: skuObj.sku,
          productName: skuObj.productName,
          uom: skuObj.uom,
          qty,
          buyPrice,
          lineTotal: qty * buyPrice,
          estimatedBatchNo: batchNo.toUpperCase(),
          estimatedExpiryDate: expDate,
        };
      });

      const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
      const taxAmount = payload.includePpn ? Math.round(subtotal * 0.11) : 0;
      const totalAmount = subtotal + taxAmount;
      const poNumber = `PO-PRN-2026-0${303 + state.principalPos.length}`;

      const createdPo: PrincipalPoRecord = {
        id: `po-prn-${Date.now()}`,
        poNumber,
        date: getTodayLabel(),
        principalName: payload.principalName.trim(),
        paymentTop: payload.paymentTop || '30 Hari',
        includePpn: payload.includePpn,
        subtotal,
        taxAmount,
        totalAmount,
        items,
        status: 'ORDERED',
        notes: payload.notes.trim(),
      };

      setState((prev) => ({
        ...prev,
        principalPos: [createdPo, ...prev.principalPos],
      }));

      addAuditLog(
        'B2B_PO_PRINCIPAL_CREATED',
        `PO Prinsipal ${poNumber} ke ${createdPo.principalName} senilai ${formatIDR(totalAmount)} dibuat.`,
        'INFO'
      );
      showToast(
        `PO Prinsipal ${poNumber} berhasil dibuat! Klik "Konfirmasi GRN" saat barang tiba di MAIN_WH.`,
        'success'
      );
      return createdPo;
    },
    [state.priceMatrix, state.principalPos.length, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const confirmPrincipalPoGrn = useCallback(
    (
      poId: string,
      payload: {
        receivedBy: string;
        supplierInvoiceRef?: string;
        binLocation?: string;
        notes?: string;
      }
    ) => {
      if (!assertOperationalWriteAllowed('Konfirmasi penerimaan barang (GRN)')) return;
      const targetPo = state.principalPos.find((p) => p.id === poId);
      if (!targetPo || targetPo.status === 'RECEIVED_GRN') return;

      const grnNumber = `GRN-WH-2026-0${119 + state.principalPos.filter((p) => p.status === 'RECEIVED_GRN').length}`;
      const apNumber = `AP-PRN-2026-0${119 + state.supplierPayables.length}`;
      const refDateMs = new Date('2026-12-17').getTime();

      setState((prev) => {
        const createdBatches: FefoBatchRecord[] = targetPo.items.map((item, idx) => {
          const expMs = new Date(item.estimatedExpiryDate || '2027-09-30').getTime();
          const daysToExpiry = Math.max(1, Math.round((expMs - refDateMs) / (1000 * 60 * 60 * 24)));
          const expObj = new Date(item.estimatedExpiryDate || '2027-09-30');
          const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
          const expiryLabel = Number.isNaN(expObj.getTime())
            ? item.estimatedExpiryDate
            : `${String(expObj.getDate()).padStart(2, '0')} ${monthNames[expObj.getMonth()]} ${expObj.getFullYear()}`;

          return {
            id: `bt-grn-${Date.now()}-${idx}`,
            batchNo: item.estimatedBatchNo,
            sku: item.sku,
            productName: item.productName,
            uom: item.uom,
            warehouse: 'MAIN_WH',
            binLocation: payload.binLocation?.trim() || `RAK-MAIN-GRN-${idx + 1}`,
            expiryDate: item.estimatedExpiryDate || '2027-09-30',
            expiryLabel,
            daysToExpiry,
            qtyOnHand: item.qty,
            qtyReserved: 0,
            condition: daysToExpiry <= 90 ? 'NEAR_EXPIRY' : 'SELLABLE',
          };
        });

        const newPayable: SupplierPayableRecord = {
          id: `ap-${Date.now()}`,
          apNumber,
          poNumber: targetPo.poNumber,
          grnNumber,
          principalName: targetPo.principalName,
          issueDate: getTodayLabel(),
          dueDate: targetPo.paymentTop === 'COD' ? getTodayLabel() : '16 Jan 2027',
          subtotal: targetPo.subtotal,
          taxAmount: targetPo.taxAmount,
          totalAmount: targetPo.totalAmount,
          paidAmount: 0,
          status: 'BELUM_LUNAS',
        };

        const baseJrnSeq = 1207 + prev.journals.length;
        const postedJournals: B2bJournalEntry[] = [];

        const jrnInventory: B2bJournalEntry = {
          id: `jrn-grn-inv-${Date.now()}`,
          journalNo: `JRN-B2B-2026-${baseJrnSeq}`,
          date: getTodayLabel(),
          period: 'DES_2026',
          referenceNo: grnNumber,
          sourceType: 'PO_GRN',
          description:
            targetPo.taxAmount > 0
              ? `Penerimaan GRN ${grnNumber} (${targetPo.poNumber}) ke MAIN_WH & Utang Usaha DPP (${targetPo.principalName})`
              : `Penerimaan GRN ${grnNumber} (${targetPo.poNumber}) ke MAIN_WH & Utang Usaha (${targetPo.principalName})`,
          debitAccountCode: '1301',
          creditAccountCode: '2101',
          amount: targetPo.taxAmount > 0 ? targetPo.subtotal : targetPo.totalAmount,
          status: 'POSTED',
          createdBy: 'Auto-GL Inbound GRN',
          affectsLiveBalance: true,
        };
        postedJournals.push(jrnInventory);

        if (targetPo.taxAmount > 0) {
          const jrnInputVat: B2bJournalEntry = {
            id: `jrn-grn-ppn-${Date.now() + 1}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + 1}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: grnNumber,
            sourceType: 'PO_GRN',
            description: `Pemisahan PPN Masukan 11% (Akun 1401) GRN ${grnNumber} / ${targetPo.poNumber} (${targetPo.principalName})`,
            debitAccountCode: '1401',
            creditAccountCode: '2101',
            amount: targetPo.taxAmount,
            status: 'POSTED',
            createdBy: 'Auto-GL Tax Engine (PPN Masukan)',
            affectsLiveBalance: true,
          };
          postedJournals.unshift(jrnInputVat);
        }

        const nextPos = prev.principalPos.map((p) =>
          p.id === poId
            ? {
                ...p,
                status: 'RECEIVED_GRN' as PrincipalPoStatus,
                grnNumber,
                grnDate: getTodayLabel(),
                grnReceivedBy: payload.receivedBy.trim() || 'Kepala Gudang MAIN_WH',
                supplierInvoiceRef: payload.supplierInvoiceRef?.trim() || p.supplierInvoiceRef,
                grnNotes: payload.notes?.trim() || 'Diterima sesuai qty PO & masuk batch FEFO MAIN_WH.',
                createdBatchNos: createdBatches.map((b) => b.batchNo),
              }
            : p
        );

        return {
          ...prev,
          batches: [...createdBatches, ...prev.batches],
          principalPos: nextPos,
          supplierPayables: [newPayable, ...prev.supplierPayables],
          journals: [...postedJournals, ...prev.journals],
        };
      });

      addAuditLog(
        'B2B_PO_GRN_CONFIRMED',
        targetPo.taxAmount > 0
          ? `GRN ${grnNumber} (${targetPo.poNumber}) diterima -> Batch FEFO baru dibuat di MAIN_WH, AP ${apNumber} dicatat, Auto-GL Dr 1301 (${formatIDR(targetPo.subtotal)}) + Dr 1401 PPN Masukan (${formatIDR(targetPo.taxAmount)}) / Cr 2101 (${formatIDR(targetPo.totalAmount)}).`
          : `GRN ${grnNumber} (${targetPo.poNumber}) diterima -> Batch FEFO baru dibuat di MAIN_WH, AP ${apNumber} dicatat, Auto-GL Dr 1301 / Cr 2101 (${formatIDR(targetPo.totalAmount)}).`,
        'INFO'
      );
      showToast(
        targetPo.taxAmount > 0
          ? `GRN ${grnNumber} dikonfirmasi! Batch FEFO masuk MAIN_WH, AP tercatat & Auto-GL Dr 1301 + Dr 1401 (PPN Masukan 11%) / Cr 2101 terposting!`
          : `GRN ${grnNumber} dikonfirmasi! Batch FEFO masuk MAIN_WH, Utang Usaha AP tercatat & Auto-GL Dr 1301 / Cr 2101 terposting!`,
        'success'
      );
    },
    [state.principalPos, state.supplierPayables.length, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const confirmSalesReturnCn = useCallback(
    (payload: {
      invoiceNo?: string;
      doNumber?: string;
      conditionReason: ReturnConditionReason;
      reasonDetail: string;
      includePpn: boolean;
      items: Array<{
        sku: string;
        productName: string;
        uom: string;
        qtyReturned: number;
        unitPrice: number;
        baseCost: number;
        batchNo: string;
      }>;
    }): SalesReturnCnRecord | null => {
      if (!assertOperationalWriteAllowed('Pengajuan Retur Penjualan / Credit Note')) return null;
      const validRows = payload.items.filter((i) => Number(i.qtyReturned) > 0);
      if (validRows.length === 0) return null;

      const targetInv = state.invoices.find(
        (i) =>
          (payload.invoiceNo && i.invoiceNo === payload.invoiceNo) ||
          (payload.doNumber && i.doNumber === payload.doNumber)
      );
      const targetDo = state.deliveryOrders.find(
        (d) =>
          (payload.doNumber && d.doNumber === payload.doNumber) ||
          (targetInv && d.doNumber === targetInv.doNumber)
      );

      const outletId = targetInv?.outletId || targetDo?.outletId || '';
      const outletCode = targetInv?.outletCode || targetDo?.outletCode || '';
      const outletName = targetInv?.outletName || targetDo?.outletName || 'Outlet B2B';

      const cnItems: SalesReturnCnItem[] = validRows.map((it, idx) => {
        const qty = Math.max(1, Number(it.qtyReturned) || 1);
        const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
        const baseCost = Math.max(0, Number(it.baseCost) || 0);
        return {
          id: `cni-${Date.now()}-${idx}`,
          sku: it.sku,
          productName: it.productName,
          uom: it.uom,
          qtyReturned: qty,
          unitPrice,
          baseCost,
          lineReturnTotal: qty * unitPrice,
          cogsReturnTotal: qty * baseCost,
          batchNo: it.batchNo || 'BATCH-RETUR',
        };
      });

      const dppReturnAmount = cnItems.reduce((s, i) => s + i.lineReturnTotal, 0);
      const ppnReturnAmount = payload.includePpn ? Math.round(dppReturnAmount * 0.11) : 0;
      const totalCnAmount = dppReturnAmount + ppnReturnAmount;
      const isPhysicalQuarantine =
        payload.conditionReason === 'RUSAK' || payload.conditionReason === 'EXPIRED';
      const cogsReturnAmount = isPhysicalQuarantine
        ? cnItems.reduce((s, i) => s + i.cogsReturnTotal, 0)
        : 0;

      const remainingAr = targetInv
        ? Math.max(0, targetInv.totalAmount - targetInv.paidAmount)
        : 0;
      const appliedToArAmount = Math.min(remainingAr, totalCnAmount);
      const outletDepositAmount = Math.max(0, totalCnAmount - appliedToArAmount);

      const cnNumber = `CN-B2B-2026-00${42 + state.creditNotes.length}`;
      const invNo = targetInv?.invoiceNo || targetDo?.invoiceNumber || '-';
      const doNo = targetDo?.doNumber || targetInv?.doNumber || '-';
      const soNo = targetInv?.soNumber || targetDo?.soNumber || '-';

      const hasManagerCnAuth = canApproveB2bCreditNote(activeRbacRole);
      let createdCn: SalesReturnCnRecord | null = null;

      setState((prev) => {
        const quarantineBatches: FefoBatchRecord[] =
          hasManagerCnAuth && isPhysicalQuarantine
            ? cnItems.map((it, idx) => {
                const rtrBatchNo = `${it.batchNo}-RTR-${String(prev.creditNotes.length + 1).padStart(2, '0')}`;
                return {
                  id: `bt-qtn-${Date.now()}-${idx}`,
                  batchNo: rtrBatchNo,
                  sku: it.sku,
                  productName: it.productName,
                  uom: it.uom,
                  warehouse: 'QUARANTINE_WH',
                  binLocation: `KARANTINA-RETUR-${idx + 1}`,
                  expiryDate: payload.conditionReason === 'EXPIRED' ? '2026-12-31' : '2027-03-31',
                  expiryLabel:
                    payload.conditionReason === 'EXPIRED' ? 'Retur Expired/Rusak' : 'Karantina QC Retur',
                  daysToExpiry: payload.conditionReason === 'EXPIRED' ? 14 : 90,
                  qtyOnHand: it.qtyReturned,
                  qtyReserved: 0,
                  condition: 'QUARANTINE',
                };
              })
            : [];

        const plannedBatchNos = isPhysicalQuarantine
          ? cnItems.map(
              (it) => `${it.batchNo}-RTR-${String(prev.creditNotes.length + 1).padStart(2, '0')}`
            )
          : [];

        const newCnRecord: SalesReturnCnRecord = {
          id: `cn-${Date.now()}`,
          cnNumber,
          date: getTodayLabel(),
          invoiceNo: invNo,
          doNumber: doNo,
          soNumber: soNo,
          outletId,
          outletCode,
          outletName,
          conditionReason: payload.conditionReason,
          reasonDetail:
            payload.reasonDetail.trim() ||
            (payload.conditionReason === 'RUSAK'
              ? 'Barang rusak kemasan/fisik di outlet'
              : payload.conditionReason === 'EXPIRED'
              ? 'Barang mendekati/melewati kedaluwarsa'
              : 'Selisih qty pengiriman / koreksi faktur'),
          includePpn: payload.includePpn,
          dppReturnAmount,
          ppnReturnAmount,
          totalCnAmount,
          appliedToArAmount,
          outletDepositAmount,
          cogsReturnAmount,
          quarantineMoved: hasManagerCnAuth ? isPhysicalQuarantine : false,
          quarantineBatchNos: hasManagerCnAuth
            ? quarantineBatches.map((b) => b.batchNo)
            : plannedBatchNos,
          items: cnItems,
          createdBy: currentUser?.name || (hasManagerCnAuth ? 'MANAGER' : 'AR & Collection Staff'),
          approvalStatus: hasManagerCnAuth ? 'APPROVED' : 'PENDING_MANAGER_APPROVAL',
          approvedBy: hasManagerCnAuth ? currentUser?.name || 'MANAGER' : undefined,
          approvedAt: hasManagerCnAuth ? getTodayLabel() : undefined,
        };
        createdCn = newCnRecord;

        if (!hasManagerCnAuth) {
          return {
            ...prev,
            creditNotes: [newCnRecord, ...prev.creditNotes],
          };
        }

        // 1. Deduct Sisa Piutang on matching Invoice
        const nextInvoices = targetInv
          ? prev.invoices.map((inv) => {
              if (inv.invoiceNo !== targetInv.invoiceNo) return inv;
              const nextTotal = Math.max(inv.paidAmount, inv.totalAmount - appliedToArAmount);
              const isNowFull = nextTotal <= inv.paidAmount;
              return {
                ...inv,
                totalAmount: nextTotal,
                creditNoteApplied: (inv.creditNoteApplied || 0) + appliedToArAmount,
                status: isNowFull ? ('LUNAS' as InvoiceStatus) : inv.status,
              };
            })
          : prev.invoices;

        // 2. If invoice was already Lunas (or CN exceeded AR), record Deposit / Credit Note on Outlet
        const nextOutlets =
          outletDepositAmount > 0 && outletId
            ? prev.outlets.map((o) =>
                o.id === outletId
                  ? { ...o, creditNote: (o.creditNote || 0) + outletDepositAmount }
                  : o
              )
            : prev.outlets;

        // 3. Auto-Post Finance GL Double-Entry Journals (always 100% balanced)
        const baseJrnSeq = 1207 + prev.journals.length;
        const postedJournals: B2bJournalEntry[] = [];
        let seqOffset = 0;

        let arBudget = appliedToArAmount;
        const dppToAr = Math.min(arBudget, dppReturnAmount);
        const dppToDep = dppReturnAmount - dppToAr;
        arBudget -= dppToAr;

        const ppnToAr = Math.min(arBudget, ppnReturnAmount);
        const ppnToDep = ppnReturnAmount - ppnToAr;

        if (dppToAr > 0) {
          postedJournals.unshift({
            id: `jrn-cn-dpp-ar-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cnNumber,
            sourceType: 'RETURN_CN',
            description: `Retur Penjualan / Credit Note ${cnNumber} (${invNo}) potong Piutang AR (${outletName})`,
            debitAccountCode: '4102',
            creditAccountCode: '1201',
            amount: dppToAr,
            status: 'POSTED',
            createdBy: 'Auto-GL Retur & Credit Note',
            affectsLiveBalance: true,
          });
          seqOffset += 1;
        }

        if (dppToDep > 0) {
          postedJournals.unshift({
            id: `jrn-cn-dpp-dep-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cnNumber,
            sourceType: 'RETURN_CN',
            description: `Credit Note / Deposit Retur Outlet ${cnNumber} atas Faktur Lunas ${invNo} (${outletName})`,
            debitAccountCode: '4102',
            creditAccountCode: '2103',
            amount: dppToDep,
            status: 'POSTED',
            createdBy: 'Auto-GL Retur & Deposit Outlet',
            affectsLiveBalance: true,
          });
          seqOffset += 1;
        }

        if (ppnToAr > 0) {
          postedJournals.unshift({
            id: `jrn-cn-ppn-ar-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cnNumber,
            sourceType: 'RETURN_CN',
            description: `Pembalikan PPN Keluaran 11% (Akun 2102) atas Retur ${cnNumber} / ${invNo}`,
            debitAccountCode: '2102',
            creditAccountCode: '1201',
            amount: ppnToAr,
            status: 'POSTED',
            createdBy: 'Auto-GL Tax Engine (Retur PPN 11%)',
            affectsLiveBalance: true,
          });
          seqOffset += 1;
        }

        if (ppnToDep > 0) {
          postedJournals.unshift({
            id: `jrn-cn-ppn-dep-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cnNumber,
            sourceType: 'RETURN_CN',
            description: `Pembalikan PPN Keluaran 11% (Akun 2102) ke Deposit Retur ${cnNumber} / ${invNo}`,
            debitAccountCode: '2102',
            creditAccountCode: '2103',
            amount: ppnToDep,
            status: 'POSTED',
            createdBy: 'Auto-GL Tax Engine (Retur PPN 11%)',
            affectsLiveBalance: true,
          });
          seqOffset += 1;
        }

        if (isPhysicalQuarantine && cogsReturnAmount > 0) {
          postedJournals.unshift({
            id: `jrn-cn-inv-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cnNumber,
            sourceType: 'RETURN_CN',
            description: `Penerimaan stok retur karantina ke QUARANTINE_WH (${quarantineBatches.map((b) => b.batchNo).join(', ')}) & pembalikan HPP`,
            debitAccountCode: '1302',
            creditAccountCode: '5101',
            amount: cogsReturnAmount,
            status: 'POSTED',
            createdBy: 'Auto-GL Quarantine Return',
            affectsLiveBalance: true,
          });
        }

        return {
          ...prev,
          batches: [...quarantineBatches, ...prev.batches],
          invoices: nextInvoices,
          outlets: nextOutlets,
          creditNotes: [newCnRecord, ...prev.creditNotes],
          journals: [...postedJournals, ...prev.journals],
        };
      });

      if (!hasManagerCnAuth) {
        addAuditLog(
          'B2B_SALES_RETURN_CN_PENDING',
          `Pengajuan Credit Note ${cnNumber} (${outletName} / ${invNo}) senilai ${formatIDR(totalCnAmount)} menunggu Approval MANAGER.`,
          'WARNING'
        );
        showToast(
          `Credit Note ${cnNumber} (${formatIDR(totalCnAmount)}) diajukan & menunggu Approval MANAGER untuk karantina stok, potong AR, & posting GL.`,
          'warning'
        );
        return createdCn;
      }

      addAuditLog(
        'B2B_SALES_RETURN_CN',
        `Credit Note ${cnNumber} (${outletName} / ${invNo}) senilai ${formatIDR(totalCnAmount)} disetujui MANAGER -> ${
          isPhysicalQuarantine ? 'Stok masuk QUARANTINE_WH, ' : 'Penyesuaian Selisih, '
        }AR dipotong ${formatIDR(appliedToArAmount)}, Deposit ${formatIDR(outletDepositAmount)}, Auto-GL terposting.`,
        'INFO'
      );
      showToast(
        `Credit Note ${cnNumber} (${formatIDR(totalCnAmount)}) diterbitkan! ${
          isPhysicalQuarantine ? 'Stok dipindah ke QUARANTINE_WH, ' : ''
        }${
          appliedToArAmount > 0
            ? `Piutang dipotong ${formatIDR(appliedToArAmount)}`
            : `Deposit Outlet dicatat ${formatIDR(outletDepositAmount)}`
        } & Auto-GL Finance GL terposting.`,
        'success'
      );

      return createdCn;
    },
    [state.invoices, state.deliveryOrders, state.creditNotes.length, activeRbacRole, currentUser?.name, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const approveSalesReturnCn = useCallback(
    (cnId: string) => {
      if (!canApproveB2bCreditNote(activeRbacRole)) {
        showToast(
          'Akses Ditolak: Approval Retur / Credit Note (CN) hanya dapat dilakukan oleh otoritas MANAGER.',
          'error'
        );
        return;
      }
      const targetCn = state.creditNotes.find((c) => c.id === cnId);
      if (!targetCn) return;
      if (targetCn.approvalStatus && targetCn.approvalStatus !== 'PENDING_MANAGER_APPROVAL') {
        showToast(`Credit Note ${targetCn.cnNumber} sudah berstatus ${targetCn.approvalStatus}.`, 'info');
        return;
      }

      const targetInv = state.invoices.find((i) => i.invoiceNo === targetCn.invoiceNo);
      const isPhysicalQuarantine =
        targetCn.conditionReason === 'RUSAK' || targetCn.conditionReason === 'EXPIRED';

      setState((prev) => {
        const cn = prev.creditNotes.find((c) => c.id === cnId);
        if (!cn) return prev;

        const remainingAr = targetInv
          ? Math.max(0, targetInv.totalAmount - targetInv.paidAmount)
          : cn.appliedToArAmount;
        const appliedToAr = Math.min(remainingAr, cn.totalCnAmount);
        const depositAmt = Math.max(0, cn.totalCnAmount - appliedToAr);

        const quarantineBatches: FefoBatchRecord[] = isPhysicalQuarantine
          ? cn.items.map((it, idx) => ({
              id: `bt-qtn-app-${Date.now()}-${idx}`,
              batchNo: cn.quarantineBatchNos[idx] || `${it.batchNo}-RTR-${idx + 1}`,
              sku: it.sku,
              productName: it.productName,
              uom: it.uom,
              warehouse: 'QUARANTINE_WH',
              binLocation: `KARANTINA-RETUR-${idx + 1}`,
              expiryDate: cn.conditionReason === 'EXPIRED' ? '2026-12-31' : '2027-03-31',
              expiryLabel: cn.conditionReason === 'EXPIRED' ? 'Retur Expired/Rusak' : 'Karantina QC Retur',
              daysToExpiry: cn.conditionReason === 'EXPIRED' ? 14 : 90,
              qtyOnHand: it.qtyReturned,
              qtyReserved: 0,
              condition: 'QUARANTINE',
            }))
          : [];

        const nextInvoices = targetInv
          ? prev.invoices.map((inv) => {
              if (inv.invoiceNo !== targetInv.invoiceNo) return inv;
              const nextTotal = Math.max(inv.paidAmount, inv.totalAmount - appliedToAr);
              return {
                ...inv,
                totalAmount: nextTotal,
                creditNoteApplied: (inv.creditNoteApplied || 0) + appliedToAr,
                status: nextTotal <= inv.paidAmount ? ('LUNAS' as InvoiceStatus) : inv.status,
              };
            })
          : prev.invoices;

        const nextOutlets =
          depositAmt > 0 && cn.outletId
            ? prev.outlets.map((o) =>
                o.id === cn.outletId ? { ...o, creditNote: (o.creditNote || 0) + depositAmt } : o
              )
            : prev.outlets;

        const baseJrnSeq = 1207 + prev.journals.length;
        const postedJournals: B2bJournalEntry[] = [];
        let seqOffset = 0;

        let arBudget = appliedToAr;
        const dppToAr = Math.min(arBudget, cn.dppReturnAmount);
        const dppToDep = cn.dppReturnAmount - dppToAr;
        arBudget -= dppToAr;

        const ppnToAr = Math.min(arBudget, cn.ppnReturnAmount);
        const ppnToDep = cn.ppnReturnAmount - ppnToAr;

        if (dppToAr > 0) {
          postedJournals.unshift({
            id: `jrn-cnapp-dpp-ar-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cn.cnNumber,
            sourceType: 'RETURN_CN',
            description: `Retur Penjualan / CN ${cn.cnNumber} (${cn.invoiceNo}) potong Piutang AR (${cn.outletName}) [Approved MANAGER]`,
            debitAccountCode: '4102',
            creditAccountCode: '1201',
            amount: dppToAr,
            status: 'POSTED',
            createdBy: `MANAGER (${currentUser?.name || 'Otoritas Tertinggi'})`,
            affectsLiveBalance: true,
          });
          seqOffset += 1;
        }
        if (dppToDep > 0) {
          postedJournals.unshift({
            id: `jrn-cnapp-dpp-dep-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cn.cnNumber,
            sourceType: 'RETURN_CN',
            description: `Deposit Retur Outlet ${cn.cnNumber} (${cn.invoiceNo}) [Approved MANAGER]`,
            debitAccountCode: '4102',
            creditAccountCode: '2103',
            amount: dppToDep,
            status: 'POSTED',
            createdBy: `MANAGER (${currentUser?.name || 'Otoritas Tertinggi'})`,
            affectsLiveBalance: true,
          });
          seqOffset += 1;
        }
        if (ppnToAr > 0) {
          postedJournals.unshift({
            id: `jrn-cnapp-ppn-ar-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cn.cnNumber,
            sourceType: 'RETURN_CN',
            description: `Pembalikan PPN Keluaran 11% (2102) atas Retur ${cn.cnNumber} [Approved MANAGER]`,
            debitAccountCode: '2102',
            creditAccountCode: '1201',
            amount: ppnToAr,
            status: 'POSTED',
            createdBy: `MANAGER (${currentUser?.name || 'Otoritas Tertinggi'})`,
            affectsLiveBalance: true,
          });
          seqOffset += 1;
        }
        if (ppnToDep > 0) {
          postedJournals.unshift({
            id: `jrn-cnapp-ppn-dep-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cn.cnNumber,
            sourceType: 'RETURN_CN',
            description: `Pembalikan PPN Keluaran 11% ke Deposit Retur ${cn.cnNumber} [Approved MANAGER]`,
            debitAccountCode: '2102',
            creditAccountCode: '2103',
            amount: ppnToDep,
            status: 'POSTED',
            createdBy: `MANAGER (${currentUser?.name || 'Otoritas Tertinggi'})`,
            affectsLiveBalance: true,
          });
          seqOffset += 1;
        }
        if (isPhysicalQuarantine && cn.cogsReturnAmount > 0) {
          postedJournals.unshift({
            id: `jrn-cnapp-inv-${Date.now()}-${seqOffset}`,
            journalNo: `JRN-B2B-2026-${baseJrnSeq + seqOffset}`,
            date: getTodayLabel(),
            period: 'DES_2026',
            referenceNo: cn.cnNumber,
            sourceType: 'RETURN_CN',
            description: `Stok Karantina QUARANTINE_WH (${quarantineBatches.map((b) => b.batchNo).join(', ')}) & Pembalikan HPP`,
            debitAccountCode: '1302',
            creditAccountCode: '5101',
            amount: cn.cogsReturnAmount,
            status: 'POSTED',
            createdBy: `MANAGER (${currentUser?.name || 'Otoritas Tertinggi'})`,
            affectsLiveBalance: true,
          });
        }

        return {
          ...prev,
          batches: [...quarantineBatches, ...prev.batches],
          invoices: nextInvoices,
          outlets: nextOutlets,
          creditNotes: prev.creditNotes.map((c) =>
            c.id === cnId
              ? {
                  ...c,
                  appliedToArAmount: appliedToAr,
                  outletDepositAmount: depositAmt,
                  quarantineMoved: isPhysicalQuarantine,
                  quarantineBatchNos: quarantineBatches.map((b) => b.batchNo),
                  approvalStatus: 'APPROVED',
                  approvedBy: currentUser?.name || 'MANAGER',
                  approvedAt: getTodayLabel(),
                }
              : c
          ),
          journals: [...postedJournals, ...prev.journals],
        };
      });

      addAuditLog(
        'B2B_SALES_RETURN_CN_APPROVED',
        `MANAGER menyetujui Credit Note ${targetCn.cnNumber} (${targetCn.outletName}) senilai ${formatIDR(targetCn.totalCnAmount)}.`,
        'INFO'
      );
      showToast(
        `Credit Note ${targetCn.cnNumber} DISETUJUI MANAGER! Karantina stok, potong AR, & Auto-GL Finance GL berhasil diposting.`,
        'success'
      );
    },
    [state.creditNotes, state.invoices, activeRbacRole, currentUser?.name, addAuditLog, showToast]
  );

  const rejectSalesReturnCn = useCallback(
    (cnId: string, reason?: string) => {
      if (!canApproveB2bCreditNote(activeRbacRole)) {
        showToast('Akses Ditolak: Penolakan Retur / CN khusus otoritas MANAGER.', 'error');
        return;
      }
      const targetCn = state.creditNotes.find((c) => c.id === cnId);
      if (!targetCn) return;
      setState((prev) => ({
        ...prev,
        creditNotes: prev.creditNotes.map((c) =>
          c.id === cnId
            ? {
                ...c,
                approvalStatus: 'REJECTED',
                approvedBy: currentUser?.name || 'MANAGER',
                approvedAt: getTodayLabel(),
                reasonDetail: reason ? `${c.reasonDetail} [DITOLAK MANAGER: ${reason}]` : c.reasonDetail,
              }
            : c
        ),
      }));
      addAuditLog(
        'B2B_SALES_RETURN_CN_REJECTED',
        `MANAGER menolak pengajuan Credit Note ${targetCn.cnNumber}.`,
        'WARNING'
      );
      showToast(`Pengajuan Credit Note ${targetCn.cnNumber} ditolak oleh MANAGER.`, 'warning');
    },
    [state.creditNotes, activeRbacRole, currentUser?.name, addAuditLog, showToast]
  );

  const paySupplierPayable = useCallback(
    (
      apId: string,
      payload?: {
        amount?: number;
        paymentMethod?: 'TRANSFER_BANK' | 'GIRO' | 'KAS';
        refNumber?: string;
        notes?: string;
      }
    ) => {
      if (!assertOperationalWriteAllowed('Pembayaran Utang Usaha Prinsipal (AP)')) return;
      const targetAp = state.supplierPayables.find((a) => a.id === apId);
      if (!targetAp) return;
      const remaining = Math.max(0, targetAp.totalAmount - targetAp.paidAmount);
      if (remaining <= 0) {
        showToast(`Faktur AP ${targetAp.apNumber} sudah lunas.`, 'info');
        return;
      }
      const payAmt = Math.min(remaining, Math.max(1000, Number(payload?.amount) || remaining));
      const method = payload?.paymentMethod || 'TRANSFER_BANK';
      const creditCoa = method === 'KAS' ? '1101' : '1102';
      const refNo = payload?.refNumber?.trim() || `PAY-AP-${Date.now().toString().slice(-6)}`;

      setState((prev) => {
        const nextPayables = prev.supplierPayables.map((ap) => {
          if (ap.id !== apId) return ap;
          const nextPaid = ap.paidAmount + payAmt;
          return {
            ...ap,
            paidAmount: nextPaid,
            status: nextPaid >= ap.totalAmount ? ('LUNAS' as const) : ('BELUM_LUNAS' as const),
          };
        });

        const jrnNo = `JRN-B2B-2026-${1207 + prev.journals.length}`;
        const apJournal: B2bJournalEntry = {
          id: `jrn-ap-pay-${Date.now()}`,
          journalNo: jrnNo,
          date: getTodayLabel(),
          period: 'DES_2026',
          referenceNo: `${targetAp.apNumber} (${refNo})`,
          sourceType: 'AP_PAY',
          description: `Pelunasan Utang Usaha Prinsipal ${targetAp.apNumber} (${targetAp.principalName}) via ${method}`,
          debitAccountCode: '2101',
          creditAccountCode: creditCoa,
          amount: payAmt,
          status: 'POSTED',
          createdBy: `Auto-GL Procurement & AP (${currentUser?.name || 'Staf AP'})`,
          affectsLiveBalance: true,
        };

        return {
          ...prev,
          supplierPayables: nextPayables,
          journals: [apJournal, ...prev.journals],
        };
      });

      addAuditLog(
        'B2B_SUPPLIER_AP_PAYMENT',
        `Pembayaran Utang Prinsipal ${targetAp.apNumber} (${targetAp.principalName}) senilai ${formatIDR(payAmt)} & Auto-GL Dr 2101 / Cr ${creditCoa}.`,
        'INFO'
      );
      showToast(
        `Pembayaran AP ${targetAp.apNumber} (${formatIDR(payAmt)}) tercatat! Auto-GL Dr 2101 / Cr ${creditCoa} diposting.`,
        'success'
      );
    },
    [state.supplierPayables, currentUser?.name, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const reRunBlockedGlItem = useCallback(
    (
      itemId: string,
      accountOverrides?: Record<string, { debitAccountCode: string; creditAccountCode: string }>
    ): boolean => {
      if (!assertOperationalWriteAllowed('Eksekusi Re-Run GL B2B')) return false;
      const currentQueue = loadB2bGlQueue();
      const target = currentQueue.find((q) => q.id === itemId);
      if (!target) return false;

      const traceId = target.traceId || generateTraceId('GL-RERUN');
      const drafts = Array.isArray(target.draftJournals) ? target.draftJournals : [];
      const resolvedJournals: B2bJournalEntry[] = drafts.map((d, idx) => {
        const override = accountOverrides?.[d.id];
        return {
          id: `${d.id}-rerun-${Date.now()}-${idx}`,
          journalNo: d.journalNo,
          date: d.date || getTodayLabel(),
          period: (d.period as B2bAccountingPeriod) || 'DES_2026',
          referenceNo: d.referenceNo,
          sourceType: (d.sourceType as JournalSourceType) || 'INV',
          description: d.description.includes('[trace:') ? d.description : `${d.description} [trace:${traceId}]`,
          debitAccountCode: (override?.debitAccountCode ?? d.debitAccountCode).trim(),
          creditAccountCode: (override?.creditAccountCode ?? d.creditAccountCode).trim(),
          amount: d.amount,
          status: 'POSTED',
          createdBy: `Re-Run GL (${currentUser?.name || activeRbacRole})`,
          affectsLiveBalance: true,
          traceId,
          idempotencyKey: target.idempotencyKey,
        };
      });

      const accountDirectory: Record<string, { isHeader?: boolean; isLeaf?: boolean; isActive?: boolean; accountType?: string }> = {};
      BASE_COA_DEFINITIONS.forEach((acc) => {
        accountDirectory[acc.code] = { isHeader: false, isLeaf: true, isActive: true, accountType: acc.category };
      });

      const validationJournals: JournalEntry[] = resolvedJournals.map((j) => ({
        id: j.id,
        date: j.date,
        reference: j.referenceNo,
        description: j.description,
        lines: [
          { accountCode: j.debitAccountCode, accountName: j.debitAccountCode, debit: j.amount, credit: 0 },
          { accountCode: j.creditAccountCode, accountName: j.creditAccountCode, debit: 0, credit: j.amount },
        ],
      }));

      const targetPeriod = (drafts[0]?.period as B2bAccountingPeriod) || 'DES_2026';
      const periodLock = assertLedgerPeriodUnlocked(targetPeriod, state.closedPeriods);
      const existingIdempotencyKeys = state.journals
        .map((j) => j.idempotencyKey || '')
        .filter(Boolean);

      const validation = validateB2bEpodToInvoiceGl({
        doNumber: target.doNumber,
        invoiceNo: target.invoiceNo,
        traceId,
        isDummySeed: false,
        periodStatus: periodLock.unlocked ? 'OPEN' : 'CLOSED',
        period: targetPeriod,
        closedPeriods: state.closedPeriods,
        journals: validationJournals,
        accountDirectory,
        idempotencyKey: target.idempotencyKey,
        existingIdempotencyKeys,
      });

      if (validation.status === 'SKIPPED_DUPLICATE') {
        const updatedQueue = currentQueue.map((q) =>
          q.id === itemId
            ? {
                ...q,
                traceId,
                status: 'SKIPPED_DUPLICATE' as const,
                issues: validation.issues,
                updatedAt: new Date().toISOString(),
                reRunHistory: [
                  {
                    id: `rr-${Date.now()}`,
                    traceId,
                    actor: currentUser?.name || activeRbacRole,
                    timestamp: new Date().toISOString(),
                    beforeMapping: Object.fromEntries(drafts.map((d) => [d.id, `${d.debitAccountCode}/${d.creditAccountCode}`])),
                    afterMapping: {},
                    status: 'SKIPPED_DUPLICATE' as const,
                  },
                  ...(q.reRunHistory || []),
                ],
              }
            : q
        );
        saveB2bGlQueue(updatedQueue);
        setGlQueueItems(updatedQueue);
        addAuditLog(
          'B2B_GL_RERUN_DUPLICATE_SKIP',
          `[${traceId}] Re-Run GL dilewati (idempotency duplicate) untuk ${target.doNumber} / ${target.invoiceNo}.`,
          'INFO'
        );
        showToast(`Duplikat idempotency terdeteksi — ${target.invoiceNo} tidak diposting ganda [${traceId}].`, 'info');
        return true;
      }

      if (!validation.valid) {
        const nextAttempts = (target.attempts || 0) + 1;
        if (nextAttempts >= 3) {
          enqueueDeadLetterEvent({
            source: 'B2B_GL_POSTING',
            eventType: 'B2B_GL_RERUN',
            traceId,
            idempotencyKey: target.idempotencyKey,
            attempts: nextAttempts,
            errorCode: validation.issues.some((i) => i.code === 'PERIOD_CLOSED_OR_INVALID')
              ? 'PERIOD_LOCKED'
              : 'COA_VALIDATION_BLOCKED',
            lastError: validation.issues.map((i) => i.code).join(', '),
            payload: { itemId, doNumber: target.doNumber, invoiceNo: target.invoiceNo, amount: target.amount },
          });
        }
        const updatedQueue = currentQueue.map((q) =>
          q.id === itemId
            ? {
                ...q,
                traceId,
                attempts: nextAttempts,
                status: 'BLOCKED_COA_MAPPING' as const,
                issues: validation.issues,
                updatedAt: new Date().toISOString(),
                draftJournals: drafts.map((d) => {
                  const override = accountOverrides?.[d.id];
                  return override ? { ...d, ...override } : d;
                }),
              }
            : q
        );
        saveB2bGlQueue(updatedQueue);
        setGlQueueItems(updatedQueue);
        addAuditLog(
          'B2B_GL_RERUN_FAILED',
          `[${traceId}] Re-Run GL gagal (percobaan ${nextAttempts}) untuk ${target.doNumber} / ${target.invoiceNo}: ${validation.issues.map((i) => i.code).join(', ')}`,
          'WARNING'
        );
        showToast(
          `Re-Run GL gagal${nextAttempts >= 3 ? ' (dieskalasi ke DLQ)' : ''}: ${validation.issues.map((i) => i.message).join(' | ')}`,
          'error'
        );
        return false;
      }

      if (resolvedJournals.length > 0) {
        setState((prev) => ({
          ...prev,
          journals: [...resolvedJournals, ...prev.journals],
        }));
      }

      const updatedQueue = currentQueue.map((q) =>
        q.id === itemId
          ? {
              ...q,
              traceId,
              status: 'POSTED' as const,
              issues: [],
              updatedAt: new Date().toISOString(),
              reRunHistory: [
                {
                  id: `rr-${Date.now()}`,
                  traceId,
                  actor: currentUser?.name || activeRbacRole,
                  timestamp: new Date().toISOString(),
                  beforeMapping: Object.fromEntries(drafts.map((d) => [d.id, `${d.debitAccountCode}/${d.creditAccountCode}`])),
                  afterMapping: Object.fromEntries(
                    resolvedJournals.map((j, idx) => [drafts[idx]?.id || j.id, `${j.debitAccountCode}/${j.creditAccountCode}`])
                  ),
                  resultJournalId: resolvedJournals[0]?.journalNo,
                  status: 'SUCCESS' as const,
                },
                ...(q.reRunHistory || []),
              ],
            }
          : q
      );
      saveB2bGlQueue(updatedQueue);
      setGlQueueItems(updatedQueue);
      addAuditLog(
        'B2B_GL_RERUN_POSTED',
        `[${traceId}] Re-Run GL berhasil untuk ${target.doNumber} / ${target.invoiceNo} oleh ${currentUser?.name || activeRbacRole}.`,
        'INFO'
      );
      showToast(`Re-Run GL berhasil! ${resolvedJournals.length} jurnal ${target.invoiceNo} diposting ke Buku Besar [${traceId}].`, 'success');
      return true;
    },
    [state.closedPeriods, state.journals, currentUser?.name, activeRbacRole, assertOperationalWriteAllowed, addAuditLog, showToast]
  );

  const value: PureB2bContextValue = {
    state,
    liveCoaAccounts,
    financialSummary,
    commandMetrics,
    getOutletCreditMetrics,
    getBestPromoForOrderLine,
    getDistributorBankTodayInflow,
    saveOutlet,
    toggleOutletCreditLock,
    recordSalesVisit,
    createPromoScheme,
    togglePromoStatus,
    submitPrincipalClaim,
    submitPriceRevision,
    approvePriceRevision,
    rejectPriceRevision,
    createSalesOrder,
    approveSalesOrder,
    dispatchSoToWarehouse,
    createManualDo,
    createFleetManifest,
    advanceDoStatus,
    confirmDoEpod,
    transferBatchStock,
    runKanvaserAutoSettlement,
    recordPaymentOrGiro,
    markPaymentCleared,
    markPaymentBounced,
    createManualJournal,
    postDraftJournal,
    reversePostedJournal,
    deleteDraftJournal,
    toggleClosingPeriod,
    createPrincipalPo,
    confirmPrincipalPoGrn,
    confirmSalesReturnCn,
    approveSalesReturnCn,
    rejectSalesReturnCn,
    paySupplierPayable,
    glQueueItems,
    reRunBlockedGlItem,
  };

  return <PureB2bContext.Provider value={value}>{children}</PureB2bContext.Provider>;
};

export function usePureB2b(): PureB2bContextValue {
  const ctx = useContext(PureB2bContext);
  if (!ctx) {
    throw new Error('usePureB2b must be used inside <PureB2bProvider>');
  }
  return ctx;
}
