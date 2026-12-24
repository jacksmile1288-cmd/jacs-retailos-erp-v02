import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  ShieldCheck,
  Store,
  Printer,
  KeyRound,
  MessageCircle,
  Cloud,
  Copy,
  Check,
  X,
  CheckSquare,
  Square,
  RotateCcw,
  FileText,
  Briefcase,
  Users,
  Warehouse,
  CreditCard,
  Lock,
  ShoppingBag,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { resolveI18nPair } from '../../utils/translations';

export type SopCategoryId =
  | 'all'
  | 'superadmin'
  | 'kasir-pos'
  | 'thermal-label'
  | 'pin-rbac'
  | 'whatsapp-zreport'
  | 'cloud-rilis'
  | 'b2b-manager'
  | 'b2b-hr'
  | 'b2b-warehouse'
  | 'b2b-finance'
  | 'b2b-pos-locked'
  | 'b2b-purchasing';

export type SopTargetRole = 'ALL' | 'OWNER' | 'SUPERVISOR' | 'CASHIER';

export interface OperationalSopEntry {
  id: string;
  code: string;
  categoryId: Exclude<SopCategoryId, 'all'>;
  categoryLabel: string;
  title: string;
  summary: string;
  roles: Array<'OWNER' | 'SUPERVISOR' | 'CASHIER'>;
  modules: string[];
  steps: string[];
  checkpoints: string[];
  keywords: string[];
}

export const SOP_CATEGORIES: Array<{
  id: SopCategoryId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'Semua Fitur', icon: BookOpen },
  { id: 'superadmin', label: 'SuperAdmin', icon: ShieldCheck },
  { id: 'kasir-pos', label: 'Kasir & POS', icon: Store },
  { id: 'thermal-label', label: 'Cetak Thermal & Label Rak', icon: Printer },
  { id: 'pin-rbac', label: 'PIN Supervisor & RBAC', icon: KeyRound },
  { id: 'whatsapp-zreport', label: 'WhatsApp Struk & Z-Report', icon: MessageCircle },
  { id: 'cloud-rilis', label: 'Cloud Sync & Rilis', icon: Cloud },
];

