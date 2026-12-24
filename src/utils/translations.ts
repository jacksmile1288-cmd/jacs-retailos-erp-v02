export type Language = 'id' | 'en';

export interface DivisionText {
  id: string;
  code: string;
  name: string;
  sub: string;
  desc: string;
}

export const DIVISIONS_TRANSLATIONS: Record<Language, Record<string, DivisionText>> = {
  id: {
    'master-data': {
      id: 'master-data',
      code: '01',
      name: 'Master Data & Katalog',
      sub: 'Katalog Produk, Barcode, Kategori & Satuan',
      desc: 'Pusat canonical master data produk, barcode, multi-satuan UOM, kategori barang, penentuan HPP dan tier harga jual.',
    },
    executive: {
      id: 'executive',
      code: '02',
      name: 'Eksekutif & Manajemen',
      sub: 'KPI, Analitik & Otorisasi',
      desc: 'Pantau omset, margin profitabilitas, efisiensi operasional, dan persetujuan dokumen berisiko tinggi.',
    },
    hr: {
      id: 'hr',
      code: '02',
      name: 'SDM & Personalia',
      sub: 'Staf, Presensi & Cuti',
      desc: 'Kelola data karyawan, presensi shift kerja, pengajuan cuti, dan integrasi absensi kasir.',
    },
    finance: {
      id: 'finance',
      code: '03',
      name: 'Keuangan & Akuntansi',
      sub: 'Kas, AP/AR & Arus Kas',
      desc: 'Rekonsiliasi kas register, manajemen hutang/piutang (AP/AR), pembukuan kas bank & laporan neraca.',
    },
    purchasing: {
      id: 'purchasing',
      code: '04',
      name: 'Pengadaan Barang',
      sub: 'Pengajuan, Pesanan Pembelian & Penerimaan Barang',
      desc: 'Pengajuan kebutuhan (PR), pesanan pembelian (PO) vendor, verifikasi harga modal & penerimaan barang.',
    },
    warehouse: {
      id: 'warehouse',
      code: '05',
      name: 'Gudang & Inventori',
      sub: 'SKU, Mutasi & Stok Opname',
      desc: 'Penerimaan barang fisik, penataan rak (Bin), stok opname, reorder point & pemotongan BOM.',
    },
    pos: {
      id: 'pos',
      code: '06',
      name: 'Kasir & Penjualan (POS)',
      sub: 'Transaksi Kasir & Cetak Struk Penjualan',
      desc: 'Register multi-kasir, scan barcode ritel, cetak struk thermal, QRIS dinamis & laporan Z-Report.',
    },
  },
  en: {
    'master-data': {
      id: 'master-data',
      code: '01',
      name: 'Master Data & Catalog',
      sub: 'Product Catalog, Barcode, Categories & Units',
      desc: 'Canonical master data hub for product catalog, barcodes, multi-units of measure, categories, COGS, and price tiers.',
    },
    executive: {
      id: 'executive',
      code: '02',
      name: 'Executive & Managerial',
      sub: 'KPI, Margin & Approval Queue',
      desc: 'Monitor revenue, net profit margin, operational efficiency, and high-risk document approvals.',
    },
    hr: {
      id: 'hr',
      code: '02',
      name: 'Human Resources',
      sub: 'Staff, Attendance & Leave',
      desc: 'Manage employee directory, shift attendance, leave requests, and cashier clock-in integration.',
    },
    finance: {
      id: 'finance',
      code: '03',
      name: 'Finance & Accounting',
      sub: 'Cash, AP/AR & Cash Flow',
      desc: 'Cash drawer reconciliation, AP/AR ledger management, general journal & balance sheet reports.',
    },
    purchasing: {
      id: 'purchasing',
      code: '04',
      name: 'Purchasing & Procurement',
      sub: 'Purchase Requests, POs & Goods Receipt',
      desc: 'Purchase requisitions (PR), supplier purchase orders (PO), cost price audits & goods receipt.',
    },
    warehouse: {
      id: 'warehouse',
      code: '05',
      name: 'Warehouse & Inventory',
      sub: 'SKU, Stock Movement & Stock Opname',
      desc: 'Physical goods receipt, bin location tagging, stock opname audits, ROP & BOM deductions.',
    },
    pos: {
      id: 'pos',
      code: '06',
      name: 'Point of Sale (POS)',
      sub: 'Cashier Transactions & Receipt Printing',
      desc: 'Multi-terminal cash registers, barcode scanning, thermal receipts, dynamic QRIS & Z-Reports.',
    },
  },
};

