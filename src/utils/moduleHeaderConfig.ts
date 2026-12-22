import {
  BusinessDomainConfig,
  BusinessEntityProfile,
  CanonicalBusinessSector,
} from '../types';
import {
  DomainPresentationInfo,
  getEffectiveBusinessDomainConfig,
  resolveDomainPresentation,
} from './businessDomainConfig';

export type AppLanguage = 'id' | 'en';

export const normalizeAppLanguage = (lang?: string | null): AppLanguage => {
  return String(lang || '').trim().toLowerCase() === 'en' ? 'en' : 'id';
};

export interface LocalizedText {
  id: string;
  en: string;
}

export type StandardBusinessLineId =
  | 'WORKSHOP'
  | 'RETAIL'
  | 'WHOLESALE'
  | 'PHARMACY'
  | 'ELECTRONICS'
  | 'FNB'
  | 'BUILDING'
  | 'FASHION'
  | 'LAUNDRY'
  | 'SALON'
  | 'PET_SHOP'
  | 'COSMETICS'
  | 'ATK';

export type StandardModuleHeaderId =
  | 'executive'
  | 'finance'
  | 'warehouse'
  | 'purchasing'
  | 'hr'
  | 'master-data'
  | 'pos'
  | 'admin';

export interface BusinessLineHeaderProfile {
  id: StandardBusinessLineId;
  lineBadge: LocalizedText;
  lineLabel: LocalizedText;
  badgeClassName: string;
  darkBadgeClassName: string;
  dotClassName: string;
  cockpitTitle: LocalizedText;
  cockpitSubtitle: LocalizedText;
  moduleSubtitles: Record<StandardModuleHeaderId, LocalizedText>;
}

export interface StandardModuleHeaderSpec {
  businessLineId: StandardBusinessLineId;
  language: AppLanguage;
  title: string;
  lineBadge: string;
  lineLabel: string;
  subtitle: string;
  badgeClassName: string;
  darkBadgeClassName: string;
  dotClassName: string;
  cockpitTitle: string;
  cockpitSubtitle: string;
  domainPresentation: DomainPresentationInfo;
}

export interface ModuleHeaderResolveContext {
  businessProfile?: Partial<BusinessEntityProfile> | null;
  businessDomainConfig?: BusinessDomainConfig | null;
  activeSector?: CanonicalBusinessSector | string | null;
  activeBusinessType?: string | null;
  activeSubTabLabel?: string | null;
  language?: string | null;
}

export const STANDARD_MODULE_TITLES: Record<StandardModuleHeaderId, LocalizedText> = {
  executive: {
    id: 'Executive & Management',
    en: 'Executive & Management',
  },
  finance: {
    id: 'Finance & Accounting',
    en: 'Finance & Accounting',
  },
  warehouse: {
    id: 'Warehouse & Inventory',
    en: 'Warehouse & Inventory',
  },
  purchasing: {
    id: 'Purchasing & Pengadaan',
    en: 'Purchasing & Procurement',
  },
  hr: {
    id: 'HR & Manajemen Tim',
    en: 'HR & Workforce Management',
  },
  'master-data': {
    id: 'Master Data Katalog',
    en: 'Master Data Catalog',
  },
  pos: {
    id: 'Terminal Point of Sale',
    en: 'Point of Sale Terminal',
  },
  admin: {
    id: 'SuperAdmin & Konfigurasi',
    en: 'SuperAdmin & Configuration',
  },
};

export const BUSINESS_LINE_HEADER_PROFILES: Record<
  StandardBusinessLineId,
  BusinessLineHeaderProfile