export const OPERATIONAL_SOP_ENTRIES: OperationalSopEntry[] = [
  {
    id: 'sop-sa-profile',
    code: 'SOP-01',
    categoryId: 'superadmin',
    categoryLabel: 'SuperAdmin',
    title: 'Legalitas Usaha, Kop Struk POS & Pengaturan WhatsApp',
    summary:
      'Standar konfigurasi identitas pengembang, profil toko, parameter printer thermal, dan nomor WhatsApp Owner penerima Z-Report pada tab Legalitas Usaha & Kop Struk POS.',
    roles: ['OWNER'],
    modules: ['SuperAdminModule.tsx'],
    steps: [
      'Buka Konsol SuperAdmin → tab Legalitas Usaha & Kop Struk POS, pastikan identitas pengembang tunggal tercatat sebagai Jacs Enterprise.',
      'Lengkapi data profil toko: Nama Toko/Entitas (sesuai legalitas usaha aktif Anda), alamat lengkap, nomor telepon/WhatsApp toko, dan NPWP (opsional jika PKP).',
      'Pilih ukuran kertas printer kasir default (58mm untuk 32 kar/baris atau 80mm untuk 48 kar/baris) dan atur toggle Auto-Print sesuai kebutuhan kasir.',
      'Atur toggle "Tampilkan Tombol Struk WA Otomatis di Layar Sukses POS" serta isi kolom "Nomor WhatsApp Owner (Penerima Z-Report)" dengan format 08xx atau 628xx.',
      'Periksa akurasi tata letak pada panel Live Preview Kop Struk POS, lalu klik "Simpan & Terapkan Profil Entitas Bisnis" agar tersimpan ke localStorage dan Snapshot Cloud.',
    ],
    checkpoints: [
      'Identitas pengembang tunggal: Jacs Enterprise',
      'Profil toko/entitas aktif (alamat, kontak, NPWP) tampil akurat di Live Preview Kop Struk POS',
      'Ukuran kertas 58mm/80mm, toggle Auto-Print, toggle Struk WA Otomatis, dan Nomor WA Owner tersimpan permanen',
    ],
    keywords: [
      'Jacs Enterprise',
      'entitas aktif',
      'legalitas usaha',
      'kop struk',
      'live preview',
      'NPWP',
      '58mm',
      '80mm',
      'Auto-Print',
      'Nomor WhatsApp Owner',
      'Z-Report',
      'SuperAdminModule',
    ],
  },
  {
    id: 'sop-sa-audit',
    code: 'SOP-02',
    categoryId: 'superadmin',
    categoryLabel: 'SuperAdmin',
    title: 'Monitoring Audit Trail & Kebersihan Data Operasional',
    summary:
      'Prosedur pengawasan berkala terhadap seluruh aktivitas sensitif, perubahan konfigurasi sistem, serta tata kelola kuota loket kasir oleh Owner.',
    roles: ['OWNER', 'SUPERVISOR'],
    modules: ['SuperAdminModule.tsx'],
    steps: [
      'Tinjau Audit Trail Log secara berkala (minimal 1x sehari sebelum tutup toko) untuk memantau seluruh aktivitas void nota, hapus item keranjang, diskon manual, buka laci kas, dan perubahan konfigurasi.',
      'Pastikan perubahan profil bisnis, kredensial cloud, serta PIN utama Owner hanya dilakukan melalui akun SuperAdmin / OWNER.',
      'Lakukan ekspor backup JSON secara berkala (mingguan/bulanan) dari menu Pemulihan & Backup sebagai arsip offline toko.',
    ],
    checkpoints: [
      'Audit Trail Log diperiksa rutin setiap akhir hari operasional',
      'Tidak ada anomali void/diskon tanpa otorisasi Supervisor yang sah',
    ],
    keywords: [
      'Audit Trail Log',
      'backup',
      'SuperAdmin',
      'pengawasan',
      'log aktivitas',
      'Owner',
    ],
  },
  {
    id: 'sop-pos-daily',
    code: 'SOP-03',
    categoryId: 'kasir-pos',
    categoryLabel: 'Kasir & POS',
    title: 'Operasional Transaksi POS Harian & Riwayat Transaksi',
    summary:
      'Alur kerja kasir sejak buka shift, pemindaian item, penyelesaian pembayaran hingga penelusuran ulang nota di Riwayat Transaksi.',
    roles: ['CASHIER', 'SUPERVISOR', 'OWNER'],
    modules: ['PosModule.tsx', 'ReceiptModal.tsx', 'SalesHistoryModal.tsx'],
    steps: [
      'Di awal jam kerja, buka shift kasir dan masukkan nominal modal awal laci kasir secara akurat sesuai uang pecahan yang diterima.',
      'Pindai barcode atau cari produk di PosModule, verifikasi kuantitas, satuan (eceran/renceng/doz), dan pilih data pelanggan/member bila tersedia.',
      'Proses pembayaran (Tunai, QRIS, Transfer Bank, Split Payment, atau Tempo) hingga muncul layar sukses transaksi ReceiptModal.',
      'Untuk pengecekan nota terdahulu, cetak ulang struk, atau pengiriman ulang struk WhatsApp, buka menu Riwayat Transaksi (SalesHistoryModal) lalu cari berdasarkan nomor nota atau nama pelanggan.',
    ],
    checkpoints: [
      'Shift kasir dibuka sebelum transaksi pertama dimulai',
      'Metode pembayaran tercatat sesuai dana aktual yang diterima',
      'Nota tersimpan dan dapat diakses kembali lewat Riwayat Transaksi',
    ],
    keywords: [
      'PosModule',
      'ReceiptModal',
      'SalesHistoryModal',
      'kasir',
      'transaksi',
      'riwayat transaksi',
      'buka shift',
      'pembayaran',
      'QRIS',
      'tunai',
    ],
  },
  {
    id: 'sop-pos-close-shift',
    code: 'SOP-04',
    categoryId: 'kasir-pos',
    categoryLabel: 'Kasir & POS',
    title: 'Prosedur Tutup Shift (Rekonsiliasi Laci Kasir)',
    summary:
      'Langkah penutupan shift kasir dengan penghitungan kas fisik laci dan kalkulasi selisih kas (Seimbang, Surplus, atau Shortage) secara otomatis.',
    roles: ['CASHIER', 'SUPERVISOR', 'OWNER'],
    modules: ['CloseShiftModal.tsx', 'ShiftSummaryReceiptModal.tsx'],
    steps: [
      'Pastikan seluruh transaksi antrean selesai diproses sebelum menutup terminal kasir.',
      'Buka menu Tutup Shift / Z-Report (CloseShiftModal atau QuickZReportModal) di layar POS.',
      'Hitung seluruh uang fisik di laci (kertas dan koin) lalu masukkan nilainya ke kolom Saldo Kas Fisik Aktual.',
      'Periksa hasil kalkulasi otomatis selisih kas antara kas fisik aktual dengan kas sistem yang diharapkan (Seimbang, Lebih/Surplus, atau Kurang/Shortage) dan tambahkan catatan bila ada selisih.',
      'Konfirmasi tutup shift agar status shift terkunci menjadi CLOSED, setoran terbukukan ke Finance, dan struk ringkasan (ShiftSummaryReceiptModal) tersedia untuk arsip.',
    ],
    checkpoints: [
      'Saldo Kas Fisik Aktual dihitung fisik tanpa menebak angka sistem',
      'Status shift berubah menjadi CLOSED dan masuk ke riwayat shift',
      'Selisih kas (jika ada) disertai keterangan jelas dan diverifikasi Supervisor',
    ],
    keywords: [
      'tutup shift',
      'CloseShiftModal',
      'ShiftSummaryReceiptModal',
      'Saldo Kas Fisik Aktual',
      'selisih kas',
      'rekonsiliasi',
      'CLOSED',
      'laci kasir',
    ],
  },
  {
    id: 'sop-thermal-receipt',
    code: 'SOP-05',
    categoryId: 'thermal-label',
    categoryLabel: 'Cetak Thermal & Label Rak',
    title: 'Cetak Struk Thermal Presisi (58mm & 80mm)',
    summary:
      'Panduan pencetakan struk kasir melalui printer Bluetooth/USB thermal ukuran 58mm atau 80mm dengan hasil potong bersih tanpa margin kosong.',
    roles: ['CASHIER', 'SUPERVISOR', 'OWNER'],
    modules: ['ReceiptModal.tsx', 'SalesHistoryModal.tsx', 'ThermalReceiptPrintModal.tsx'],
    steps: [
      'Selesaikan transaksi di kasir hingga layar sukses ReceiptModal terbuka.',
      'Pastikan pilihan ukuran kertas (58mm untuk 32 kar/baris atau 80mm untuk 48 kar/baris) serta opsi Auto-Print sudah sesuai dengan printer thermal yang terhubung.',
      'Klik tombol "Cetak Struk" (atau tunggu dialog cetak terbuka otomatis jika Auto-Print aktif) untuk mencetak struk lengkap dengan kop toko, rincian belanja, diskon, PPN, pembayaran, kembalian, dan footer.',
      'Jika pelanggan meminta salinan nota lama, buka Riwayat Transaksi (SalesHistoryModal) lalu klik tombol cetak ulang pada baris nota tersebut.',
    ],
    checkpoints: [
      'Lebar kertas (58mm / 80mm) sesuai roll kertas printer kasir',
      'Hasil cetak tajam dan tidak terpotong di sisi kanan',
      'Cetak ulang dari Riwayat Transaksi berfungsi kapan saja',
    ],
    keywords: [
      'cetak struk',
      'thermal',
      '58mm',
      '80mm',
      'Auto-Print',
      'ReceiptModal',
      'SalesHistoryModal',
      'printer',
      'cetak ulang',
    ],
  },
  {
    id: 'sop-shelf-label',
    code: 'SOP-06',
    categoryId: 'thermal-label',
    categoryLabel: 'Cetak Thermal & Label Rak',
    title: 'Cetak Label Rak & Barcode Produk (60x35mm, 70x40mm, 40x25mm)',
    summary:
      'Prosedur mencetak label harga rak dan barcode SKU secara satuan maupun massal dari menu produk/inventaris.',
    roles: ['SUPERVISOR', 'OWNER', 'CASHIER'],
    modules: ['MasterDataModule.tsx', 'ShelfLabelPrintModal.tsx'],
    steps: [
      'Buka menu Master Data Produk / Inventaris, lalu pilih satu atau beberapa produk yang membutuhkan label harga rak atau stiker barcode.',
      'Klik tombol Cetak Label Rak & Barcode untuk membuka jendela pengaturan cetak label.',
      'Pilih ukuran stiker/label rak yang sesuai dengan kertas label toko: 60x35mm, 70x40mm, atau 40x25mm.',
      'Atur jumlah copy cetak untuk setiap produk sesuai kebutuhan pajangan rak, periksa pratinjau nama produk, harga jual, dan garis barcode, lalu klik Cetak.',
    ],
    checkpoints: [
      'Ukuran label (60x35mm / 70x40mm / 40x25mm) sesuai media kertas',
      'Jumlah copy sesuai kebutuhan rak dan barcode terbaca normal oleh scanner POS',
    ],
    keywords: [
      'label rak',
      'barcode',
      '60x35mm',
      '70x40mm',
      '40x25mm',
      'copy',
      'inventaris',
      'produk',
      'harga rak',
    ],
  },
  {
    id: 'sop-domain-lock',
    code: 'SOP-07',
    categoryId: 'superadmin',
    categoryLabel: 'SuperAdmin',
    title: 'Penguncian Jenis Usaha Utama ke Tipe POS & Override Mode Hybrid Multi-Unit',
    summary:
      'Konfigurasi Jenis Usaha Utama sebagai single source of truth yang mengunci tipe POS, serta tata kelola override hanya melalui sakelar Mode Hybrid Multi-Unit.',
    roles: ['OWNER', 'SUPERVISOR'],
    modules: ['SuperAdminModule.tsx', 'businessDomainConfig.ts', 'terminalConfigUtils.ts'],
    steps: [
      'Buka SuperAdmin → tab Legalitas Usaha untuk melihat Jenis Usaha Utama (contoh: Distributor & Grosir B2B / FMCG).',
      'Sistem secara otomatis mengunci kartu Tipe POS Aktif sesuai jenis usaha (misal: POS_DISTRIBUTOR_B2B) dan menonaktifkan pemilihan tipe retail konvensional tanpa flag hybrid.',
      'Jika entitas bisnis mengoperasikan unit ritel dan distribusi sekaligus dalam 1 badan usaha, aktifkan sakelar "Mode Hybrid Multi-Unit" di Legalitas Usaha dengan otorisasi Owner.',
      'Saat Mode Hybrid aktif, dropdown pilihan tipe POS terbuka secara terkontrol dengan audit log pencatatan alasan perubahan.',
      'Seluruh header dan lencana domain di 11 tab SuperAdmin otomatis tersinkronisasi via resolveDomainPresentation() tanpa kebocoran badge RETAIL_GENERAL statis.',
    ],
    checkpoints: [
      'Single source of truth terkunci ke Jenis Usaha Utama',
      'Perpindahan lintas domain diblokir jika Mode Hybrid Multi-Unit tidak aktif',
      'Badge dan kop dokumen tersinkronisasi bersih tanpa label demo / RETAIL_GENERAL statis',
    ],
    keywords: [
      'Jenis Usaha',
      'Tipe POS',
      'Distributor B2B',
      'Mode Hybrid Multi-Unit',
      'resolveDomainPresentation',
      'SuperAdmin',
      'Lock Domain',
    ],
  },
  {
    id: 'sop-terminal-profile',
    code: 'SOP-08',
    categoryId: 'kasir-pos',
    categoryLabel: 'Kasir & POS',
    title: 'Konfigurasi & Presetting TerminalProfile Loket Kasir (POS-01..0N)',
    summary:
      'Pemetaan kuota loket 1–10 dengan profil lane (B2B_INVOICE, DO_DISPATCH, B2B_CASH), prefix nomor dokumen standar, dan hak izin terminal tanpa mereset override manual.',
    roles: ['OWNER', 'SUPERVISOR', 'CASHIER'],
    modules: ['TerminalProfileEditorPanel.tsx', 'terminalConfigUtils.ts', 'AppContext.tsx'],
    steps: [
      'Buka SuperAdmin → tab Legalitas Usaha atau Jaringan Cabang pada panel "Konfigurasi Profil Terminal Kasir (POS-01..0N)".',
      'Atur kuota loket kasir (1 hingga 10 loket). Sistem akan membangkitkan daftar profil loket secara otomatis tanpa mereset override manual yang telah disimpan sebelumnya.',
      'Pada mode Distributor B2B, sistem menerapkan preset default teroptimasi: POS-01 sebagai B2B_INVOICE (Meja Faktur & Tagihan), POS-02 sebagai DO_DISPATCH (Loket DO Armada Gudang), dan POS-03..0N sebagai B2B_CASH (Loket Kasir Tunai/Campuran).',
      'Periksa prefix nomor dokumen otomatis ({PREFIX}-{TERM}-{YYMMDD}-{SEQ}), contoh: INV-B2B-POS01-261221-0001 dan DO-ARM-POS02-261221-0001.',
      'Setiap loket kasir terikat dengan Device ID fisik (device_id) dan idempotency_key untuk menjamin integritas transaksi offline/online anti-duplikasi.',
    ],
    checkpoints: [
      'Kuota loket 1–10 menghasilkan daftar TerminalProfile sinkron',
      'Perubahan kuota mempertahankan custom label dan override yang sudah ada',
      'Format penomoran dokumen memuat kode terminal dan tanggal YYMMDD',
    ],
    keywords: [
      'TerminalProfile',
      'POS-01',
      'POS-02',
      'B2B_INVOICE',
      'DO_DISPATCH',
      'B2B_CASH',
      'device_id',
      'idempotency_key',
      'doc_prefix',
    ],
  },
  {
    id: 'sop-service-guard',
    code: 'SOP-09',
    categoryId: 'pin-rbac',
    categoryLabel: 'PIN Supervisor & RBAC',
    title: 'Pengamanan Service-Layer Matriks Role × TerminalProfile & Sesi PIN Terverifikasi',
    summary:
      'Perlindungan multi-lapis di tingkat store/service (assertTerminalServicePermission) untuk memvalidasi peran kasir terhadap izin terminal dan menjaga sesi SUPERADMIN dengan proteksi PIN.',
    roles: ['OWNER', 'SUPERVISOR', 'CASHIER'],
    modules: ['rbacPermissions.ts', 'AppContext.tsx', 'PureB2bContext.tsx', 'SuperAdminModule.tsx'],
    steps: [
      'Sistem menerapkan perlindungan di layer logika bisnis (service-layer) melalui fungsi assertTerminalServicePermission(), bukan sekadar menyembunyikan tombol UI.',
      'Terminal berprofil DO_DISPATCH (POS-02) secara permanen diblokir dari menerbitkan faktur kredit komersial, mengedit tier harga, atau memberikan diskon manual di kasir.',
      'Terminal berprofil B2B_CASH (POS-03) hanya diizinkan transaksi kas/tunai langsung dan diblokir dari penerbitan invoice dengan syarat tempo/kredit.',
      'Akses ke konsol SuperAdmin diproteksi oleh modal gerbang PIN SUPERADMIN (diverifikasi server-side melalui env SUPERADMIN_PIN / scrypt hash) dengan timeout sesi dan batas cooldown percobaan salah.',
      'Audit log mencatat setiap penolakan izin terminal (TERMINAL_SERVICE_BLOCKED) dengan konteks lengkap: kode terminal, lane profile, device ID, dan peran pengguna.',
    ],
    checkpoints: [
      'Service-layer guard aktif menolak mutasi terlarang meski tombol dipaksa via developer tools',
      'Gerbang PIN SUPERADMIN memvalidasi kredensial sebelum membuka 11 tab konsol',
      'Sesi terkunci aman saat idle atau tombol "Kunci / Keluar SUPERADMIN" diklik',
    ],
    keywords: [
      'Service-Layer Guard',
      'assertTerminalServicePermission',
      'SUPERADMIN_PIN',
      'Server Hash',
      'DO_DISPATCH Block',
      'B2B_CASH Block',
      'Audit Trail',
    ],
  },
  {
    id: 'sop-branch-device-sync',
    code: 'SOP-10',
    categoryId: 'superadmin',
    categoryLabel: 'SuperAdmin',
    title: 'Sinkronisasi Jaringan Cabang, Binding Device ID & Distribusi Lane Terminal',
    summary:
      'Tata kelola multi-cabang (BR-001..BR-00N) berbasis entitas aktif, ringkasan distribusi lane loket per cabang, dan pemetaan Device ID perangkat kasir.',
    roles: ['OWNER', 'SUPERVISOR'],
    modules: ['JacsBranchManagementTab.tsx', 'terminalConfigUtils.ts', 'SuperAdminModule.tsx'],
    steps: [
      'Buka SuperAdmin → tab Jaringan Cabang untuk memantau status cabang aktif. Cabang default BR-001 secara otomatis mengambil nama entitas bisnis aktif (bukan label demo usang).',
      'Tinjau kartu ringkasan "Distribusi Lane Terminal Aktif" yang menampilkan lencana komposisi loket (misal: B2B_INVOICE × 1, DO_DISPATCH × 1, B2B_CASH × 2).',
      'Periksa status pengikatan perangkat (Device ID Binding) pada setiap loket kasir untuk memastikan terminal beroperasi dari perangkat fisik yang terdaftar.',
      'Saat melakukan sinkronisasi data antar-cabang, setiap antrean payload memuat branch_id, terminal_code, device_id, dan idempotency_key non-blocking.',
      'Gunakan fitur "Export Struktur Cabang" atau integrasikan dengan Cloud Sync untuk backup konfigurasi terminal lintas cabang.',
    ],
    checkpoints: [
      'Cabang BR-001 terikat dengan nama entitas legal aktif',
      'Distribusi lane terminal sinkron dengan pengaturan kuota loket di Legalitas Usaha',
      'Device ID fisik tercatat di setiap payload transaksi dan sinkronisasi cabang',
    ],
    keywords: [
      'Jaringan Cabang',
      'BR-001',
      'Device ID Binding',
      'Lane Distribution',
      'POS-01..0N',
      'terminalConfigUtils',
      'Branch Network',
    ],
  },
  {
    id: 'sop-clean-slate',
    code: 'SOP-11',
    categoryId: 'superadmin',
    categoryLabel: 'SuperAdmin',
    title: 'Clean Slate Produksi, Anti-Dummy Persistence & Purge Jejak Uji Historis',
    summary:
      'Prosedur pembersihan total data demo dan transaksi uji coba, penguncian nol-dummy di layer persistence, pemulihan counter backup, dan pengarsipan jejak audit lama.',
    roles: ['OWNER'],
    modules: ['SuperAdminModule.tsx', 'AppContext.tsx', 'glValidator.ts'],
    steps: [
      'Buka SuperAdmin → tab Data Master & Migrasi atau Status Sistem untuk menjalankan "Inisialisasi Data Bersih Klien Baru" / "Reset Transaksi Demo (Clean Slate)".',
      'Sistem mengeksekusi pembersihan atomik: mengosongkan seluruh sales (0), finance entries (0), jurnal (0), delivery order (0), mutasi stok (0), dan antrean sinkronisasi offline.',
      'Fitur skipAutoSyncOnReset otomatis aktif untuk mencegah sinkronisasi cloud atau reload halaman menyuntikkan kembali seed data demo lama.',
      'Buka peninjau Audit Log di Status Sistem dan klik tombol "Arsipkan / Purge Jejak Uji Lama" untuk menghapus jejak akun uji demo, GATEWAY_OPEN_MODE, dan referensi entitas lama.',
      'Verifikasi bahwa counter verifikasi backup di Status Sistem menampilkan Sales: 0, Finance: 0, Journals: 0, dan nama file backup lokal terikat dengan nama entitas aktif.',
    ],
    checkpoints: [
      'Transaksi, kas, dan jurnal tereset murni ke angka 0',
      'Reload browser dan pull sync tidak memicu re-seed data demo',
      'Log audit terbebas dari jejak nama uji / dummy lama',
    ],
    keywords: [
      'Clean Slate',
      'Anti-Dummy',
      'skipAutoSyncOnReset',
      'Purge Jejak Uji',
      'Backup Counter Reset',
      'Inisialisasi Data Bersih',
      'Zero Dummy',
    ],
  },
  {
    id: 'sop-gl-rerun-validator',
    code: 'SOP-12',
    categoryId: 'superadmin',
    categoryLabel: 'SuperAdmin',
    title: 'Pre-Posting GL Validator & Resolusi Re-Run GL B2B (Zero Dummy Fallback)',
    summary:
      'Standar validasi pra-posting jurnal e-POD ke faktur B2B, penanganan status BLOCKED_COA_MAPPING / PENDING_GL_REVIEW, dan alur perbaikan pemetaan COA secara atomik.',
    roles: ['OWNER', 'SUPERVISOR'],
    modules: ['glValidator.ts', 'B2bGlPrePostingValidatorPanel.tsx', 'MasterDataModule.tsx', 'PureB2bContext.tsx'],
    steps: [
      'Setiap e-POD atau faktur B2B yang dikonfirmasi wajib melalui validator pra-posting validateB2bEpodToInvoiceGl() sebelum dicatat ke Buku Besar.',
      'Validator memeriksa 6 aturan ketat: pelarangan data dummy (COA_DUMMY_FORBIDDEN), penolakan akun header non-leaf (COA_HEADER_NOT_POSTABLE), cek duplikasi idempotensi (GL_DUPLICATE_IDEMPOTENCY), kelengkapan pemetaan akun (COA_MAPPING_MISSING), status periode akuntansi (PERIOD_CLOSED_OR_INVALID), dan keseimbangan Debet = Kredit.',
      'Jika pemetaan COA hilang atau tidak valid, sistem secara tegas menetapkan status BLOCKED_COA_MAPPING dan memasukkannya ke antrean review (dilarang keras fallback diam-diam ke akun dummy demo).',
      'Buka tab Data Master & Migrasi (atau modul Keuangan B2B → GL) pada panel "Validator Pre-Posting & Antrean Re-Run GL B2B" untuk meninjau rincian dokumen yang tertahan.',
      'Pilih akun Debet dan Kredit yang sah dari daftar COA aktif, lalu klik tombol "Jalankan Re-Run GL & Posting". Sistem memvalidasi ulang dan memposting jurnal ke Buku Besar secara atomik dengan jejak re-run lengkap.',
    ],
    checkpoints: [
      'Tidak ada jurnal terposting jika pemetaan COA tidak valid (Zero Fallback Dummy)',
      'Status BLOCKED_COA_MAPPING tertahan transparan dengan daftar isu penyebab',
      'Alur Re-Run GL memvalidasi ulang dan mencatat riwayat pemetaan sebelum & sesudah (reRunHistory)',
    ],
    keywords: [
      'B2B_EPOD_TO_INVOICE_GL',
      'BLOCKED_COA_MAPPING',
      'PENDING_GL_REVIEW',
      'Re-Run GL',
      'COA_DUMMY_FORBIDDEN',
      'COA_HEADER_NOT_POSTABLE',
      'COA_MAPPING_MISSING',
      'Zero Fallback Dummy',
    ],
  },
];