export const COMMON_TRANSLATIONS: Record<Language, Record<string, string>> = {
  id: {
    home: 'Beranda',
    dashboard: 'Dasbor',
    masterData: 'Master Data',
    adminSettings: 'Pengaturan & Dev',
    informationCenter: 'Pusat Informasi & SOP',
    accessModule: 'Buka Modul',
    manageData: 'Kelola Data',
    activeTerminals: 'Terminal Kasir Aktif',
    openTerminal: 'Buka Register',
    locked: 'Terkunci',
    ready: 'Siap Operasi',
    inUse: 'Sedang Transaksi',
    quickAction: 'Aksi Cepat',
    brand: 'Merek',
    category: 'Kategori',
    product: 'Produk & SKU',
    supplier: 'Pemasok',
    customer: 'Pelanggan',
    brandDesc: 'Pengaturan merek & pabrikan.',
    categoryDesc: 'Klasifikasi hierarki produk.',
    productDesc: 'Master katalog barang & harga.',
    supplierDesc: 'Mitra pengadaan & syarat kredit.',
    customerDesc: 'Database pelanggan & poin loyalitas.',
    searchPlaceholder: 'Cari modul, transaksi, SKU...',
    helpdeskSLA: 'SLA Respon: <15 Menit',
    close: 'Tutup',
    save: 'Simpan',
    cancel: 'Batal',
    edit: 'Ubah',
    delete: 'Hapus',
    add: 'Tambah',
  },
  en: {
    home: 'Home',
    dashboard: 'Dashboard',
    masterData: 'Master Data',
    adminSettings: 'Settings & Dev',
    informationCenter: 'Info Center & SOP',
    accessModule: 'Access Module',
    manageData: 'Manage Data',
    activeTerminals: 'Active Cashier Terminals',
    openTerminal: 'Open Register',
    locked: 'Locked',
    ready: 'Ready',
    inUse: 'In Use',
    quickAction: 'Quick Action',
    brand: 'Brand',
    category: 'Category',
    product: 'Product & SKU',
    supplier: 'Supplier',
    customer: 'Customer',
    brandDesc: 'Brand & manufacturer settings.',
    categoryDesc: 'Product hierarchy classification.',
    productDesc: 'Catalog items & price master.',
    supplierDesc: 'Procurement partners & credit terms.',
    customerDesc: 'Customer directory & loyalty points.',
    searchPlaceholder: 'Search modules, transactions, SKU...',
    helpdeskSLA: 'SLA Response: <15 Mins',
    close: 'Close',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    add: 'Add',
  },
};