> = {
  WORKSHOP: {
    id: 'WORKSHOP',
    lineBadge: { id: 'BENGKEL & OTOMOTIF', en: 'WORKSHOP & AUTOMOTIVE' },
    lineLabel: { id: 'Bengkel & Otomotif', en: 'Workshop & Automotive' },
    badgeClassName: 'bg-amber-50 text-amber-800 border-amber-200',
    darkBadgeClassName: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dotClassName: 'bg-amber-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Bengkel & Servis',
      en: 'Workshop & Service Operations Cockpit',
    },
    cockpitSubtitle: {
      id: 'Pantauan order servis, suku cadang terlaris, margin bengkel & stok sparepart',
      en: 'Service orders, top-selling spare parts, workshop margin & parts inventory health',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet servis, penjualan sparepart, margin bengkel & kontrol cabang',
        en: 'Service revenue summary, spare parts sales, workshop margins & branch control',
      },
      finance: {
        id: 'Buku besar, arus kas servis & sparepart, faktur tempo dan laporan laba rugi',
        en: 'General ledger, service & parts cashflow, credit invoices and profit & loss',
      },
      warehouse: {
        id: 'Stok suku cadang, oli & fast-moving parts, kartu stok dan audit opname bengkel',
        en: 'Spare parts, lubricants & fast-moving stock ledger, mutations and workshop opname',
      },
      purchasing: {
        id: 'Pengadaan suku cadang & oli ke distributor, penerimaan barang dan histori PO',
        en: 'Spare parts & oil procurement to distributors, goods receipt and PO history',
      },
      hr: {
        id: 'Data mekanik & staf bengkel, absensi shift, jadwal kerja serta slip gaji',
        en: 'Mechanics & workshop staff directory, shift attendance, leave and payroll',
      },
      'master-data': {
        id: 'Katalog jasa servis, suku cadang, konversi satuan & cetak label rak bengkel',
        en: 'Service catalog, spare parts SKU, unit conversions & workshop shelf labels',
      },
      pos: {
        id: 'Kasir servis kendaraan & penjualan sparepart, promo paket serta cetak struk',
        en: 'Vehicle service & spare parts checkout, package promos and thermal receipts',
      },
      admin: {
        id: 'Profil bengkel, kop struk, hak akses peran, printer thermal & sinkronisasi cloud',
        en: 'Workshop profile, receipt header, role permissions, thermal printer & cloud sync',
      },
    },
  },
  RETAIL: {
    id: 'RETAIL',
    lineBadge: { id: 'MINIMARKET & RITEL', en: 'MINIMARKET & RETAIL' },
    lineLabel: { id: 'Minimarket & Ritel', en: 'Minimarket & Retail' },
    badgeClassName: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    darkBadgeClassName: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    dotClassName: 'bg-cyan-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Ritel & Perputaran SKU',
      en: 'Retail Operations & SKU Turnover Cockpit',
    },
    cockpitSubtitle: {
      id: 'Perputaran SKU cepat, nilai aset stok rak, rasio margin & kesehatan kas ritel',
      en: 'Fast-moving SKU turnover, shelf stock valuation, margin ratio & retail cash health',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet ritel, perputaran SKU, margin laba bersih & kontrol gerai',
        en: 'Retail revenue summary, SKU turnover, net profit margin & store control',
      },
      finance: {
        id: 'Buku besar ritel, arus kas harian, rekonsiliasi shift kasir dan laba rugi',
        en: 'Retail general ledger, daily cashflow, cashier shift reconciliation and P&L',
      },
      warehouse: {
        id: 'Kontrol stok rak & gudang, expired FEFO, mutasi barang serta stock opname',
        en: 'Shelf & warehouse stock control, FEFO expiry tracking, mutations and opname',
      },
      purchasing: {
        id: 'Order restock SKU ke pemasok, penerimaan barang (GRN) dan faktur pembelian',
        en: 'SKU restock orders to suppliers, goods receipt (GRN) and purchase invoices',
      },
      hr: {
        id: 'Manajemen staf toko & kasir, absensi shift, cuti serta penggajian bulanan',
        en: 'Store staff & cashier management, shift attendance, leave and monthly payroll',
      },
      'master-data': {
        id: 'Katalog SKU ritel, harga multi-tier, konversi satuan & cetak label harga rak',
        en: 'Retail SKU catalog, multi-tier pricing, unit conversions & shelf price labels',
      },
      pos: {
        id: 'Kasir barcode ritel cepat, promo bundling, pembayaran multi-metode & struk thermal',
        en: 'Fast barcode retail checkout, bundle promos, multi-payment & thermal receipts',
      },
      admin: {
        id: 'Profil toko ritel, kop struk, kontrol peran RBAC, printer & sinkronisasi cloud',
        en: 'Retail store profile, receipt header, RBAC permissions, printer & cloud sync',
      },
    },
  },
  WHOLESALE: {
    id: 'WHOLESALE',
    lineBadge: { id: 'GROSIR & DISTRIBUSI', en: 'WHOLESALE & DISTRIBUTION' },
    lineLabel: { id: 'Grosir & Distribusi', en: 'Wholesale & Distribution' },
    badgeClassName: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    darkBadgeClassName: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    dotClassName: 'bg-indigo-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Grosir & Distribusi B2B',
      en: 'Wholesale & B2B Distribution Cockpit',
    },
    cockpitSubtitle: {
      id: 'Volume penjualan partai, piutang tempo agen, margin karton & perputaran gudang',
      en: 'Bulk order volume, agent credit receivables, carton margin & warehouse turnover',
    },
    moduleSubtitles: {
      executive: {
        id: 'Pantauan omzet partai, piutang pelanggan B2B, margin tier grosir & stok depo',
        en: 'Bulk turnover overview, B2B receivables, wholesale tier margin & depot stock',
      },
      finance: {
        id: 'Arus kas distribusi, penagihan piutang tempo, hutang principal & laba rugi',
        en: 'Distribution cashflow, credit receivables collection, principal AP & P&L',
      },
      warehouse: {
        id: 'Stok karton/dus gudang utama, mutasi pengiriman rute & audit opname',
        en: 'Master carton/box inventory, route dispatch mutations & stock opname audit',
      },
      purchasing: {
        id: 'Pembelian partai ke principal/pabrik, klaim rabat & penerimaan kontainer',
        en: 'Bulk purchasing to principals/factories, rebate claims & container receipts',
      },
      hr: {
        id: 'Manajemen tim sales kanvas, staf gudang, absensi & perhitungan komisi',
        en: 'Field sales team & warehouse crew directory, attendance & commission payroll',
      },
      'master-data': {
        id: 'Katalog grosir multi-satuan (Pcs/Dus/Karton), aturan MOQ & harga bertingkat',
        en: 'Multi-unit wholesale catalog (Pcs/Box/Carton), MOQ rules & tiered pricing',
      },
      pos: {
        id: 'Kasir grosir & faktur B2B, tier harga dus/karton, MOQ serta transaksi tempo',
        en: 'Wholesale & B2B invoicing terminal, carton tier pricing, MOQ & credit sales',
      },
      admin: {
        id: 'Profil depo grosir, kop faktur, hak akses peran, printer & sinkronisasi cloud',
        en: 'Wholesale depot profile, invoice header, role access, printer & cloud sync',
      },
    },
  },
  PHARMACY: {
    id: 'PHARMACY',
    lineBadge: { id: 'APOTEK & KESEHATAN', en: 'PHARMACY & HEALTHCARE' },
    lineLabel: { id: 'Apotek & Kesehatan', en: 'Pharmacy & Healthcare' },
    badgeClassName: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    darkBadgeClassName: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dotClassName: 'bg-emerald-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Apotek, Batch & FEFO',
      en: 'Pharmacy, Batch & FEFO Operations Cockpit',
    },
    cockpitSubtitle: {
      id: 'Monitoring kedaluwarsa batch obat, omzet OTC/alkes, margin & ketersediaan stok',
      en: 'Medicine batch expiry monitoring, OTC & medical supply revenue, margin & stock',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet apotek, obat mendekati expired FEFO, margin & performa gerai',
        en: 'Pharmacy revenue overview, FEFO near-expiry alerts, margins & branch control',
      },
      finance: {
        id: 'Buku besar apotek, arus kas penjualan, hutang PBF dan laporan laba rugi',
        en: 'Pharmacy general ledger, sales cashflow, distributor payables and P&L report',
      },
      warehouse: {
        id: 'Stok obat & alkes, pelacakan batch/FEFO, karantina expired & stock opname',
        en: 'Medicine & medical supply stock, batch/FEFO tracking, quarantine & opname',
      },
      purchasing: {
        id: 'Surat pesanan ke PBF/distributor resmi, verifikasi batch GRN & faktur',
        en: 'Purchase orders to official pharmacy distributors, batch GRN & invoices',
      },
      hr: {
        id: 'Data apoteker & tenaga teknis kefarmasian, jadwal shift, absensi & payroll',
        en: 'Pharmacists & pharmacy technician directory, shift schedules, attendance & pay',
      },
      'master-data': {
        id: 'Katalog obat, suplemen & alkes, konversi box-strip-tablet & label harga',
        en: 'Medicine, supplement & medical supply catalog, box-strip-tablet units & labels',
      },
      pos: {
        id: 'Kasir apotek cepat, cek stok batch FEFO, promo kesehatan & cetak struk',
        en: 'Fast pharmacy checkout, FEFO batch stock check, health promos & receipts',
      },
      admin: {
        id: 'Profil apotek, kop struk, hak akses peran RBAC, printer & sinkronisasi cloud',
        en: 'Pharmacy profile, receipt header, RBAC access control, printer & cloud sync',
      },
    },
  },
  ELECTRONICS: {
    id: 'ELECTRONICS',
    lineBadge: { id: 'ELEKTRONIK & GADGET', en: 'ELECTRONICS & GADGETS' },
    lineLabel: { id: 'Elektronik & Gadget', en: 'Electronics & Gadgets' },
    badgeClassName: 'bg-sky-50 text-sky-800 border-sky-200',
    darkBadgeClassName: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dotClassName: 'bg-sky-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Elektronik & Serial IMEI',
      en: 'Electronics & Serial/IMEI Operations Cockpit',
    },
    cockpitSubtitle: {
      id: 'Penjualan unit gadget & aksesoris, nilai inventori tinggi, margin & garansi',
      en: 'Device & accessory sales, high-value inventory tracking, margins & warranties',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet unit & aksesoris, valuasi stok elektronik, margin & cabang',
        en: 'Device & accessory revenue summary, stock valuation, margin & branch control',
      },
      finance: {
        id: 'Buku besar, arus kas transaksi bernilai tinggi, cicilan/tempo & laba rugi',
        en: 'General ledger, high-value transaction cashflow, installments & P&L reports',
      },
      warehouse: {
        id: 'Kontrol stok unit & aksesoris, pencatatan Serial/IMEI, retur & opname',
        en: 'Device & accessory inventory control, Serial/IMEI logging, returns & opname',
      },
      purchasing: {
        id: 'Pengadaan unit ke distributor resmi, pencatatan SN masuk & faktur PO',
        en: 'Authorized distributor procurement, inbound serial logging & PO invoicing',
      },
      hr: {
        id: 'Manajemen promotor, teknisi & kasir toko, absensi shift & skema insentif',
        en: 'Promoters, technicians & store cashiers, shift attendance & sales incentives',
      },
      'master-data': {
        id: 'Katalog gadget, elektronik & aksesoris, spesifikasi garansi & label barcode',
        en: 'Gadget, electronics & accessories catalog, warranty specs & barcode labels',
      },
      pos: {
        id: 'Kasir elektronik & gadget, input Serial/IMEI garansi, cicilan & cetak nota',
        en: 'Electronics checkout, Serial/IMEI warranty capture, installments & receipts',
      },
      admin: {
        id: 'Profil toko elektronik, kop nota garansi, RBAC, printer & sinkronisasi cloud',
        en: 'Electronics store profile, warranty receipt header, RBAC, printer & cloud sync',
      },
    },
  },
  FNB: {
    id: 'FNB',
    lineBadge: { id: 'KULINER F&B', en: 'CULINARY F&B' },
    lineLabel: { id: 'Kuliner F&B', en: 'Culinary F&B' },
    badgeClassName: 'bg-orange-50 text-orange-800 border-orange-200',
    darkBadgeClassName: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    dotClassName: 'bg-orange-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Kuliner & Food Cost F&B',
      en: 'Culinary Operations & F&B Food Cost Cockpit',
    },
    cockpitSubtitle: {
      id: 'Rasio food cost HPP, menu terlaris, stok bahan baku BOM & performa shift dapur',
      en: 'BOM food cost ratio, top-selling menus, raw ingredients stock & kitchen shifts',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet resto/kafe, rasio food cost HPP, menu terlaris & margin dapur',
        en: 'Restaurant/cafe revenue, BOM food cost ratio, top menus & kitchen margin',
      },
      finance: {
        id: 'Arus kas outlet F&B, rekonsiliasi QRIS/tunai, belanja bahan & laba rugi',
        en: 'F&B outlet cashflow, QRIS/cash reconciliation, ingredient spend & P&L',
      },
      warehouse: {
        id: 'Stok bahan baku dapur, pemotongan otomatis BOM, waste & opname harian',
        en: 'Kitchen raw ingredients stock, automatic BOM deduction, waste & daily opname',
      },
      purchasing: {
        id: 'Belanja bahan segar & kering ke supplier dapur, PO rutin & penerimaan barang',
        en: 'Fresh & dry ingredient procurement to kitchen suppliers, routine PO & GRN',
      },
      hr: {
        id: 'Data kru dapur, barista & pramusaji, jadwal shift, absensi serta payroll',
        en: 'Kitchen crew, baristas & servers directory, shift schedules, attendance & pay',
      },
      'master-data': {
        id: 'Katalog menu jadi, resep BOM bahan baku, topping/varian & kalkulasi HPP',
        en: 'Finished menu catalog, BOM ingredient recipes, toppings/variants & COGS',
      },
      pos: {
        id: 'Kasir F&B Dine-In & Takeaway, manajemen meja, KOT dapur & cetak struk',
        en: 'F&B Dine-In & Takeaway POS, table management, kitchen KOT & thermal receipts',
      },
      admin: {
        id: 'Profil resto/kafe, kop struk dapur & kasir, RBAC, printer & sinkronisasi cloud',
        en: 'Restaurant/cafe profile, kitchen & cashier receipt setup, RBAC & cloud sync',
      },
    },
  },
  BUILDING: {
    id: 'BUILDING',
    lineBadge: { id: 'BAHAN BANGUNAN', en: 'BUILDING MATERIALS' },
    lineLabel: { id: 'Bahan Bangunan', en: 'Building Materials' },
    badgeClassName: 'bg-amber-50 text-amber-800 border-amber-200',
    darkBadgeClassName: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dotClassName: 'bg-amber-600',
    cockpitTitle: {
      id: 'Cockpit Operasional Material & Pengiriman Depo',
      en: 'Building Materials & Depot Fleet Cockpit',
    },
    cockpitSubtitle: {
      id: 'Omzet material curah & proyek, jadwal DO armada, susut muat & piutang kontraktor',
      en: 'Bulk & project material revenue, fleet DO schedule, shrinkage & contractor AR',
    },
    moduleSubtitles: {
      executive: {
        id: 'Pantauan omzet depo material, pengiriman DO armada, piutang proyek & margin',
        en: 'Depot revenue tracking, fleet DO dispatch, project receivables & margins',
      },
      finance: {
        id: 'Buku besar depo, piutang kontraktor/tempo, biaya armada kirim & laba rugi',
        en: 'Depot general ledger, contractor credit AR, delivery fleet costs & P&L',
      },
      warehouse: {
        id: 'Stok material sak/curah m³/Ret, audit susut muatan, mutasi & stock opname',
        en: 'Bagged & bulk m³/load stock, load shrinkage audit, mutations & stock opname',
      },
      purchasing: {
        id: 'Pengadaan semen, besi & material pabrik, PO curah & verifikasi surat jalan',
        en: 'Cement, steel & factory material procurement, bulk PO & delivery verification',
      },
      hr: {
        id: 'Manajemen sopir armada, kuli bongkar & staf depo, absensi shift & upah',
        en: 'Fleet drivers, yard loaders & depot staff management, shift logs & payroll',
      },
      'master-data': {
        id: 'Katalog material bangunan, konversi curah m³/Ret/Sak, dimensi & label harga',
        en: 'Building materials catalog, m³/Load/Bag conversions, dimensions & price labels',
      },
      pos: {
        id: 'Kasir depo bangunan, kalkulator curah/dimensi, surat jalan DO & cetak nota',
        en: 'Building depot POS, bulk/dimension calculator, delivery order & invoice print',
      },
      admin: {
        id: 'Profil depo bangunan, kop nota/DO, RBAC, printer & sinkronisasi cloud',
        en: 'Building depot profile, invoice/DO headers, RBAC, printer & cloud sync',
      },
    },
  },
  FASHION: {
    id: 'FASHION',
    lineBadge: { id: 'FASHION & BUTIK', en: 'FASHION & BOUTIQUE' },
    lineLabel: { id: 'Fashion & Butik', en: 'Fashion & Boutique' },
    badgeClassName: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
    darkBadgeClassName: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    dotClassName: 'bg-fuchsia-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Fashion & Butik',
      en: 'Fashion & Boutique Operations Cockpit',
    },
    cockpitSubtitle: {
      id: 'Sell-through koleksi busana, stok matriks ukuran-warna, margin & performa pramuniaga',
      en: 'Collection sell-through, size-color matrix stock, margin & advisor performance',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet butik, sell-through koleksi, margin artikel & performa gerai',
        en: 'Boutique revenue overview, collection sell-through, margins & store control',
      },
      finance: {
        id: 'Buku besar butik, arus kas penjualan, rekonsiliasi pembayaran & laba rugi',
        en: 'Boutique general ledger, sales cashflow, payment reconciliation & P&L',
      },
      warehouse: {
        id: 'Stok matriks ukuran (S-XXL) & warna, mutasi antar-outlet & audit opname',
        en: 'Size (S-XXL) & color matrix inventory, inter-store transfers & stock opname',
      },
      purchasing: {
        id: 'Order koleksi konveksi/vendor busana, penerimaan artikel & histori PO',
        en: 'Apparel vendor/garment collection orders, article receiving & PO history',
      },
      hr: {
        id: 'Data pramuniaga & staf butik, jadwal shift, absensi serta komisi penjualan',
        en: 'Fashion advisors & boutique staff, shift schedules, attendance & commissions',
      },
      'master-data': {
        id: 'Katalog artikel busana, matriks ukuran-warna, harga koleksi & cetak hangtag',
        en: 'Apparel article catalog, size-color matrix, seasonal pricing & hangtag labels',
      },
      pos: {
        id: 'Kasir fashion & butik, pilih varian ukuran/warna, penukaran & cetak struk',
        en: 'Boutique POS, size/color variant picker, size exchanges & thermal receipts',
      },
      admin: {
        id: 'Profil butik, kop struk & ketentuan tukar, RBAC, printer & sinkronisasi cloud',
        en: 'Boutique profile, exchange receipt terms, RBAC, printer & cloud sync',
      },
    },
  },
  LAUNDRY: {
    id: 'LAUNDRY',
    lineBadge: { id: 'LAUNDRY EXPRESS', en: 'EXPRESS LAUNDRY' },
    lineLabel: { id: 'Laundry Express', en: 'Express Laundry' },
    badgeClassName: 'bg-violet-50 text-violet-800 border-violet-200',
    darkBadgeClassName: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    dotClassName: 'bg-violet-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Laundry & SLA',
      en: 'Laundry Operations & SLA Cockpit',
    },
    cockpitSubtitle: {
      id: 'Status antrean cuci-setrika, kepatuhan SLA pengerjaan, omzet kiloan/satuan & kas',
      en: 'Wash-iron queue status, turnaround SLA compliance, kilo/unit revenue & cash',
    },
    moduleSubtitles: {
      executive: {
        id: 'Pantauan omzet laundry, kepatuhan SLA order, beban mesin & laba bersih',
        en: 'Laundry revenue tracking, order SLA compliance, machine load & net profit',
      },
      finance: {
        id: 'Arus kas nota laundry, pembayaran DP/lunas, biaya deterjen/gas & laba rugi',
        en: 'Laundry receipt cashflow, deposit/paid tracking, detergent/gas costs & P&L',
      },
      warehouse: {
        id: 'Stok bahan habis pakai (deterjen, parfum, plastik packing) & kontrol opname',
        en: 'Consumables inventory (detergent, fragrance, packing bags) & stock opname',
      },
      purchasing: {
        id: 'Pembelian bahan kimia laundry, gas LPG & kemasan ke pemasok rutin',
        en: 'Laundry chemicals, LPG & packaging procurement to regular suppliers',
      },
      hr: {
        id: 'Data operator cuci-setrika & kurir antar-jemput, shift kerja, absensi & gaji',
        en: 'Wash-iron operators & pickup couriers, shift schedules, attendance & payroll',
      },
      'master-data': {
        id: 'Katalog paket laundry kiloan, satuan & express, tarif layanan & SLA estimasi',
        en: 'Kilo, unit & express laundry packages, service rates & SLA turnaround',
      },
      pos: {
        id: 'Kasir penerimaan cucian, timbang kiloan/satuan, status ambil & cetak nota',
        en: 'Laundry drop-off POS, kilo/unit weighing, pickup status & ticket printing',
      },
      admin: {
        id: 'Profil outlet laundry, kop nota pengambilan, RBAC, printer & sinkronisasi cloud',
        en: 'Laundry outlet profile, claim ticket header, RBAC, printer & cloud sync',
      },
    },
  },
  SALON: {
    id: 'SALON',
    lineBadge: { id: 'SALON & BARBERSHOP', en: 'SALON & BARBERSHOP' },
    lineLabel: { id: 'Salon & Barbershop', en: 'Salon & Barbershop' },
    badgeClassName: 'bg-rose-50 text-rose-800 border-rose-200',
    darkBadgeClassName: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dotClassName: 'bg-rose-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Layanan & Antrean Jasa',
      en: 'Salon & Grooming Service Cockpit',
    },
    cockpitSubtitle: {
      id: 'Omzet treatment & grooming, produktivitas stylist/kapster, komisi & retensi pelanggan',
      en: 'Treatment & grooming revenue, stylist productivity, commissions & retention',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet jasa & produk grooming, performa stylist/kapster & margin',
        en: 'Service & grooming product revenue, stylist performance & profit margins',
      },
      finance: {
        id: 'Arus kas layanan harian, perhitungan komisi stylist, beban operasional & laba rugi',
        en: 'Daily service cashflow, stylist commission payouts, operating costs & P&L',
      },
      warehouse: {
        id: 'Stok produk perawatan, pomade & bahan treatment salon serta audit opname',
        en: 'Haircare products, pomade & salon treatment supplies inventory and opname',
      },
      purchasing: {
        id: 'Pengadaan produk perawatan rambut, kosmetik salon & perlengkapan grooming',
        en: 'Haircare, salon supplies & grooming retail inventory procurement',
      },
      hr: {
        id: 'Manajemen stylist/kapster & resepsionis, jadwal shift, absensi & komisi jasa',
        en: 'Stylists, barbers & receptionists directory, shifts, attendance & commissions',
      },
      'master-data': {
        id: 'Katalog layanan haircut, treatment, paket grooming & produk perawatan',
        en: 'Haircut, treatment & grooming package catalog plus retail haircare products',
      },
      pos: {
        id: 'Kasir salon & barbershop, pilih stylist/kapster, paket layanan & cetak struk',
        en: 'Salon & barbershop POS, stylist assignment, service packages & receipts',
      },
      admin: {
        id: 'Profil salon/barbershop, kop struk, RBAC, printer & sinkronisasi cloud',
        en: 'Salon/barbershop profile, receipt header, RBAC, printer & cloud sync',
      },
    },
  },
  PET_SHOP: {
    id: 'PET_SHOP',
    lineBadge: { id: 'PET SHOP', en: 'PET SHOP' },
    lineLabel: { id: 'Pet Shop', en: 'Pet Shop' },
    badgeClassName: 'bg-teal-50 text-teal-800 border-teal-200',
    darkBadgeClassName: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    dotClassName: 'bg-teal-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Pet Shop & Stok Pakan',
      en: 'Pet Shop & Pet Food Stock Cockpit',
    },
    cockpitSubtitle: {
      id: 'Omzet pakan & aksesoris hewan, kontrol expired FEFO, margin & kesehatan stok',
      en: 'Pet food & accessories revenue, FEFO expiry control, margin & stock health',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet pet shop, perputaran stok pakan, margin & performa gerai',
        en: 'Pet shop revenue overview, pet food turnover, margin & store performance',
      },
      finance: {
        id: 'Buku besar, arus kas harian, faktur pemasok pakan & laporan laba rugi',
        en: 'General ledger, daily cashflow, pet food supplier invoices & P&L reports',
      },
      warehouse: {
        id: 'Stok pakan karung/repack & aksesoris, kontrol FEFO & stock opname',
        en: 'Sack/repack pet food & accessories inventory, FEFO tracking & opname',
      },
      purchasing: {
        id: 'Order pakan & perlengkapan hewan ke distributor, GRN & histori PO',
        en: 'Pet food & supplies orders to distributors, goods receipt & PO history',
      },
      hr: {
        id: 'Manajemen staf toko & groomer, jadwal shift, absensi serta penggajian',
        en: 'Store staff & groomer management, shift schedules, attendance & payroll',
      },
      'master-data': {
        id: 'Katalog pakan hewan, konversi karung-repack, aksesoris & cetak label rak',
        en: 'Pet food catalog, sack-to-repack conversion, accessories & shelf labels',
      },
      pos: {
        id: 'Kasir pet shop cepat, scan barcode pakan/repack, promo member & cetak struk',
        en: 'Fast pet shop POS, pet food/repack barcode scan, member promos & receipts',
      },
      admin: {
        id: 'Profil pet shop, kop struk, hak akses peran RBAC, printer & sinkronisasi cloud',
        en: 'Pet shop profile, receipt header, RBAC access control, printer & cloud sync',
      },
    },
  },
  COSMETICS: {
    id: 'COSMETICS',
    lineBadge: { id: 'KOSMETIK & KECANTIKAN', en: 'COSMETICS & BEAUTY' },
    lineLabel: { id: 'Kosmetik & Kecantikan', en: 'Cosmetics & Beauty' },
    badgeClassName: 'bg-pink-50 text-pink-800 border-pink-200',
    darkBadgeClassName: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
    dotClassName: 'bg-pink-500',
    cockpitTitle: {
      id: 'Cockpit Operasional Kosmetik & Skincare',
      en: 'Cosmetics & Skincare Operations Cockpit',
    },
    cockpitSubtitle: {
      id: 'Perputaran produk skincare, kontrol expired FEFO, margin bundling & performa gerai',
      en: 'Skincare product turnover, FEFO expiry control, bundle margin & store KPIs',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet skincare & kosmetik, produk terlaris, FEFO & margin gerai',
        en: 'Skincare & cosmetics revenue, bestsellers, FEFO expiry & store margins',
      },
      finance: {
        id: 'Buku besar, arus kas penjualan, rekonsiliasi pembayaran & laba rugi',
        en: 'General ledger, sales cashflow, payment reconciliation & P&L statements',
      },
      warehouse: {
        id: 'Stok produk & shade skincare, kontrol kedaluwarsa FEFO & audit opname',
        en: 'Skincare & shade stock inventory, FEFO expiry monitoring & stock opname',
      },
      purchasing: {
        id: 'Pengadaan stok ke distributor brand resmi, verifikasi batch & faktur PO',
        en: 'Authorized brand distributor orders, batch verification & PO invoicing',
      },
      hr: {
        id: 'Data beauty advisor & kasir, jadwal shift, absensi serta target insentif',
        en: 'Beauty advisors & cashiers directory, shifts, attendance & incentive targets',
      },
      'master-data': {
        id: 'Katalog kosmetik & skincare, varian shade/ukuran, bundling & label harga',
        en: 'Cosmetics & skincare catalog, shade/size variants, bundles & price labels',
      },
      pos: {
        id: 'Kasir kosmetik cepat, promo paket skincare, member & cetak struk',
        en: 'Fast cosmetics POS, skincare bundle promos, loyalty & thermal receipts',
      },
      admin: {
        id: 'Profil toko kosmetik, kop struk, hak akses peran RBAC, printer & cloud sync',
        en: 'Beauty store profile, receipt header, RBAC access control, printer & cloud sync',
      },
    },
  },
  ATK: {
    id: 'ATK',
    lineBadge: { id: 'TOKO ATK & STATIONERY', en: 'STATIONERY & OFFICE' },
    lineLabel: { id: 'Toko ATK', en: 'Stationery Store' },
    badgeClassName: 'bg-blue-50 text-blue-800 border-blue-200',
    darkBadgeClassName: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    dotClassName: 'bg-blue-500',
    cockpitTitle: {
      id: 'Cockpit Operasional ATK & Perlengkapan Kantor',
      en: 'Stationery & Office Supplies Cockpit',
    },
    cockpitSubtitle: {
      id: 'Perputaran SKU alat tulis, order paket kantor/sekolah, margin & nilai inventori',
      en: 'Stationery SKU turnover, office/school bulk orders, margin & stock valuation',
    },
    moduleSubtitles: {
      executive: {
        id: 'Ringkasan omzet ATK, perputaran SKU satuan/pak, margin & performa gerai',
        en: 'Stationery revenue overview, unit/pack SKU turnover, margin & store KPIs',
      },
      finance: {
        id: 'Buku besar, arus kas harian, piutang instansi/kantor & laporan laba rugi',
        en: 'General ledger, daily cashflow, corporate/school receivables & P&L reports',
      },
      warehouse: {
        id: 'Kontrol stok alat tulis satuan-lusin-dus, mutasi rak & audit opname',
        en: 'Unit-dozen-box stationery inventory, shelf mutations & stock opname',
      },
      purchasing: {
        id: 'Order restock ATK ke distributor, penerimaan barang GRN & histori PO',
        en: 'Stationery restock orders to distributors, goods receipt & PO history',
      },
      hr: {
        id: 'Manajemen staf toko & operator cetak, jadwal shift, absensi serta payroll',
        en: 'Store staff & print operators, shift schedules, attendance & monthly payroll',
      },
      'master-data': {
        id: 'Katalog alat tulis kantor & sekolah, harga satuan/pak & cetak label rak',
        en: 'Office & school stationery catalog, unit/pack pricing & shelf price labels',
      },
      pos: {
        id: 'Kasir ATK cepat, penjualan satuan/lusin, nota instansi & cetak struk',
        en: 'Fast stationery POS, unit/dozen sales, corporate receipts & thermal print',
      },
      admin: {
        id: 'Profil toko ATK, kop struk/nota, hak akses peran RBAC, printer & cloud sync',
        en: 'Stationery store profile, receipt/invoice header, RBAC, printer & cloud sync',
      },
    },
  },
};