export const B2B_NO_POS_SOP_CATEGORIES: Array<{
  id: SopCategoryId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'Semua 6 Divisi', icon: BookOpen },
  { id: 'b2b-manager', label: 'Manager', icon: Briefcase },
  { id: 'b2b-hr', label: 'HR', icon: Users },
  { id: 'b2b-warehouse', label: 'Warehouse', icon: Warehouse },
  { id: 'b2b-finance', label: 'Finance', icon: CreditCard },
  { id: 'b2b-pos-locked', label: 'POS Kasir (Terkunci)', icon: Lock },
  { id: 'b2b-purchasing', label: 'Purchasing', icon: ShoppingBag },
];

export const B2B_NO_POS_SOP_ENTRIES: OperationalSopEntry[] = [
  {
    id: 'sop-b2b-manager',
    code: 'SOP-B2B-01',
    categoryId: 'b2b-manager',
    categoryLabel: 'Manager (B2B: Manajemen & Executive)',
    title: 'Komando KPI Lintas-Divisi, Approval CN/Retur, Ask AI Manager & Audit Log',
    summary:
      'Standar kendali Manager atas KPI distribusi B2B, otorisasi Credit Note (CN) & override Smart Credit Lock, diagnosa Ask AI khusus Manager, serta pengawasan Audit Log.',
    roles: ['OWNER', 'SUPERVISOR'],
    modules: ['PureDistributionModule.tsx', 'B2bSalesOrderTab.tsx', 'ExecutiveAuditLogTab.tsx'],
    steps: [
      'Masuk ke kartu Manager pada grid 6 divisi (PIN default 1234 atau PIN khusus entitas) untuk membuka workspace Command Center & Sales Order B2B.',
      'Tinjau antrean approval Credit Note (CN)/retur, status Smart Credit Lock outlet, dan KPI lintas-divisi (omzet bersih, piutang aging AR, klaim prinsipal, serta armada aktif).',
      'Gunakan tombol "Ask AI Manager" di dalam workspace Manager untuk analisis KPI lintas-divisi, risiko kredit/aging AR-AP, anomali GRN/DO-B2B, dan Audit Log dengan fallback diagnosa lokal bila API key belum aktif.',
      'Pantau Audit Log untuk memverifikasi seluruh perubahan konfigurasi, verifikasi PIN divisi, serta status Re-Run GL sebelum tutup periode.',
    ],
    checkpoints: [
      'Approval CN/retur dan override Smart Credit Lock tercatat atas otoritas Manager',
      'Ask AI hanya aktif di dalam modul Manager (tersembunyi di navbar umum & divisi non-Manager)',
      'Audit Log menyimpan seluruh peristiwa keamanan dan preflight B2B_NO_POS',
    ],
    keywords: ['Manager', 'Command Center', 'Ask AI', 'Credit Note', 'Smart Credit Lock', 'Audit Log'],
  },
  {
    id: 'sop-b2b-hr',
    code: 'SOP-B2B-02',
    categoryId: 'b2b-hr',
    categoryLabel: 'HR (Karyawan & Presensi)',
    title: 'Operasional HR: Data Karyawan, Presensi, Cuti, BPJS & Penggajian',
    summary:
      'Prosedur pengelolaan data staf gudang/driver/salesman B2B, pencatatan absensi clock-in/clock-out, pengajuan cuti, BPJS, serta sinkronisasi payroll.',
    roles: ['OWNER', 'SUPERVISOR'],
    modules: ['HrModule.tsx'],
    steps: [
      'Buka kartu HR pada grid 6 divisi dan verifikasi PIN akses divisi.',
      'Perbarui data karyawan aktif, jabatan/divisi, dan kepesertaan BPJS Kesehatan/Ketenagakerjaan.',
      'Verifikasi log presensi harian (clock-in/clock-out) serta setujui/tolak pengajuan cuti karyawan sesuai kuota.',
      'Jalankan rekap gaji & insentif salesman B2B lalu sinkronkan beban gaji ke modul Finance.',
    ],
    checkpoints: [
      'Daftar karyawan & status aktif tersinkronisasi dengan divisi B2B',
      'Absensi & persetujuan cuti tervalidasi sebelum proses payroll',
      'Jurnal beban gaji tersinkronisasi ke Finance tanpa duplikasi',
    ],
    keywords: ['HR', 'Karyawan', 'Presensi', 'Cuti', 'BPJS', 'Payroll'],
  },
  {
    id: 'sop-b2b-warehouse',
    code: 'SOP-B2B-03',
    categoryId: 'b2b-warehouse',
    categoryLabel: 'Warehouse (Gudang, DO-B2B & Armada)',
    title: 'Manajemen Batch FEFO, Dispatch DO-B2B, Manifest Armada, e-POD & GRN',
    summary:
      'Alur kerja gudang B2B mencakup kontrol batch FEFO, karantina/Bad Stock, penerbitan DO-B2B & manifest armada, konfirmasi e-POD, serta penerimaan GRN prinsipal.',
    roles: ['SUPERVISOR', 'OWNER'],
    modules: ['B2bWarehouseFleetTab.tsx', 'PureB2bContext.tsx'],
    steps: [
      'Buka kartu Warehouse pada grid 6 divisi untuk masuk ke Gudang FEFO, Dispatch DO-B2B & Armada, serta GRN/Karantina.',
      'Pastikan picking mengikuti urutan FEFO dan segera pisahkan stok rusak atau mendekati kedaluwarsa ke QUARANTINE_WH.',
      'Terbitkan DO-B2B & Manifest Armada dari Sales Order yang telah disetujui, lengkapi plat kendaraan & nama pengemudi.',
      'Saat kiriman tiba di outlet, konfirmasi e-POD (DELIVERED_EPOD) dan validasi GRN saat barang prinsipal masuk gudang.',
    ],
    checkpoints: [
      'Picking selalu mengikuti batch FEFO dengan stok tersedia mencukupi',
      'Setiap DO-B2B keluar terikat ke Manifest Armada dan status e-POD',
      'Anomali selisih GRN atau barang karantina dilaporkan ke Manager & Finance',
    ],
    keywords: ['Warehouse', 'FEFO', 'DO-B2B', 'Armada', 'e-POD', 'GRN', 'Karantina'],
  },
  {
    id: 'sop-b2b-finance',
    code: 'SOP-B2B-04',
    categoryId: 'b2b-finance',
    categoryLabel: 'Finance (Keuangan, AR/AP & Re-Run GL)',
    title: 'Tagihan AR/AP, Rekonsiliasi QRIS/Giro, Credit Note & Validator Re-Run GL B2B',
    summary:
      'Standar penagihan piutang AR, rekonsiliasi pembayaran transfer/giro/QRIS, pengelolaan AP prinsipal, serta resolusi antrean Re-Run GL B2B tanpa fallback dummy.',
    roles: ['SUPERVISOR', 'OWNER'],
    modules: ['B2bBillingQrisGiroTab.tsx', 'B2bFinanceGlTab.tsx', 'glValidator.ts'],
    steps: [
      'Buka kartu Finance pada grid 6 divisi untuk memantau Tagihan AR, Rekonsiliasi QRIS/Giro, Credit Note (CN), Jurnal & Neraca.',
      'Catat pelunasan faktur pelanggan serta verifikasi kliring giro (CLEARED / BOUNCED) secara real-time.',
      'Buka panel Validator Pre-Posting & Re-Run GL B2B apabila ada e-POD/faktur berstatus BLOCKED_COA_MAPPING atau PENDING_GL_REVIEW.',
      'Pilih akun leaf COA Debet/Kredit yang sah lalu klik "Jalankan Re-Run GL & Posting" agar neraca tetap seimbang 100%.',
    ],
    checkpoints: [
      'Piutang overdue dan giro jatuh tempo termonitor untuk Smart Credit Lock',
      'Tidak ada jurnal terposting dengan akun header/dummy (BLOCKED_COA_MAPPING tertahan aman)',
      'Neraca Aset vs Kewajiban + Ekuitas dalam kondisi seimbang',
    ],
    keywords: ['Finance', 'AR', 'AP', 'QRIS', 'Giro', 'Credit Note', 'Re-Run GL', 'COA'],
  },
  {
    id: 'sop-b2b-pos-locked',
    code: 'SOP-B2B-05',
    categoryId: 'b2b-pos-locked',
    categoryLabel: 'POS Kasir (Terkunci / Nonaktif)',
    title: 'Kebijakan Keras B2B_NO_POS: Modul Kasir Retail, Loket POS & Printer Thermal Nonaktif',
    summary:
      'Penegasan regulasi preset B2B_NO_POS (hasPos=false, quotaLoket=0): seluruh fungsi kasir eceran, shift loket POS-01..0N, dan cetak struk thermal 58mm/80mm dikunci penuh.',
    roles: ['OWNER', 'SUPERVISOR'],
    modules: ['WorkspaceHub.tsx', 'preflightEvaluator.ts', 'AppContext.tsx'],
    steps: [
      'Pada preset B2B_NO_POS, parameter sistem terkunci pada hasPos=false dan quotaLoket=0 di namespace jacs_preset_ns_v1_B2B_NO_POS.',
      'Kartu "POS Kasir" pada grid 6 divisi tampil dalam kondisi terkunci/nonaktif dan tidak dapat dibuka oleh peran mana pun.',
      'Seluruh transaksi penjualan hanya diproses melalui alur B2B resmi: Sales Order (SO) → DO-B2B & Armada → e-POD → Faktur AR.',
      'Jika perusahaan membutuhkan kasir eceran, perubahan harus dilakukan melalui SuperAdmin dengan beralih ke preset RETAIL_POS atau HYBRID_CONTROLLED.',
    ],
    checkpoints: [
      'POS Kasir terkunci penuh (hasPos=false, quotaLoket=0)',
      'Tidak ada terminal POS atau kontrol printer thermal aktif di workspace B2B_NO_POS',
      'Namespace RETAIL_POS dan HYBRID_CONTROLLED tetap terisolasi',
    ],
    keywords: ['POS Kasir', 'Terkunci', 'Nonaktif', 'B2B_NO_POS', 'hasPos=false', 'quotaLoket=0'],
  },
  {
    id: 'sop-b2b-purchasing',
    code: 'SOP-B2B-06',
    categoryId: 'b2b-purchasing',
    categoryLabel: 'Purchasing (PO Prinsipal & Sales/CRM B2B)',
    title: 'PO Prinsipal, Pengelolaan Outlet B2B 4-Tier, Sales Order & Klaim Promo',
    summary:
      'Alur pengadaan ke prinsipal (PO Prinsipal & utang AP), pemetaan harga 4-tier outlet B2B, pengajuan Sales Order (SO), serta tracking klaim promo prinsipal.',
    roles: ['SUPERVISOR', 'OWNER'],
    modules: ['B2bProcurementApTab.tsx', 'B2bOutletsHistoryTab.tsx', 'B2bPromoPricingTab.tsx'],
    steps: [
      'Buka kartu Purchasing pada grid 6 divisi untuk mengelola PO Prinsipal, data Outlet B2B, matriks harga 4-tier, dan program Trade Promo.',
      'Buat PO Prinsipal sesuai kebutuhan stok minimum gudang dengan menyertakan perkiraan nomor batch, tanggal kedaluwarsa, dan termin TOP.',
      'Kelola kunjungan salesman, registrasi Outlet B2B (Grosir Besar / Semi-Grosir / Warung / Horeka), dan ajukan Sales Order (SO).',
      'Pantau akrual klaim rebate/promo ke prinsipal agar siap ditagihkan (SIAP_TAGIH → TERKLAIM).',
    ],
    checkpoints: [
      'PO Prinsipal terhubung ke penerimaan GRN gudang & utang AP Finance',
      'Harga jual mengikuti tier resmi Outlet B2B dan kuota promo terpantau',
      'Outlet dengan status LOCKED otomatis tertahan saat pembuatan SO',
    ],
    keywords: ['Purchasing', 'PO Prinsipal', 'Sales/CRM', 'Outlet B2B', 'Sales Order', 'Trade Promo'],
  },
];