export const APP_TRANSLATIONS: Record<Language, Record<string, string>> = {
  id: {
    ...COMMON_TRANSLATIONS.id,
    nav_home: 'Beranda Utama',
    nav_admin: 'Konsol SuperAdmin',
    nav_executive: 'Eksekutif & Manajemen',
    nav_finance: 'Keuangan & Akuntansi',
    nav_purchasing: 'Pengadaan Barang (Purchasing)',
    nav_pos: 'Kasir & Penjualan (POS)',
    nav_warehouse: 'Gudang & Inventori',
    nav_hr: 'SDM & Personalia (HR)',
    nav_master_data: 'Master Data & Katalog',
    nav_security: 'Keamanan & Audit',
    btn_logout: 'Keluar',
    btn_login: 'Masuk',
    btn_ask_ai: 'Tanya AI',
    pos_title: 'Terminal Point of Sale',
    pos_online_cashiers: 'Kasir Online',
    pos_open_shift: 'Buka Shift Kasir',
    pos_close_shift: 'Tutup Shift & Rekonsiliasi',
    division_label: 'Divisi',
    division_locked_tooltip: 'Divisi Terkunci • Klik Keluar untuk Pindah Divisi',
    lang_switched_id: 'Bahasa diubah ke Bahasa Indonesia (ID)',
    lang_switched_en: 'Language switched to English (EN)',
    'nav.title': 'Pure B2B Distribution',
    'nav.sop': 'SOP',
    'nav.logout': 'Logout',
    'div.manager.title': 'Manager',
    'div.manager.desc': 'Kontrol 5 divisi B2B, Sales/CRM B2B & approval CN/retur',
    'div.hr.title': 'HR',
    'div.hr.desc': 'SDM, absensi, shift & penggajian entitas B2B',
    'div.warehouse.title': 'Warehouse',
    'div.warehouse.desc': 'Gudang & integrasi DO-B2B, armada, ePOD & karantina GRN',
    'div.finance.title': 'Finance',
    'div.finance.desc': 'Buku besar & integrasi GL, AR/AP, serta Re-Run GL',
    'div.pos.title': 'POS Kasir',
    'div.pos.badge': 'Terkunci / Nonaktif',
    'div.pos.on': 'ON',
    'div.pos.rbacLocked': 'Akses Terbatas',
    'div.pos.desc': 'Terkunci / nonaktif pada B2B_NO_POS (tanpa kontrol loket & printer thermal)',
    'div.pos_workspace.title': 'POS Kasir',
    'div.pos_workspace.desc': 'Terminal kasir POS aktif, scan barcode, loket & struk thermal (lane POS:)',
    'div.pos_lane.title': 'POS Kasir',
    'div.pos_lane.desc': 'Terminal kasir ritel aktif, printer thermal & tutup shift (lane POS:)',
    'div.retail_manager.desc': 'Dashboard eksekutif, performa penjualan & monitoring toko ritel',
    'div.retail_hr.desc': 'SDM, absensi, jadwal shift kasir & penggajian toko',
    'div.retail_warehouse.desc': 'Mutasi gudang, stok SKU produk & pemenuhan rak toko',
    'div.retail_finance.desc': 'Laporan kas, jurnal penjualan POS, hutang-piutang & laba rugi',
    'div.retail_purchasing.desc': 'Pengadaan barang, PO supplier & penerimaan stok toko',
    'div.hybrid_manager.desc': 'Ringkasan eksekutif lintas unit ritel & distribusi B2B',
    'div.hybrid_hr.desc': 'SDM, absensi, shift kasir ritel & staf distribusi B2B',
    'div.hybrid_warehouse.desc': 'Gudang & integrasi DO-B2B, stok lintas unit & ePOD (lane B2B:)',
    'div.hybrid_finance.desc': 'Jurnal konsolidasi POS & B2B, arus kas, piutang & tutup periode',
    'div.hybrid_purchasing.desc': 'Pengadaan supplier, PO prinsipal & distribusi grosir (lane B2B:)',
    'div.purchasing.title': 'Purchasing',
    'div.purchasing.desc': 'Integrasi PO prinsipal, pengadaan supplier & Sales/CRM B2B',
    'action.privacyMode': 'Privacy Mode',
    'action.auditLog': 'Audit Log',
    'pin.title': 'PIN Divisi',
    'pin.lockout': 'Terkunci 30 detik',
    'manager.askAi': 'Ask AI',
    nav_sop_label: 'SOP',
    nav_sop_title: 'Buka Pusat Panduan SOP Operasional (Owner, Manager & Divisi)',
    nav_portal_6div: 'Portal 6 Divisi',
    nav_back_portal_6div: 'Kembali ke Portal 6 Divisi',
    nav_portal_ops: 'Portal',
    nav_back_portal_ops: 'Kembali ke Portal Operasional',
    hub_privacy_mode: 'Privacy Mode',
    hub_privacy_on: 'Privacy Mode (ON)',
    hub_audit_log: 'Audit Log',
    hub_locked_disabled: 'Terkunci / Nonaktif',
    hub_card_manager_title: 'Manager',
    hub_card_manager_sub: 'Kontrol 5 divisi B2B, Sales/CRM B2B & approval CN/retur',
    hub_card_hr_title: 'HR',
    hub_card_hr_sub: 'SDM, absensi, shift & penggajian entitas B2B',
    hub_card_warehouse_title: 'Warehouse',
    hub_card_warehouse_sub: 'Gudang & integrasi DO-B2B, armada, ePOD & karantina GRN',
    hub_card_finance_title: 'Finance',
    hub_card_finance_sub: 'Buku besar & integrasi GL, AR/AP, serta Re-Run GL',
    hub_card_pos_locked_title: 'POS Kasir',
    hub_card_pos_locked_sub: 'Terkunci / nonaktif pada B2B_NO_POS (tanpa kontrol loket & printer thermal)',
    hub_card_purchasing_title: 'Purchasing',
    hub_card_purchasing_sub: 'Integrasi PO prinsipal, pengadaan supplier & Sales/CRM B2B',
    hub_audit_header: 'Audit Log',
    hub_audit_desc: 'Riwayat preflight, aktivasi preset, exit guard & perubahan hak akses.',
    pin_modal_title: 'PIN Divisi',
    pin_modal_lockout: 'Terkunci 30 detik',
    pin_modal_demo_label: 'Mode Standar / Demo aktif:',
    pin_modal_demo_desc: 'PIN default adalah 1234. Dapat diubah per entitas/divisi di menu SuperAdmin.',
    pin_modal_custom_label: 'PIN Kustom Aktif:',
    pin_modal_custom_desc: 'Divisi ini memakai PIN khusus (SHA-256) yang diatur di SuperAdmin.',
    pin_modal_input_label: 'Masukkan PIN Akses',
    pin_modal_cancel: 'Batal',
    pin_modal_unlock: 'Buka Divisi',
    b2b_live_sync: 'LIVE SYNC STORE',
    b2b_workspace_manager: 'Workspace Manager',
    b2b_ask_ai_btn: 'Ask AI',
    b2b_ask_ai_title: 'Ask AI — Kontrol Eksekutif Manager',
    b2b_ask_ai_sub: 'Terkunci eksklusif untuk Manager — terhubung ke KPI lintas-divisi, antrean approval CN/retur, risiko AR-AP, anomali GRN/DO-B2B & Audit Log.',
    b2b_ask_ai_fallback_badge: 'Fallback Lokal: API Key / Layanan AI Belum Aktif',
    b2b_ask_ai_placeholder: 'Tanyakan analisis KPI, approval CN, AR overdue, GRN/DO, atau audit log...',
    b2b_ask_ai_submit: 'Analisis Manager',
    b2b_ask_ai_thinking: 'Menganalisis...',
  },
  en: {
    ...COMMON_TRANSLATIONS.en,
    nav_home: 'Home Portal',
    nav_admin: 'SuperAdmin Console',
    nav_executive: 'Executive & Management',
    nav_finance: 'Finance & Accounting',
    nav_purchasing: 'Purchasing & Procurement',
    nav_pos: 'Point of Sale (POS)',
    nav_warehouse: 'Warehouse & Inventory',
    nav_hr: 'Human Resources (HR)',
    nav_master_data: 'Master Data & Catalog',
    nav_security: 'Security & Audit',
    btn_logout: 'Logout',
    btn_login: 'Sign In',
    btn_ask_ai: 'Ask AI',
    pos_title: 'Point of Sale Terminals',
    pos_online_cashiers: 'Cashiers Online',
    pos_open_shift: 'Open Cashier Shift',
    pos_close_shift: 'Close Shift & Reconcile',
    division_label: 'Division',
    division_locked_tooltip: 'Division Locked • Click Logout to Switch Division',
    lang_switched_id: 'Bahasa diubah ke Bahasa Indonesia (ID)',
    lang_switched_en: 'Language switched to English (EN)',
    'nav.title': 'Pure B2B Distribution',
    'nav.sop': 'SOP',
    'nav.logout': 'Logout',
    'div.manager.title': 'Manager',
    'div.manager.desc': 'Control 5 B2B divisions, Sales/CRM B2B & CN/return approvals',
    'div.hr.title': 'HR',
    'div.hr.desc': 'HR, attendance, shifts & B2B entity payroll',
    'div.warehouse.title': 'Warehouse',
    'div.warehouse.desc': 'Warehouse & DO-B2B, fleet, ePOD & GRN quarantine integration',
    'div.finance.title': 'Finance',
    'div.finance.desc': 'Ledger & GL, AR/AP, and Re-Run GL integration',
    'div.pos.title': 'POS Cashier',
    'div.pos.badge': 'Locked / Inactive',
    'div.pos.on': 'ON',
    'div.pos.rbacLocked': 'Restricted',
    'div.pos.desc': 'Locked/inactive on B2B_NO_POS (no counter & thermal printer control)',
    'div.pos_workspace.title': 'POS Cashier',
    'div.pos_workspace.desc': 'Active POS cashier terminal, barcode scan, counters & thermal receipt (POS: lane)',
    'div.pos_lane.title': 'POS Cashier',
    'div.pos_lane.desc': 'Active retail POS terminal, thermal printer & shift close (POS: lane)',
    'div.retail_manager.desc': 'Executive dashboard, store sales performance & POS monitoring',
    'div.retail_hr.desc': 'HR, attendance, cashier shifts & retail store payroll',
    'div.retail_warehouse.desc': 'Warehouse transfers, SKU stock control & shelf replenishment',
    'div.retail_finance.desc': 'Cash register reports, POS sales journals, AR/AP & P&L',
    'div.retail_purchasing.desc': 'Merchandise procurement, supplier POs & store stock receiving',
    'div.hybrid_manager.desc': 'Cross-unit executive control for retail POS & B2B distribution',
    'div.hybrid_hr.desc': 'HR, attendance, retail cashier shifts & B2B staff payroll',
    'div.hybrid_warehouse.desc': 'Warehouse & DO-B2B, cross-unit inventory & ePOD (B2B: lane)',
    'div.hybrid_finance.desc': 'Consolidated POS & B2B ledger, cashflow, AR/AP & period close',
    'div.hybrid_purchasing.desc': 'Supplier procurement, principal POs & wholesale (B2B: lane)',
    'div.purchasing.title': 'Purchasing',
    'div.purchasing.desc': 'Principal PO integration, supplier procurement & Sales/CRM B2B',
    'action.privacyMode': 'Privacy Mode',
    'action.auditLog': 'Audit Log',
    'pin.title': 'Division PIN',
    'pin.lockout': 'Locked for 30s',
    'manager.askAi': 'Ask AI',
    nav_sop_label: 'SOP',
    nav_sop_title: 'Open Operational SOP Guide Center (Owner, Manager & Divisions)',
    nav_portal_6div: '6-Division Portal',
    nav_back_portal_6div: 'Back to 6-Division Portal',
    nav_portal_ops: 'Portal',
    nav_back_portal_ops: 'Back to Operations Portal',
    hub_privacy_mode: 'Privacy Mode',
    hub_privacy_on: 'Privacy Mode (ON)',
    hub_audit_log: 'Audit Log',
    hub_locked_disabled: 'Locked / Inactive',
    hub_card_manager_title: 'Manager',
    hub_card_manager_sub: 'Control 5 B2B divisions, Sales/CRM B2B & CN/return approvals',
    hub_card_hr_title: 'HR',
    hub_card_hr_sub: 'HR, attendance, shifts & B2B entity payroll',
    hub_card_warehouse_title: 'Warehouse',
    hub_card_warehouse_sub: 'Warehouse & DO-B2B, fleet, ePOD & GRN quarantine integration',
    hub_card_finance_title: 'Finance',
    hub_card_finance_sub: 'Ledger & GL, AR/AP, and Re-Run GL integration',
    hub_card_pos_locked_title: 'POS Cashier',
    hub_card_pos_locked_sub: 'Locked/inactive on B2B_NO_POS (no counter & thermal printer control)',
    hub_card_purchasing_title: 'Purchasing',
    hub_card_purchasing_sub: 'Principal PO integration, supplier procurement & Sales/CRM B2B',
    hub_audit_header: 'Audit Log',
    hub_audit_desc: 'Preflight history, preset activation, exit guard & access control changes.',
    pin_modal_title: 'Division PIN',
    pin_modal_lockout: 'Locked for 30s',
    pin_modal_demo_label: 'Standard / Demo Mode Active:',
    pin_modal_demo_desc: 'Default PIN is 1234. Configurable per entity/division in SuperAdmin.',
    pin_modal_custom_label: 'Custom PIN Active:',
    pin_modal_custom_desc: 'This division uses a custom SHA-256 PIN configured in SuperAdmin.',
    pin_modal_input_label: 'Enter Access PIN',
    pin_modal_cancel: 'Cancel',
    pin_modal_unlock: 'Unlock Division',
    b2b_live_sync: 'LIVE SYNC STORE',
    b2b_workspace_manager: 'Manager Workspace',
    b2b_ask_ai_btn: 'Ask AI',
    b2b_ask_ai_title: 'Ask AI — Executive Manager Control',
    b2b_ask_ai_sub: 'Locked exclusively for Manager — connected to cross-division KPIs, CN/return approvals, AR-AP credit risk, GRN/DO-B2B anomalies & Audit Log.',
    b2b_ask_ai_fallback_badge: 'Local Fallback: API Key / AI Service Inactive',
    b2b_ask_ai_placeholder: 'Ask about KPIs, CN approvals, overdue AR, GRN/DO, or audit trail...',
    b2b_ask_ai_submit: 'Analyze (Manager)',
    b2b_ask_ai_thinking: 'Analyzing...',
  },
};