const matchExplicitBusinessLine = (rawValue?: string | null): StandardBusinessLineId | null => {
  if (!rawValue) return null;
  const raw = String(rawValue).trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  const lower = raw.toLowerCase();

  if (upper === 'BENGKEL_OTOMOTIF' || upper === 'WORKSHOP') return 'WORKSHOP';
  if (upper === 'ELEKTRONIK_GADGET' || upper === 'ELECTRONICS') return 'ELECTRONICS';
  if (upper === 'TOKO_OBAT_KESEHATAN' || upper === 'PHARMACY' || upper === 'APOTEK_FARMASI') return 'PHARMACY';
  if (
    upper === 'GROSIR_BESAR' ||
    upper === 'GROSIR_KECIL' ||
    upper === 'DEPO_DISTRIBUTOR' ||
    upper === 'DISTRIBUTOR_B2B' ||
    upper === 'WHOLESALE'
  ) {
    return 'WHOLESALE';
  }
  if (upper === 'RESTO_CAFE' || upper === 'FNB' || upper === 'FNB_CULINARY') return 'FNB';
  if (
    upper === 'BAHAN_BANGUNAN_MATERIAL' ||
    upper === 'CONSTRUCTION' ||
    upper === 'BUILDING' ||
    upper === 'BUILDING_BULK'
  ) {
    return 'BUILDING';
  }
  if (upper === 'FASHION_BUTIK' || upper === 'FASHION' || upper === 'FASHION_APPAREL') return 'FASHION';
  if (upper === 'LAUNDRY') return 'LAUNDRY';
  if (upper === 'BARBERSHOP_SALON' || upper === 'SALON' || upper === 'SERVICE') return 'SALON';
  if (upper === 'PET_SHOP') return 'PET_SHOP';
  if (upper === 'TOKO_KOSMETIK_KECANTIKAN') return 'COSMETICS';
  if (upper === 'TOKO_ATK') return 'ATK';

  if (
    lower.includes('bengkel') ||
    lower.includes('otomotif') ||
    lower.includes('workshop') ||
    lower.includes('sparepart')
  ) {
    return 'WORKSHOP';
  }
  if (lower.includes('elektronik') || lower.includes('gadget') || lower.includes('electronics')) {
    return 'ELECTRONICS';
  }
  if (
    lower.includes('apotek') ||
    lower.includes('farmasi') ||
    lower.includes('pharmacy') ||
    lower.includes('obat') ||
    lower.includes('kesehatan')
  ) {
    return 'PHARMACY';
  }
  if (lower.includes('grosir') || lower.includes('distributor') || lower.includes('wholesale')) {
    return 'WHOLESALE';
  }
  if (
    lower.includes('resto') ||
    lower.includes('cafe') ||
    lower.includes('kafe') ||
    lower.includes('f&b') ||
    lower.includes('fnb') ||
    lower.includes('kuliner') ||
    lower.includes('bakery')
  ) {
    return 'FNB';
  }
  if (
    lower.includes('bangunan') ||
    lower.includes('material') ||
    lower.includes('building') ||
    lower.includes('construction') ||
    lower.includes('depo bangunan')
  ) {
    return 'BUILDING';
  }
  if (lower.includes('fashion') || lower.includes('butik') || lower.includes('busana') || lower.includes('apparel')) {
    return 'FASHION';
  }
  if (lower.includes('laundry') || lower.includes('binatu')) {
    return 'LAUNDRY';
  }
  if (lower.includes('salon') || lower.includes('barber') || lower.includes('pangkas')) {
    return 'SALON';
  }
  if (lower.includes('pet shop') || lower.includes('petshop')) {
    return 'PET_SHOP';
  }
  if (lower.includes('kosmetik') || lower.includes('skincare') || lower.includes('kecantikan')) {
    return 'COSMETICS';
  }
  if (lower.includes('alat tulis') || lower.includes('stationery') || /\batk\b/.test(lower)) {
    return 'ATK';
  }

  return null;
};

