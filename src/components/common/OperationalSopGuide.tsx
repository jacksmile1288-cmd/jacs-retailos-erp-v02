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
      'Lengkapi data profil toko: Nama Toko/Entitas (contoh: PT Mitra Niaga Utama), alamat lengkap, nomor telepon/WhatsApp toko, dan NPWP (opsional jika PKP).',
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
      'PT Mitra Niaga Utama',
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
    id: 'sop-rbac-config',
    code: 'SOP-07',
    categoryId: 'pin-rbac',
    categoryLabel: 'PIN Supervisor & RBAC',
    title: 'Pengaturan 4 Tingkat Akses RBAC & Kebijakan PIN Supervisor',
    summary:
      'Kontrol hak akses ketat lintas peran (OWNER, MANAGER, WAREHOUSE, CASHIER) dan aktivasi kebijakan wajib PIN Supervisor di SuperAdmin.',
    roles: ['OWNER', 'SUPERVISOR'],
    modules: ['SuperAdminModule.tsx', 'rbacPermissions.ts'],
    steps: [
      'Buka SuperAdmin → tab Keamanan & RBAC untuk menetapkan PIN Otorisasi Supervisor (default awal: 123456; wajib segera diganti saat mulai beroperasi).',
      'Aktifkan kebijakan wajib PIN Supervisor untuk 4 tindakan kritis: Void Nota, Hapus Item Keranjang, Diskon Manual, dan Buka Laci Kas.',
      'Pastikan peran CASHIER terkunci ketat dari menu SuperAdmin, Keuangan (Finance), Pembelian (Purchasing), dan Executive AI.',
      'Verifikasi bahwa akun CASHIER tidak dapat melihat kolom HPP / Harga Modal, Margin Laba, maupun total nilai aset gudang di seluruh tampilan.',
      'Audit seluruh riwayat persetujuan PIN dan pergantian peran di Audit Trail Log secara berkala.',
    ],
    checkpoints: [
      'PIN Supervisor default 123456 sudah diganti dengan PIN rahasia toko',
      '4 kebijakan wajib PIN (Void Nota, Hapus Item Keranjang, Diskon Manual, Buka Laci Kas) aktif',
      'Peran CASHIER terkunci dari SuperAdmin, Keuangan, Pembelian, Executive AI, HPP/Margin, dan nilai aset gudang',
    ],
    keywords: [
      'RBAC',
      'PIN Supervisor',
      '123456',
      'CASHIER',
      'OWNER',
      'MANAGER',
      'WAREHOUSE',
      'Void Nota',
      'Hapus Item Keranjang',
      'Diskon Manual',
      'Buka Laci Kas',
      'HPP',
      'Margin',
      'Audit Trail Log',
    ],
  },
  {
    id: 'sop-pin-pos',
    code: 'SOP-08',
    categoryId: 'pin-rbac',
    categoryLabel: 'PIN Supervisor & RBAC',
    title: 'Prosedur Input PIN Otorisasi Supervisor di Layar Kasir',
    summary:
      'Tata cara eskalasi persetujuan langsung di terminal POS saat kasir memerlukan tindakan khusus berisiko tinggi.',
    roles: ['CASHIER', 'SUPERVISOR', 'OWNER'],
    modules: ['PosModule.tsx', 'SupervisorPinModal.tsx'],
    steps: [
      'Saat kasir dengan peran CASHIER memicu salah satu aksi terjaga (Void Nota, Hapus Item Keranjang, Diskon Manual, atau Buka Laci Kas), jendela SupervisorPinModal akan muncul otomatis.',
      'Kasir wajib memanggil Supervisor atau Owner ke meja kasir untuk memeriksa alasan tindakan tersebut.',
      'Supervisor/Owner mengetikkan PIN Otorisasi secara langsung di SupervisorPinModal tanpa pernah memberitahukan atau membagikan PIN kepada kasir.',
      'Setelah PIN terverifikasi, aksi dieksekusi dan sistem otomatis mencatat identitas kasir, pemberi otorisasi, waktu, dan jenis aksi ke Audit Trail Log.',
    ],
    checkpoints: [
      'PIN Supervisor tidak pernah dibagikan atau ditempel di meja kasir',
      'Setiap persetujuan PIN tercatat otomatis di Audit Trail Log',
    ],
    keywords: [
      'SupervisorPinModal',
      'PIN Otorisasi',
      'Void Nota',
      'Hapus Item Keranjang',
      'Diskon Manual',
      'Buka Laci Kas',
      'Audit Trail Log',
      'kasir',
      'supervisor',
    ],
  },
  {
    id: 'sop-wa-receipt',
    code: 'SOP-09',
    categoryId: 'whatsapp-zreport',
    categoryLabel: 'WhatsApp Struk & Z-Report',
    title: 'Kirim Struk Digital ke WhatsApp Pelanggan',
    summary:
      'Pengiriman struk belanja digital berformat rapi ke WhatsApp pelanggan langsung setelah transaksi maupun dari Riwayat Transaksi.',
    roles: ['CASHIER', 'SUPERVISOR', 'OWNER'],
    modules: ['ReceiptModal.tsx', 'SalesHistoryModal.tsx', 'whatsappFormatter.ts'],
    steps: [
      'Pada layar sukses transaksi (ReceiptModal) atau tombol WA di Riwayat Transaksi (SalesHistoryModal), periksa kolom nomor HP/WA pelanggan.',
      'Jika pelanggan adalah member terdaftar, nomor HP otomatis terisi; jika pelanggan umum, ketik nomor HP pelanggan (sistem otomatis menormalisasi format 0812... menjadi 62812...).',
      'Klik tombol "Kirim Struk ke WA Pelanggan" untuk membuka WhatsApp dengan isi pesan struk lengkap (nama toko, alamat, nomor nota, rincian item, diskon, PPN, GRAND TOTAL, metode bayar, kembalian, dan footer).',
      'Sebagai alternatif tanpa membuka tab WhatsApp, klik "Salin Teks Struk WA" untuk menyalin format struk ke clipboard.',
    ],
    checkpoints: [
      'Normalisasi otomatis 0812... → 62812... aktif sebelum tautan wa.me dibuka',
      'Rincian item, total, metode bayar, dan footer struk terbaca rapi di WhatsApp',
    ],
    keywords: [
      'WhatsApp',
      'struk digital',
      'WA Pelanggan',
      '0812',
      '62812',
      'Kirim Struk ke WA Pelanggan',
      'Salin Teks Struk WA',
      'ReceiptModal',
      'SalesHistoryModal',
    ],
  },
  {
    id: 'sop-wa-zreport',
    code: 'SOP-10',
    categoryId: 'whatsapp-zreport',
    categoryLabel: 'WhatsApp Struk & Z-Report',
    title: 'Kirim Rekap Tutup Shift (Z-Report) ke WhatsApp Owner',
    summary:
      'Pelaporan otomatis hasil tutup shift kasir, rincian metode bayar, audit kas laci, dan selisih kas ke WhatsApp Owner.',
    roles: ['CASHIER', 'SUPERVISOR', 'OWNER'],
    modules: ['CloseShiftModal.tsx', 'QuickZReportModal.tsx', 'ShiftSummaryReceiptModal.tsx'],
    steps: [
      'Buka layar Tutup Shift / Z-Report di akhir shift kasir dan masukkan Saldo Kas Fisik Aktual di laci agar sistem menghitung selisih kas otomatis.',
      'Periksa kolom Nomor WhatsApp Owner — secara otomatis terisi dari pengaturan SuperAdmin (dapat diisi/diubah sementara langsung di modal bila belum diatur).',
      'Klik tombol utama "Simpan Tutup Shift & Kirim Z-Report ke WA Owner" untuk menyimpan riwayat Z-Report ke state aplikasi & Cloud Sync sekaligus membuka WhatsApp Owner berisi format Z-Report lengkap.',
      'Gunakan tombol "Salin Laporan Z-Report" atau fitur kirim ulang di ShiftSummaryReceiptModal apabila Owner meminta salinan ulang laporan shift.',
    ],
    checkpoints: [
      'Riwayat Z-Report tersimpan di state aplikasi dan ikut tersinkron ke Cloud Sync',
      'Laporan WA Owner memuat total nota sukses/void, item terjual, rincian Tunai/QRIS/Transfer/Tempo, kas fisik, selisih kas, dan catatan otorisasi supervisor',
    ],
    keywords: [
      'Z-Report',
      'WA Owner',
      'WhatsApp Owner',
      'Simpan Tutup Shift & Kirim Z-Report ke WA Owner',
      'Salin Laporan Z-Report',
      'Saldo Kas Fisik Aktual',
      'CloseShiftModal',
      'ShiftSummaryReceiptModal',
    ],
  },
  {
    id: 'sop-cloud-sync',
    code: 'SOP-11',
    categoryId: 'cloud-rilis',
    categoryLabel: 'Cloud Sync & Rilis',
    title: 'Integrasi Cloud Dual-Backend (Supabase + GAS) & Magic Link Auto-Connect',
    summary:
      'Prosedur koneksi sinkronisasi data ke Supabase dan Google Spreadsheet (Google Apps Script) serta onboarding instan perangkat baru via Magic Link.',
    roles: ['OWNER'],
    modules: ['SuperAdminModule.tsx', 'cloudSyncService.ts'],
    steps: [
      'Buka SuperAdmin → tab Integrasi Cloud lalu buka kunci akses kredensial dengan PIN keamanan.',
      'Periksa kredensial Supabase (URL & Anon Key) serta URL Google Apps Script Webhook (Web App URL) dari skrip Code.gs yang sudah di-deploy.',
      'Jalankan "Uji Koneksi & Sync Sekarang" (Push Sync) dan "Pull Sync" untuk memastikan snapshot masuk ke tabel Supabase jacs_erp_snapshots serta membentuk/memperbarui 5 tab Google Spreadsheet: SNAPSHOT_SYSTEM, MASTER_PRODUK, TRANSAKSI_POS, ARUS_KEUANGAN, dan JURNAL_AKUNTANSI.',
      'Untuk menghubungkan perangkat kasir atau akun baru tanpa input kredensial manual, klik "Salin Magic Link Auto-Connect Toko" (?jacs_autoconnect=...) dan buka tautan tersebut di perangkat baru.',
      'Setelah seluruh pengujian sinkronisasi selesai, wajib klik tombol "Kunci Kembali Akses Kunci" agar kredensial cloud tidak terpapar.',
    ],
    checkpoints: [
      'Tabel jacs_erp_snapshots di Supabase menerima snapshot terbaru',
      '5 tab spreadsheet GAS (SNAPSHOT_SYSTEM, MASTER_PRODUK, TRANSAKSI_POS, ARUS_KEUANGAN, JURNAL_AKUNTANSI) terisi rapi',
      'Magic Link (?jacs_autoconnect=...) berhasil auto-connect di perangkat baru',
      'Panel kredensial sudah dikunci kembali dengan "Kunci Kembali Akses Kunci"',
    ],
    keywords: [
      'Supabase',
      'Google Apps Script',
      'GAS',
      'Web App URL',
      'Anon Key',
      'jacs_erp_snapshots',
      'SNAPSHOT_SYSTEM',
      'MASTER_PRODUK',
      'TRANSAKSI_POS',
      'ARUS_KEUANGAN',
      'JURNAL_AKUNTANSI',
      'Uji Koneksi & Sync Sekarang',
      'Pull Sync',
      'Magic Link',
      'jacs_autoconnect',
      'Kunci Kembali Akses Kunci',
    ],
  },
  {
    id: 'sop-release-prod',
    code: 'SOP-12',
    categoryId: 'cloud-rilis',
    categoryLabel: 'Cloud Sync & Rilis',
    title: 'Rilis & Sinkronisasi Produksi (AI Studio → GitHub → Vercel)',
    summary:
      'Standar verifikasi kompilasi dan publikasi pembaruan aplikasi ke repositori GitHub dan hosting produksi Vercel.',
    roles: ['OWNER'],
    modules: ['SuperAdminModule.tsx'],
    steps: [
      'Pastikan seluruh pemeriksaan tipe (tsc --noEmit) lulus tanpa error dan status kompilasi build menunjukkan status Built.',
      'Klik tombol "Publish" di Google AI Studio agar perubahan kode resmi ter-commit ke repositori GitHub (jacksmile1288-cmd/jacs-retailos-erp-v02) dan otomatis memicu deploy produksi di Vercel.',
      'Setelah deploy Vercel selesai, buka tautan produksi pada tab browser baru atau perangkat terpisah untuk menguji login RBAC, transaksi POS, cetak thermal, kirim WhatsApp, dan sinkronisasi cloud.',
    ],
    checkpoints: [
      'Build berstatus Built dan tsc --noEmit lulus tanpa error',
      'Kode masuk ke GitHub jacksmile1288-cmd/jacs-retailos-erp-v02 dan live di Vercel',
      'Pengujian end-to-end di tab/perangkat terpisah berjalan normal',
    ],
    keywords: [
      'Publish',
      'Built',
      'GitHub',
      'jacksmile1288-cmd/jacs-retailos-erp-v02',
      'Vercel',
      'Google AI Studio',
      'rilis',
      'produksi',
      'deploy',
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
                  ? 'Search SOP keywords (e.g., 58mm, Z-Report, Magic Link, 123456, Void, Supabase, Vercel, 60x35mm)...'
                  : 'Cari kata kunci SOP (misal: 58mm, Z-Report, Magic Link, 123456, Void Nota, Supabase, Vercel, 60x35mm)...'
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