const HUMANIZE_FALLBACK_MAP_ID: Record<string, string> = {
  'pos.title': 'Terminal Point of Sale',
  'executive.title': 'Eksekutif & Manajemen',
  'finance.title': 'Keuangan & Akuntansi',
  'purchasing.title': 'Pengadaan Barang',
  'warehouse.title': 'Gudang & Inventori',
  'hr.title': 'SDM & Personalia',
  'admin.title': 'Konsol SuperAdmin',
};

function normalizeNonEmptyI18nValue(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return undefined;
  return trimmed;
}

/**
 * Resolves a translation key cleanly using deterministic fallback order:
 * active language -> id -> en -> key (never returns empty string or "undefined").
 */
export function getTranslatedText(
  lang: Language | string | undefined,
  key: string,
  params?: Record<string, any>,
  defaultIdFallback?: string
): string {
  const safeKey = normalizeNonEmptyI18nValue(key) || normalizeNonEmptyI18nValue(defaultIdFallback) || 'text_key';
  const normalizedLang: Language = String(lang || 'id').toLowerCase() === 'en' ? 'en' : 'id';
  const normalizedUnderscoreKey = safeKey.replace(/\./g, '_');

  const candidateActive = normalizeNonEmptyI18nValue(
    APP_TRANSLATIONS[normalizedLang]?.[safeKey] ||
      APP_TRANSLATIONS[normalizedLang]?.[normalizedUnderscoreKey] ||
      COMMON_TRANSLATIONS[normalizedLang]?.[safeKey]
  );

  const candidateIdFallback = normalizeNonEmptyI18nValue(
    APP_TRANSLATIONS.id?.[safeKey] ||
      APP_TRANSLATIONS.id?.[normalizedUnderscoreKey] ||
      COMMON_TRANSLATIONS.id?.[safeKey] ||
      HUMANIZE_FALLBACK_MAP_ID[safeKey] ||
      defaultIdFallback
  );

  const candidateEnFallback = normalizeNonEmptyI18nValue(
    APP_TRANSLATIONS.en?.[safeKey] ||
      APP_TRANSLATIONS.en?.[normalizedUnderscoreKey] ||
      COMMON_TRANSLATIONS.en?.[safeKey]
  );

  // Strict fallback order: active -> id -> en -> key
  let resolved =
    candidateActive ||
    candidateIdFallback ||
    candidateEnFallback ||
    safeKey;

  if (params && typeof params === 'object') {
    Object.keys(params).forEach((pKey) => {
      resolved = resolved.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(params[pKey] ?? ''));
    });
  }

  return normalizeNonEmptyI18nValue(resolved) || safeKey;
}