const ROLE_LABELS: Record<'OWNER' | 'SUPERVISOR' | 'CASHIER', string> = {
  OWNER: 'Owner / SuperAdmin',
  SUPERVISOR: 'Supervisor / Manager',
  CASHIER: 'Kasir POS',
};

interface OperationalSopGuideProps {
  initialRoleFilter?: SopTargetRole;
  compactHeader?: boolean;
  onCloseModal?: () => void;
}

const B2B_NO_POS_SOP_EN_META: Record<
  string,
  { categoryLabel: string; title: string; summary: string; steps: string[]; checkpoints: string[] }
> = {
  'sop-b2b-manager': {
    categoryLabel: 'Manager (B2B: Management & Executive)',
    title: 'Cross-Division KPI Command, CN/Return Approval, Manager Ask AI & Audit Log',
    summary:
      'Manager control standard for B2B distribution KPIs, Credit Note (CN) & Smart Credit Lock override authorization, Manager-only Ask AI diagnostics, and Audit Log oversight.',
    steps: [
      'Open the Manager card on the 6-division grid (PIN 1234 default or custom entity PIN) to enter the Command Center & Sales/CRM B2B workspace.',
      'Review Credit Note (CN)/return approvals, Smart Credit Lock outlet status, and cross-division KPIs (net revenue, AR aging, principal claims, active fleet).',
      'Use the "Ask AI" button inside the Manager workspace for cross-division KPI diagnostics, AR-AP credit risk, GRN/DO-B2B anomalies, and Audit Log summaries.',
      'Monitor Audit Log events to verify configuration changes, division PIN verifications, and Re-Run GL status before period closing.',
    ],
    checkpoints: [
      'CN/return approvals and Smart Credit Lock overrides are recorded under Manager authority',
      'Ask AI is active exclusively inside the Manager workspace (hidden in general navbar & other divisions)',
      'Audit Log records all security events and B2B_NO_POS preflight checks',
    ],
  },
  'sop-b2b-hr': {
    categoryLabel: 'HR (Employees & Attendance)',
    title: 'HR Operations: Employee Records, Attendance, Leave, BPJS & Payroll',
    summary:
      'Workflow for B2B warehouse/driver/sales staff management, daily clock-in/clock-out attendance, leave approvals, BPJS compliance, and Finance payroll sync.',
    steps: [
      'Open the HR card on the 6-division grid and verify the division access PIN.',
      'Maintain active employee records, roles/divisions, and health/social security registrations.',
      'Verify daily clock-in/clock-out attendance logs and approve or reject employee leave requests.',
      'Run B2B staff & sales incentive payroll calculations and sync payroll expense journals to Finance.',
    ],
    checkpoints: [
      'Employee directory & active status are synced across B2B divisions',
      'Attendance & leave approvals are validated prior to payroll disbursement',
      'Payroll expense journals sync cleanly to Finance without duplication',
    ],
  },
  'sop-b2b-warehouse': {
    categoryLabel: 'Warehouse (FEFO, DO-B2B & Fleet)',
    title: 'FEFO Batch Control, DO-B2B Dispatch, Fleet Manifest, e-POD & Principal GRN',
    summary:
      'B2B warehouse operations covering FEFO batch picking, quarantine/bad-stock isolation, DO-B2B & fleet manifest issuance, e-POD confirmation, and principal GRN validation.',
    steps: [
      'Open the Warehouse card on the 6-division grid to access FEFO Warehouse, DO-B2B & Fleet Dispatch, and GRN/Quarantine.',
      'Ensure picking strictly follows FEFO order and isolate damaged or near-expiry batches to QUARANTINE_WH.',
      'Issue DO-B2B & Fleet Manifest from approved Sales Orders with complete vehicle plate and driver assignment.',
      'Upon outlet arrival, confirm e-POD (DELIVERED_EPOD) and validate incoming principal GRN receipts.',
    ],
    checkpoints: [
      'Picking strictly adheres to FEFO batches with sufficient available stock',
      'Every outbound DO-B2B is bound to a Fleet Manifest and e-POD status',
      'GRN variances or quarantined stock are escalated to Manager & Finance',
    ],
  },
  'sop-b2b-finance': {
    categoryLabel: 'Finance (GL, AR/AP & Re-Run GL)',
    title: 'AR/AP Billing, QRIS/Giro Reconciliation, Credit Notes & B2B Re-Run GL Validator',
    summary:
      'Standards for AR collections, transfer/giro/QRIS reconciliation, principal AP settlement, and resolving blocked B2B GL postings safely without dummy fallbacks.',
    steps: [
      'Open the Finance card on the 6-division grid to monitor AR Billing, QRIS/Giro Reconciliation, Credit Notes (CN), Journals & Balance Sheet.',
      'Record outlet invoice payments and verify giro clearing status (CLEARED / BOUNCED) in real time.',
      'Open Pre-Posting Validator & B2B Re-Run GL whenever e-PODs or invoices show BLOCKED_COA_MAPPING or PENDING_GL_REVIEW.',
      'Select valid leaf Debit/Credit COA accounts and run Re-Run GL & Post to keep ledger balance 100% intact.',
    ],
    checkpoints: [
      'Overdue AR and maturing giros are monitored for Smart Credit Lock',
      'No journal posts to header/dummy accounts (BLOCKED_COA_MAPPING blocks safely)',
      'Assets vs Liabilities + Equity remain strictly balanced',
    ],
  },
  'sop-b2b-pos-locked': {
    categoryLabel: 'POS Cashier (Locked / Inactive)',
    title: 'Hard B2B_NO_POS Policy: Retail Cashier, POS Counters & Thermal Printers Disabled',
    summary:
      'Enforcement of B2B_NO_POS (hasPos=false, quotaLoket=0): all retail cashier shifts, POS-01..0N counters, and 58mm/80mm thermal receipts are strictly locked.',
    steps: [
      'Under B2B_NO_POS, system parameters are locked to hasPos=false and quotaLoket=0 in namespace jacs_preset_ns_v1_B2B_NO_POS.',
      'The "POS Cashier" card on the 6-division grid renders as Locked / Inactive and cannot be opened by any role.',
      'All sales flow strictly through the official B2B pipeline: Sales Order (SO) -> DO-B2B & Fleet -> e-POD -> AR Invoice.',
      'Switching back to retail POS requires an explicit Owner change in SuperAdmin to RETAIL_POS or HYBRID_CONTROLLED.',
    ],
    checkpoints: [
      'POS Cashier is fully locked (hasPos=false, quotaLoket=0)',
      'Zero active POS counters or thermal printer controls on B2B_NO_POS',
      'RETAIL_POS and HYBRID_CONTROLLED namespaces remain strictly isolated',
    ],
  },
  'sop-b2b-purchasing': {
    categoryLabel: 'Purchasing (Principal POs & Sales/CRM B2B)',
    title: 'Principal POs, 4-Tier B2B Outlet Management, Sales Orders & Trade Promo Claims',
    summary:
      'Principal procurement workflow (PO & AP payables), 4-tier B2B outlet pricing, Sales Order creation, and principal trade-promo accrual tracking.',
    steps: [
      'Open the Purchasing card on the 6-division grid to manage Principal POs, B2B Outlets, 4-tier pricing, and Trade Promos.',
      'Create Principal POs with expected batch numbers, expiry dates, and supplier payment terms (TOP).',
      'Manage salesman visits, 4-tier B2B Outlet registration, and Sales Order (SO) submissions.',
      'Track principal rebate/promo accruals until claimable and settled.',
    ],
    checkpoints: [
      'Principal POs link directly to Warehouse GRN receipts and Finance AP payables',
      'Outlet pricing adheres to registered 4-tier B2B matrices and promo quotas',
      'Credit-locked outlets are automatically blocked during SO creation',
    ],
  },
};