export const resolveStandardBusinessLineId = (
  context: ModuleHeaderResolveContext
): StandardBusinessLineId => {
  const primaryModel = context.businessDomainConfig?.primaryBusinessModel;

  if (primaryModel && primaryModel !== 'MINIMARKET') {
    const matched = matchExplicitBusinessLine(primaryModel);
    if (matched) return matched;
  }

  const fromActiveType = matchExplicitBusinessLine(context.activeBusinessType);
  if (fromActiveType) return fromActiveType;

  const fromProfileType = matchExplicitBusinessLine(context.businessProfile?.businessType);
  if (fromProfileType) return fromProfileType;

  const fromProfileCategory = matchExplicitBusinessLine(context.businessProfile?.category);
  if (fromProfileCategory) return fromProfileCategory;

  const fromSector = matchExplicitBusinessLine(context.activeSector);
  if (fromSector) return fromSector;

  const fromProfileName = matchExplicitBusinessLine(context.businessProfile?.name);
  if (fromProfileName) return fromProfileName;

  return 'RETAIL';
};

export const resolveBusinessLineHeaderProfile = (
  context: ModuleHeaderResolveContext
): BusinessLineHeaderProfile => {
  const lineId = resolveStandardBusinessLineId(context);
  return BUSINESS_LINE_HEADER_PROFILES[lineId] || BUSINESS_LINE_HEADER_PROFILES.RETAIL;
};

