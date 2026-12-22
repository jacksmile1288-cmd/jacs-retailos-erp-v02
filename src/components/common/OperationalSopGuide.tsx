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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export type SopCategoryId =
  | 'all'
  | 'superadmin'
  | 'kasir-pos'
  | 'thermal-label'
  | 'pin-rbac'
  | 'whatsapp-zreport'
  | 'cloud-rilis';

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

export const OperationalSopGuide: React.FC<OperationalSopGuideProps> = ({
  initialRoleFilter = 'ALL',
  compactHeader = false,
  onCloseModal,
}) => {
  const { theme, language, showToast } = useApp();
  const isLight = theme === 'light';
  const isEn = language === 'en';

  const [selectedCategory, setSelectedCategory] = useState<SopCategoryId>('all');
  const [selectedRole, setSelectedRole] = useState<SopTargetRole>(initialRoleFilter);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return OPERATIONAL_SOP_ENTRIES.filter((entry) => {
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
  }, [selectedCategory, selectedRole, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<SopCategoryId, number> = {
      all: 0,
      superadmin: 0,
      'kasir-pos': 0,
      'thermal-label': 0,
      'pin-rbac': 0,
      'whatsapp-zreport': 0,
      'cloud-rilis': 0,
    };
    OPERATIONAL_SOP_ENTRIES.forEach((entry) => {
      if (selectedRole !== 'ALL' && !entry.roles.includes(selectedRole)) return;
      counts.all += 1;
      counts[entry.categoryId] += 1;
    });
    return counts;
  }, [selectedRole]);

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
      `Filter Aktif: ${SOP_CATEGORIES.find((c) => c.id === selectedCategory)?.label || 'Semua Fitur'} | Total Prosedur: ${filteredEntries.length}`,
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
      showToast('Gagal menyalin daftar SOP ke clipboard.', 'warning');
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
                {OPERATIONAL_SOP_ENTRIES.length} {isEn ? 'Active Procedures' : 'Prosedur Aktif'}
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
              <span>{isEn ? 'Feature Operational SOP Guide' : 'SOP Operasional Setiap Fitur'}</span>
            </h2>
            <p className={`text-xs leading-relaxed max-w-3xl ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {isEn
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
                isEn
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
              [
                { id: 'ALL', label: isEn ? 'All Roles' : 'Semua Peran' },
                { id: 'OWNER', label: 'Owner' },
                { id: 'SUPERVISOR', label: 'Supervisor' },
                { id: 'CASHIER', label: isEn ? 'Cashier' : 'Kasir' },
              ] as const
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

        {/* Tab Kategori Fitur (6 Kelompok Fitur + Semua) */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 print:hidden">
          {SOP_CATEGORIES.map((cat) => {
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
            Menampilkan <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{filteredEntries.length}</strong> dari{' '}
            <span className="font-mono tabular-nums">{OPERATIONAL_SOP_ENTRIES.length}</span> prosedur SOP
          </span>
          {searchQuery.trim() && (
            <>
              <span aria-hidden="true">·</span>
              <span>Kata kunci: &ldquo;{searchQuery.trim()}&rdquo;</span>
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
            Reset Filter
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
              Tidak ada prosedur SOP yang cocok
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Coba ubah kata kunci pencarian atau pilih kategori fitur &ldquo;Semua Fitur&rdquo;.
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
            Tampilkan Semua SOP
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
                      <span>Langkah Operasional</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {entryDoneCount}/{entry.steps.length} selesai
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
                    Titik Verifikasi Wajib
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
                    <span>Modul:</span>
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