export const OperationalSopGuide: React.FC<OperationalSopGuideProps> = ({
  initialRoleFilter = 'ALL',
  compactHeader = false,
  onCloseModal,
}) => {
  const { theme, language, showToast, operationalPresetConfig } = useApp();
  const isB2bNoPos = Boolean(
    operationalPresetConfig?.presetId === 'B2B_NO_POS' && !operationalPresetConfig?.hasPos
  );
  const isEn = language === 'en';
  const activeCategories = useMemo(() => {
    const base = isB2bNoPos ? B2B_NO_POS_SOP_CATEGORIES : SOP_CATEGORIES;
    if (!isEn) return base;
    return base.map((cat) => {
      if (cat.id === 'all') {
        return {
          ...cat,
          label: isB2bNoPos ? 'All 6 Divisions' : 'All Features',
        };
      }
      if (cat.id === 'b2b-pos-locked') {
        return { ...cat, label: 'POS Cashier (Locked / Inactive)' };
      }
      return cat;
    });
  }, [isB2bNoPos, isEn]);

  const activeEntries = useMemo(() => {
    const base = isB2bNoPos ? B2B_NO_POS_SOP_ENTRIES : OPERATIONAL_SOP_ENTRIES;
    if (!isEn) return base;
    return base.map((entry) => {
      const enMeta = B2B_NO_POS_SOP_EN_META[entry.id];
      if (!enMeta) return entry;
      return {
        ...entry,
        categoryLabel: resolveI18nPair(language, entry.categoryLabel, enMeta.categoryLabel, entry.code),
        title: resolveI18nPair(language, entry.title, enMeta.title, entry.code),
        summary: resolveI18nPair(language, entry.summary, enMeta.summary, entry.code),
        steps: enMeta.steps?.length ? enMeta.steps : entry.steps,
        checkpoints: enMeta.checkpoints?.length ? enMeta.checkpoints : entry.checkpoints,
      };
    });
  }, [isB2bNoPos, isEn, language]);
  const isLight = theme === 'light';

  const [selectedCategory, setSelectedCategory] = useState<SopCategoryId>('all');
  const [selectedRole, setSelectedRole] = useState<SopTargetRole>(
    isB2bNoPos && initialRoleFilter === 'CASHIER' ? 'ALL' : initialRoleFilter
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeEntries.filter((entry) => {
      if (selectedCategory !== 'all' && entry.categoryId !== selectedCategory) {
        return false;
      }
      if (selectedRole !== 'ALL' && !entry.roles.includes(selectedRole)) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        entry.code,
        entry.categoryLabel,
        entry.title,
        entry.summary,
        ...entry.modules,
        ...entry.steps,
        ...entry.checkpoints,
        ...entry.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeEntries, selectedCategory, selectedRole, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<SopCategoryId, number> = {
      all: 0,
      superadmin: 0,
      'kasir-pos': 0,
      'thermal-label': 0,
      'pin-rbac': 0,
      'whatsapp-zreport': 0,
      'cloud-rilis': 0,
      'b2b-manager': 0,
      'b2b-hr': 0,
      'b2b-warehouse': 0,
      'b2b-finance': 0,
      'b2b-pos-locked': 0,
      'b2b-purchasing': 0,
    };
    activeEntries.forEach((entry) => {
      if (selectedRole !== 'ALL' && !entry.roles.includes(selectedRole)) return;
      counts.all += 1;
      counts[entry.categoryId] += 1;
    });
    return counts;
  }, [activeEntries, selectedRole]);

  const totalCheckedCount = useMemo(
    () => Object.values(checkedSteps).filter(Boolean).length,
    [checkedSteps]
  );

  const toggleStepCheck = (stepKey: string) => {
    setCheckedSteps((prev) => ({ ...prev, [stepKey]: !prev[stepKey] }));
  };

  const formatEntryAsPlainText = (entry: OperationalSopEntry) => {
    const lines = [
      `${entry.code} — ${entry.title}`,
      `Kategori: ${entry.categoryLabel} | Peran: ${entry.roles.map((r) => ROLE_LABELS[r]).join(', ')}`,
      `Modul: ${entry.modules.join(', ')}`,
      '',
      'Langkah Operasional:',
      ...entry.steps.map((s, idx) => `${idx + 1}. ${s}`),
      '',
      'Checklist Verifikasi:',
      ...entry.checkpoints.map((c) => `- [ ] ${c}`),
    ];
    return lines.join('\n');
  };

  const handleCopyEntry = async (entry: OperationalSopEntry) => {
    try {
      await navigator.clipboard.writeText(formatEntryAsPlainText(entry));
      setCopiedId(entry.id);
      showToast(`${entry.code} (${entry.title}) berhasil disalin ke clipboard.`, 'success');
      window.setTimeout(() => setCopiedId((curr) => (curr === entry.id ? null : curr)), 2200);
    } catch {
      showToast('Gagal menyalin SOP ke clipboard.', 'warning');
    }
  };

  const handleCopyAllFiltered = async () => {
    const header = [
      'PANDUAN SOP OPERASIONAL SETIAP FITUR — JACS RETAILOS ERP ENTERPRISE',
      'Pengembang: Jacs Enterprise',
      `Filter Aktif: ${activeCategories.find((c) => c.id === selectedCategory)?.label || 'Semua Fitur'} | Total Prosedur: ${filteredEntries.length}`,
      '================================================================================',
      '',
    ].join('\n');
    const body = filteredEntries.map(formatEntryAsPlainText).join('\n\n--------------------------------------------------------------------------------\n\n');
    try {
      await navigator.clipboard.writeText(header + body);
      setCopiedId('__ALL__');
      showToast(`${filteredEntries.length} prosedur SOP operasional berhasil disalin.`, 'success');
      window.setTimeout(() => setCopiedId((curr) => (curr === '__ALL__' ? null : curr)), 2200);
    } catch {
      showToast('Gagal menyalin SOP ke clipboard.', 'warning');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5 font-sans">
      {/* Header Utama */}
      <div
        className={`rounded-xl border p-5 ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-900/90 border-slate-800 text-slate-100'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Jacs Enterprise</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? 'Operational Guide Center' : 'Pusat Panduan Operasional'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {activeEntries.length} {isEn ? 'Active Procedures' : 'Prosedur Aktif'}
              </span>
            </div>
            <h2
              className={`${
                compactHeader ? 'text-lg' : 'text-xl'
              } font-bold tracking-tight flex items-center gap-2.5 ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              <BookOpen className="w-5 h-5 text-cyan-500 shrink-0" />
              <span>
                {isB2bNoPos
                  ? isEn
                    ? 'B2B 6-Division Operational SOP Guide'
                    : 'SOP Operasional 6 Divisi B2B_NO_POS'
                  : isEn
                  ? 'Feature Operational SOP Guide'
                  : 'SOP Operasional Setiap Fitur'}
              </span>
            </h2>
            <p className={`text-xs leading-relaxed max-w-3xl ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {isB2bNoPos
                ? isEn
                  ? 'Operational SOP mapped directly to the 6 divisions on B2B_NO_POS (hasPos=false, quotaLoket=0): Manager, HR, Warehouse, Finance, POS Kasir (Locked/Disabled), and Purchasing.'
                  : 'Panduan operasional terstruktur untuk 6 divisi riil pada B2B_NO_POS (hasPos=false, quotaLoket=0): Manager, HR, Warehouse, Finance, POS Kasir (Terkunci/Nonaktif), dan Purchasing.'
                : isEn
                ? 'Structured standard operating guide for Owner, Supervisor, and Cashier — covering SuperAdmin setup, POS transactions, thermal & shelf label printing, RBAC Supervisor PIN, WhatsApp receipts & Z-Report, and cloud sync & production release.'
                : 'Panduan standar operasional terstruktur untuk Owner, Supervisor, dan Kasir — mencakup pengaturan SuperAdmin, transaksi POS, cetak thermal & label rak, PIN otorisasi RBAC, struk & Z-Report WhatsApp, hingga sinkronisasi cloud & rilis produksi.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
            {totalCheckedCount > 0 && (
              <button
                type="button"
                onClick={() => setCheckedSteps({})}
                className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                }`}
                title={isEn ? 'Reset all verification checklists' : 'Reset semua checklist verifikasi'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  {isEn ? `Reset Checks (${totalCheckedCount})` : `Reset Cek (${totalCheckedCount})`}
                </span>
              </button>
            )}
            <button
              type="button"
              id="btn-sop-copy-all"
              onClick={handleCopyAllFiltered}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                copiedId === '__ALL__'
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
              }`}
            >
              {copiedId === '__ALL__' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedId === '__ALL__'
                  ? isEn
                    ? 'Copied'
                    : 'Tersalin'
                  : isEn
                  ? 'Copy SOP'
                  : 'Salin SOP'}
              </span>
            </button>
            <button
              type="button"
              id="btn-sop-print-guide"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isEn ? 'Print SOP' : 'Cetak SOP'}</span>
            </button>
            {onCloseModal && (
              <button
                type="button"
                onClick={onCloseModal}
                className={`p-2 rounded-lg border transition cursor-pointer ${
                  isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                }`}
                aria-label={isEn ? 'Close SOP guide' : 'Tutup panduan SOP'}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Bar Pencarian & Filter Peran */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center gap-3 print:hidden">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="input-sop-keyword-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isB2bNoPos
                  ? isEn
                    ? 'Search B2B 6-division SOP (e.g., Manager, HR, DO-B2B, FEFO, Re-Run GL, Purchasing)...'
                    : 'Cari SOP 6 divisi B2B (misal: Manager, HR, DO-B2B, FEFO, Re-Run GL, PO Prinsipal)...'
                  : isEn
                  ? 'Search SOP keywords (e.g., 58mm, Z-Report, Magic Link, SUPERADMIN_PIN, Void, Supabase, Vercel, 60x35mm)...'
                  : 'Cari kata kunci SOP (misal: 58mm, Z-Report, Magic Link, SUPERADMIN_PIN, Void Nota, Supabase, Vercel, 60x35mm)...'
              }
              className={`w-full pl-10 pr-9 py-2.5 rounded-lg border text-xs outline-none transition ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:border-cyan-500'
                  : 'bg-slate-950 border-slate-800 text-slate-100 focus:border-cyan-400'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label={isEn ? 'Clear SOP search' : 'Hapus pencarian SOP'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Peran (Segmented Control) */}
          <div
            className={`inline-flex items-center p-1 rounded-lg border shrink-0 overflow-x-auto ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
            }`}
            role="group"
            aria-label={isEn ? 'Filter user role' : 'Filter peran pengguna'}
          >
            {(
              isB2bNoPos
                ? ([
                    { id: 'ALL', label: isEn ? 'All Roles' : 'Semua Peran' },
                    { id: 'OWNER', label: 'Owner' },
                    { id: 'SUPERVISOR', label: 'Manager / Divisi' },
                  ] as const)
                : ([
                    { id: 'ALL', label: isEn ? 'All Roles' : 'Semua Peran' },
                    { id: 'OWNER', label: 'Owner' },
                    { id: 'SUPERVISOR', label: 'Supervisor' },
                    { id: 'CASHIER', label: isEn ? 'Cashier' : 'Kasir' },
                  ] as const)
            ).map((roleOpt) => {
              const active = selectedRole === roleOpt.id;
              return (
                <button
                  key={roleOpt.id}
                  type="button"
                  onClick={() => setSelectedRole(roleOpt.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? isLight
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'bg-slate-800 text-white'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {roleOpt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Kategori Fitur / 6 Divisi */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 print:hidden">
          {activeCategories.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.id;
            const count = categoryCounts[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                id={`btn-sop-cat-${cat.id}`}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : isLight
                      ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                      : 'bg-slate-950/60 hover:bg-slate-800 border-slate-800 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{cat.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-cyan-100' : 'text-slate-400'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ringkasan Hasil Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span>
            {resolveI18nPair(language, 'Menampilkan', 'Showing', 'showing')}{' '}
            <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{filteredEntries.length}</strong>{' '}
            {resolveI18nPair(language, 'dari', 'of', 'of')}{' '}
            <span className="font-mono tabular-nums">{activeEntries.length}</span>{' '}
            {resolveI18nPair(language, 'prosedur SOP', 'SOP procedures', 'sop_procedures')}
          </span>
          {searchQuery.trim() && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {resolveI18nPair(language, 'Kata kunci', 'Keyword', 'keyword')}: &ldquo;{searchQuery.trim()}&rdquo;
              </span>
            </>
          )}
        </div>
        {(searchQuery || selectedCategory !== 'all' || selectedRole !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setSelectedRole('ALL');
            }}
            className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
          >
            {resolveI18nPair(language, 'Reset Filter', 'Reset Filter', 'reset_filter')}
          </button>
        )}
      </div>

      {/* Daftar Kartu SOP */}
      {filteredEntries.length === 0 ? (
        <div
          className={`rounded-xl border p-10 text-center space-y-3 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700'
              : 'bg-slate-900/80 border-slate-800 text-slate-300'
          }`}
        >
          <FileText className="w-8 h-8 mx-auto text-slate-400" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {resolveI18nPair(language, 'Tidak ada prosedur SOP yang cocok', 'No matching SOP procedures found', 'no_sop')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {resolveI18nPair(
                language,
                'Coba ubah kata kunci pencarian atau pilih kategori fitur "Semua".',
                'Try changing your search keyword or select "All" category.',
                'no_sop_hint'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setSelectedRole('ALL');
            }}
            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition cursor-pointer"
          >
            {resolveI18nPair(language, 'Tampilkan Semua SOP', 'Show All SOPs', 'show_all_sop')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredEntries.map((entry) => {
            const entryDoneCount = entry.steps.filter((_, i) => checkedSteps[`${entry.id}-${i}`]).length;
            return (
              <article
                key={entry.id}
                id={`card-${entry.id}`}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-900'
                    : 'bg-slate-900/90 border-slate-800 text-slate-100'
                }`}
              >
                <div className="space-y-4">
                  {/* Kicker & Title */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">
                          {entry.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.roles.map((r) => ROLE_LABELS[r]).join(' / ')}</span>
                      </div>
                      <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-white">
                        {entry.title}
                      </h3>
                      <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        {entry.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyEntry(entry)}
                      className={`p-2 rounded-lg border transition cursor-pointer shrink-0 print:hidden ${
                        copiedId === entry.id
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : isLight
                            ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                            : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                      title={`Salin ${entry.code}`}
                      aria-label={`Salin ${entry.title}`}
                    >
                      {copiedId === entry.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* Langkah Operasional */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      <span>{resolveI18nPair(language, 'Langkah Operasional', 'Operational Steps', 'op_steps')}</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {entryDoneCount}/{entry.steps.length} {resolveI18nPair(language, 'selesai', 'done', 'done')}
                      </span>
                    </div>
                    <ol className="space-y-2">
                      {entry.steps.map((step, idx) => {
                        const stepKey = `${entry.id}-${idx}`;
                        const checked = Boolean(checkedSteps[stepKey]);
                        return (
                          <li key={stepKey}>
                            <button
                              type="button"
                              onClick={() => toggleStepCheck(stepKey)}
                              className={`w-full text-left flex items-start gap-2.5 p-2 rounded-lg transition cursor-pointer ${
                                checked
                                  ? isLight
                                    ? 'bg-emerald-50/70 text-slate-500 line-through'
                                    : 'bg-emerald-950/30 text-slate-500 line-through'
                                  : isLight
                                    ? 'hover:bg-slate-50 text-slate-700'
                                    : 'hover:bg-slate-800/60 text-slate-300'
                              }`}
                            >
                              <span className="mt-0.5 shrink-0 text-slate-400">
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 text-emerald-500" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </span>
                              <span className="font-mono text-[11px] tabular-nums font-semibold text-cyan-600 dark:text-cyan-400 mt-0.5 shrink-0">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              <span className="text-xs leading-relaxed">{step}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>

                {/* Titik Verifikasi & Referensi Modul */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    {resolveI18nPair(language, 'Titik Verifikasi Wajib', 'Mandatory Checkpoints', 'checkpoints')}
                  </div>
                  <ul className="space-y-1">
                    {entry.checkpoints.map((cp, cpIdx) => (
                      <li
                        key={cpIdx}
                        className={`text-xs leading-snug flex items-start gap-2 ${
                          isLight ? 'text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold shrink-0">✓</span>
                        <span>{cp}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span>{resolveI18nPair(language, 'Modul:', 'Modules:', 'modules')}</span>
                    {entry.modules.map((mod, mIdx) => (
                      <React.Fragment key={mod}>
                        {mIdx > 0 && <span aria-hidden="true">/</span>}
                        <span>{mod}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