export const resolveModuleHeaderSpec = (
  moduleId: StandardModuleHeaderId,
  context: ModuleHeaderResolveContext
): StandardModuleHeaderSpec => {
  const lang = normalizeAppLanguage(context.language);
  const profile = resolveBusinessLineHeaderProfile(context);
  const effectiveDomain =
    context.businessDomainConfig ||
    getEffectiveBusinessDomainConfig(context.businessProfile);
  const domainPresentation = resolveDomainPresentation(effectiveDomain, lang);

  const title = STANDARD_MODULE_TITLES[moduleId][lang];
  const baseSubtitle = profile.moduleSubtitles[moduleId][lang];
  const cleanTab = String(context.activeSubTabLabel || '').trim();
  const subtitle = cleanTab ? `${cleanTab} · ${baseSubtitle}` : baseSubtitle;

  return {
    businessLineId: profile.id,
    language: lang,
    title,
    lineBadge: domainPresentation.badgeLabel,
    lineLabel: domainPresentation.displayLabel,
    subtitle,
    badgeClassName: domainPresentation.badgeClassName,
    darkBadgeClassName: domainPresentation.darkBadgeClassName,
    dotClassName: domainPresentation.dotClassName,
    cockpitTitle: profile.cockpitTitle[lang],
    cockpitSubtitle: profile.cockpitSubtitle[lang],
    domainPresentation,
  };
};