/**
 * Direct inline bilingual helper with strict fallback chain:
 * active -> id -> en -> key (guarantees non-empty string on reload).
 */
export function resolveI18nPair(
  lang: Language | string | undefined,
  idText: string | undefined,
  enText: string | undefined,
  key: string
): string {
  const normalizedLang: Language = String(lang || 'id').toLowerCase() === 'en' ? 'en' : 'id';
  const cleanId = normalizeNonEmptyI18nValue(idText);
  const cleanEn = normalizeNonEmptyI18nValue(enText);
  const cleanKey = normalizeNonEmptyI18nValue(key) || 'i18n_key';
  if (normalizedLang === 'en') {
    return cleanEn || cleanId || cleanKey;
  }
  return cleanId || cleanEn || cleanKey;
}

export function getDivisionTranslation(
  lang: Language | string | undefined,
  divisionId: string,
  fallback?: Partial<DivisionText>
): DivisionText {
  const normalizedLang: Language = String(lang || 'id').toLowerCase() === 'en' ? 'en' : 'id';
  const activeEntry = DIVISIONS_TRANSLATIONS[normalizedLang]?.[divisionId];
  const idFallbackEntry = DIVISIONS_TRANSLATIONS.id?.[divisionId];
  const enFallbackEntry = DIVISIONS_TRANSLATIONS.en?.[divisionId];

  return {
    id: divisionId,
    code: activeEntry?.code || idFallbackEntry?.code || enFallbackEntry?.code || fallback?.code || '00',
    name:
      normalizeNonEmptyI18nValue(activeEntry?.name) ||
      normalizeNonEmptyI18nValue(idFallbackEntry?.name) ||
      normalizeNonEmptyI18nValue(enFallbackEntry?.name) ||
      normalizeNonEmptyI18nValue(fallback?.name) ||
      divisionId.toUpperCase(),
    sub:
      normalizeNonEmptyI18nValue(activeEntry?.sub) ||
      normalizeNonEmptyI18nValue(idFallbackEntry?.sub) ||
      normalizeNonEmptyI18nValue(enFallbackEntry?.sub) ||
      normalizeNonEmptyI18nValue(fallback?.sub) ||
      'Modul Operasional ERP',
    desc:
      normalizeNonEmptyI18nValue(activeEntry?.desc) ||
      normalizeNonEmptyI18nValue(idFallbackEntry?.desc) ||
      normalizeNonEmptyI18nValue(enFallbackEntry?.desc) ||
      normalizeNonEmptyI18nValue(fallback?.desc) ||
      'Modul operasional terintegrasi JacS ERP.',
  };
}

