import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Boxes,
  Check,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Copy,
  CreditCard,
  KeyRound,
  Lock,
  MessageCircle,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Square,
  Store,
  Sun,
  Sunset,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { OperationalSopGuide } from '../common/OperationalSopGuide';
import { normalizeIndonesianPhone } from '../../utils/whatsappFormatter';

export type DivisionSopId =
  | 'ALL'
  | 'CASHIER'
  | 'WAREHOUSE'
  | 'PURCHASING'
  | 'FINANCE'
  | 'MANAGER'
  | 'HR'
  | 'OWNER'
  | 'POS_LOCKED';

export interface DivisionSopRecord {
  id: Exclude<DivisionSopId, 'ALL'>;
  code: string;
  name: string;
  shortName: string;
  rbacRole: string;
  icon: React.ComponentType<{ className?: string }>;
  mission: string;
  rbacGuardrail: string;
  coreStandards: string[];
  dailyTasks: {
    awalShift: string[];
    saatOperasional: string[];
    akhirShift: string[];
  };
  complianceKpis: string[];
  keywords: string[];
}

export const DIVISION_SOP_RECORDS: DivisionSopRecord[] = [
  {
    id: 'CASHIER',
    code: 'DIV-01',
    name: 'Divisi Kasir & Frontliner POS',
    shortName: 'Kasir POS',
    rbacRole: 'CASHIER',
    icon: Store,
    mission:
      'Melayani transaksi pelanggan dengan cepat, akurat, ramah, serta menjaga kesesuaian kas fisik laci dan kepatuhan eskalasi PIN Supervisor.',
    rbacGuardrail:
      'Akses dibatasi ketat khusus operasional Kasir POS. Terkunci dari menu SuperAdmin, Keuangan, Pembelian, Executive AI, serta tidak dapat melihat HPP/Margin maupun nilai aset gudang. PIN Supervisor tidak boleh diketahui atau dibagikan ke kasir.',
    coreStandards: [
      'Buka shift kasir sebelum transaksi pertama dengan mencatat Modal Awal Laci sesuai hitungan fisik uang pecahan.',
      'Lakukan pemindaian barcode dan pastikan pilihan satuan jual (PCS / DOZ / RENCENG) serta harga sudah tepat sebelum checkout.',
      'Proses seluruh metode pembayaran (Tunai, QRIS, Transfer Bank, Split Payment, atau Tempo sesuai ketentuan toko) dengan verifikasi bukti bayar non-tunai.',
      'Setiap tindakan Void Nota, Hapus Item Keranjang, Diskon Manual, atau Buka Laci Kas wajib memanggil Supervisor/Owner untuk menginput PIN pada SupervisorPinModal (kasir dilarang meminta/mengetahui PIN).',
      'Cetak struk thermal presisi (58mm atau 80mm sesuai printer terpasang) dan tawarkan pengiriman struk digital via WhatsApp pelanggan (normalisasi otomatis 0812... → 62812...).',
      'Tutup shift pada akhir jam kerja dengan menghitung uang fisik laci secara jujur (Z-Report) dan kirim laporan ke WhatsApp Owner.',
    ],
    dailyTasks: {
      awalShift: [
        'Cek kesiapan perangkat POS, scanner barcode, dan kertas thermal 58mm/80mm.',
        'Hitung uang modal awal laci bersama Supervisor lalu buka shift pada PosModule.',
        'Pastikan status sinkronisasi koneksi cloud aktif sebelum melayani pelanggan.',
      ],
      saatOperasional: [
        'Scan barcode, konfirmasi satuan (PCS/DOZ/RENCENG), dan sebutkan total belanja dengan jelas.',
        'Verifikasi mutasi QRIS/Transfer masuk sebelum menekan Selesai Bayar.',
        'Panggil Supervisor untuk input PIN di SupervisorPinModal bila ada Void, Hapus Item, Diskon Manual, atau Buka Laci.',
        'Cetak struk thermal atau klik Kirim Struk ke WA Pelanggan / Salin Teks Struk WA.',
      ],
      akhirShift: [
        'Pastikan seluruh transaksi antrean selesai dan tidak ada keranjang menggantung.',
        'Buka Tutup Shift / Z-Report, hitung seluruh uang kertas & koin, lalu input Saldo Kas Fisik Aktual.',
        'Klik "Simpan Tutup Shift & Kirim Z-Report ke WA Owner", lalu serahkan setoran kas fisik sesuai berita acara.',
      ],
    },
    complianceKpis: [
      'Selisih kas laci (Cash Variance) akhir shift = Rp 0 (Seimbang / Klop).',
      '100% Void Nota, Hapus Item, Diskon Manual, dan Buka Laci memiliki otorisasi PIN Supervisor tercatat di Audit Trail Log.',
      '100% transaksi diterbitkan struk thermal (58mm/80mm) atau struk digital WhatsApp pelanggan.',
      'Z-Report tutup shift terkirim ke WhatsApp Owner maksimal 15 menit setelah pergantian shift.',
    ],
    keywords: [
      'CASHIER',
      'kasir',
      'POS',
      'PCS',
      'DOZ',
      'RENCENG',
      'QRIS',
      'Tunai',
      'Transfer',
      'Tempo',
      'Void',
      'Hapus Item',
      'Diskon Manual',
      'Buka Laci',
      'SupervisorPinModal',
      '58mm',
      '80mm',
      'WA Pelanggan',
      'Z-Report',
    ],
  },
  {
    id: 'WAREHOUSE',
    code: 'DIV-02',
    name: 'Divisi Gudang, Inventaris & Logistik',
    shortName: 'Gudang & Logistik',
    rbacRole: 'WAREHOUSE',
    icon: Boxes,
    mission:
      'Menjaga akurasi stok fisik terhadap sistem, ketertiban penerimaan barang, rotasi masa kedaluwarsa (FEFO), dan kelengkapan label harga rak.',
    rbacGuardrail:
      'Akses difokuskan pada Dashboard Stok, Master Produk, Penerimaan Barang, Mutasi Gudang, dan Cetak Label Rak. Data sensitif HPP, margin laba, dan kredensial SuperAdmin tetap terisolasi sesuai kebijakan RBAC.',
    coreStandards: [
      'Lakukan penerimaan barang (Goods Receipt) dengan mencocokkan fisik barang, kuantitas, satuan, dan nomor Purchase Order (PO) / surat jalan supplier.',
      'Periksa kondisi kemasan fisik dan tanggal kedaluwarsa (FEFO); segera pisahkan barang rusak atau mendekati kedaluwarsa ke karantina/Bad Stock.',
      'Jalankan mutasi antar-gudang/rak serta Stock Opname berkala agar stok fisik sesuai saldo sistem.',
      'Cetak dan tempel label rak & barcode standar (60x35mm, 70x40mm, atau 40x25mm) dari menu produk/inventaris dengan jumlah copy sesuai pajangan rak.',
      'Laporkan stok kritis (di bawah batas aman) ke Divisi Pembelian/Supervisor tanpa mengakses data rahasia margin/HPP yang dibatasi.',
    ],
    dailyTasks: {
      awalShift: [
        'Tinjau daftar produk stok kritis, barang mendekati kedaluwarsa (H-30/H-7), dan jadwal kedatangan barang PO hari ini.',
        'Periksa kebersihan area rak pajangan dan kesiapan printer label barcode.',
      ],
      saatOperasional: [
        'Terima barang kiriman supplier, cocokkan jumlah & kondisi terhadap PO/surat jalan, lalu catat penerimaan secara real-time.',
        'Lakukan mutasi stok dari gudang belakang ke rak display dan cetak ulang label rak (60x35mm / 70x40mm / 40x25mm) jika ada perubahan harga atau produk baru.',
        'Karantina barang rusak/expired ke pencatatan Bad Stock dan informasikan ke Supervisor.',
      ],
      akhirShift: [
        'Lakukan sampling stock opname cepat untuk item fast-moving dan bernilai tinggi.',
        'Kirim daftar produk stok kritis ke Divisi Pembelian dan pastikan seluruh mutasi hari ini telah tersimpan di sistem.',
      ],
    },
    complianceKpis: [
      'Akurasi kesesuaian stok fisik vs sistem saat Stock Opname ≥ 99%.',
      '0 item kedaluwarsa (expired) lolos di rak display aktif.',
      '100% produk di rak memiliki label harga & barcode terbaca jelas oleh scanner POS.',
      'Seluruh surat jalan & penerimaan barang tercatat di sistem pada hari yang sama.',
    ],
    keywords: [
      'WAREHOUSE',
      'gudang',
      'inventaris',
      'logistik',
      'PO',
      'surat jalan',
      'kedaluwarsa',
      'expired',
      'opname',
      'mutasi',
      'label rak',
      'barcode',
      '60x35mm',
      '70x40mm',
      '40x25mm',
      'stok kritis',
      'HPP',
    ],
  },
  {
    id: 'PURCHASING',
    code: 'DIV-03',
    name: 'Divisi Pembelian & Pengadaan',
    shortName: 'Pembelian (PO)',
    rbacRole: 'WAREHOUSE / MANAGER',
    icon: ShoppingBag,
    mission:
      'Menjamin ketersediaan stok barang dagangan dengan harga beli optimal, jadwal pengiriman tepat waktu, dan dokumen PO yang akuntabel.',
    rbacGuardrail:
      'Penerbitan PO bernilai tinggi wajib melalui alur persetujuan Manajer/Owner (Approval Queue). Pengubahan kredensial cloud dan PIN utama tetap dikunci pada peran OWNER.',
    coreStandards: [
      'Evaluasi laporan reorder point (ROP) dan stok menipis dari Gudang/POS setiap hari sebelum menyusun rencana belanja.',
      'Bandingkan penawaran harga, diskon, dan termin pembayaran lintas mitra (BRAND / MANUFACTURE / SUPLIER) sebelum menerbitkan PO.',
      'Terbitkan Purchase Order (PO) resmi di sistem lengkap dengan kuantitas, satuan beli, harga kesepakatan, dan termin jatuh tempo (TOP).',
      'Pantau status pengiriman supplier secara aktif termasuk penanganan partial delivery atau keterlambatan kirim.',
      'Lakukan rekonsiliasi 3-way matching bersama Gudang dan Finance apabila terdapat selisih harga beli atau kuantitas saat barang tiba.',
    ],
    dailyTasks: {
      awalShift: [
        'Tinjau laporan stok menipis (Reorder Point) dan permintaan barang (Purchase Request) dari Gudang.',
        'Periksa jadwal kedatangan PO aktif hari ini dan follow-up supplier yang melewati estimasi kirim.',
      ],
      saatOperasional: [
        'Lakukan perbandingan harga antar-supplier (BRAND / MANUFACTURE / SUPLIER) untuk mendapatkan harga beli terbaik.',
        'Buat dan ajukan PO resmi di modul Purchasing serta pantau persetujuan jika nilai PO melebihi ambang batas otorisasi.',
        'Koordinasikan koreksi/nota debit jika Gudang melaporkan barang kurang (short delivery) atau rusak saat tiba.',
      ],
      akhirShift: [
        'Perbarui status seluruh PO yang telah diterima penuh atau sebagian (partial delivery).',
        'Serahkan berkas faktur pembelian yang cocok (PO + Surat Jalan + Faktur) ke Divisi Keuangan untuk penjadwalan pembayaran.',
      ],
    },
    complianceKpis: [
      'Tingkat kekosongan stok (Out-of-Stock) pada produk prioritas/fast-moving < 2%.',
      '100% pengadaan barang menggunakan dokumen PO resmi di sistem sebelum barang masuk.',
      'Seluruh selisih harga atau qty saat barang tiba diselesaikan dengan berita acara/nota debit maksimal 1x24 jam.',
    ],
    keywords: [
      'PURCHASING',
      'pembelian',
      'pengadaan',
      'reorder point',
      'stok menipis',
      'BRAND',
      'MANUFACTURE',
      'SUPLIER',
      'Purchase Order',
      'PO',
      'pengiriman',
      'selisih harga',
      'kuantitas',
    ],
  },
  {
    id: 'FINANCE',
    code: 'DIV-04',
    name: 'Divisi Keuangan & Akuntansi',
    shortName: 'Keuangan & Akuntansi',
    rbacRole: 'MANAGER / OWNER',
    icon: CreditCard,
    mission:
      'Memastikan rekonsiliasi kas per shift akurat, pencatatan arus kas & jurnal akuntansi tertib, pembayaran hutang/piutang terkendali, serta laporan laba rugi selalu sinkron dengan Cloud.',
    rbacGuardrail:
      'Data Keuangan & Akuntansi terisolasi penuh dari akun CASHIER dan WAREHOUSE. Setiap penyesuaian selisih kas dan jurnal tercatat otomatis pada Audit Trail Log.',
    coreStandards: [
      'Rekonsiliasi setoran uang tunai fisik per shift kasir terhadap Z-Report sistem dan verifikasi pencatatan selisih laci (Surplus/Shortage).',
      'Catat seluruh arus kas masuk dan keluar operasional (termasuk petty cash dan biaya toko) secara real-time di modul Finance.',
      'Verifikasi keseimbangan jurnal akuntansi (Debit = Kredit) atas transaksi POS, retur, pembelian, dan pengeluaran operasional.',
      'Kelola penagihan piutang pelanggan (AR) dan pelunasan hutang tempo supplier (AP) sebelum tanggal jatuh tempo.',
      'Periksa laporan laba rugi berkala dan pastikan data tersinkronisasi utuh ke 5 tab Google Sheets (SNAPSHOT_SYSTEM, MASTER_PRODUK, TRANSAKSI_POS, ARUS_KEUANGAN, JURNAL_AKUNTANSI).',
    ],
    dailyTasks: {
      awalShift: [
        'Cek saldo kas/bank awal, mutasi masuk QRIS/Transfer hari sebelumnya, serta daftar hutang/piutang jatuh tempo hari ini.',
        'Siapkan dana modal awal laci kasir sesuai catatan serah terima.',
      ],
      saatOperasional: [
        'Catat transaksi pengeluaran kas operasional/petty cash disertai bukti kuitansi sah.',
        'Proses pelunasan faktur hutang supplier (AP) yang telah lolos verifikasi 3-way matching serta pencatatan pelunasan piutang tempo (AR).',
        'Verifikasi setoran shift kasir (pagi/siang) terhadap angka Z-Report dan tindak lanjuti jika terdapat selisih kas (Surplus/Shortage).',
      ],
      akhirShift: [
        'Tinjau kesesuaian jurnal akuntansi harian dan ringkasan Laba Rugi harian.',
        'Pastikan sinkronisasi Cloud aktif sehingga 5 tab Google Sheets (SNAPSHOT_SYSTEM, MASTER_PRODUK, TRANSAKSI_POS, ARUS_KEUANGAN, JURNAL_AKUNTANSI) memuat data penutupan terbaru.',
      ],
    },
    complianceKpis: [
      '100% setoran tunai & non-tunai (QRIS/Transfer) terekonsiliasi terhadap Z-Report setiap hari.',
      'Keseimbangan General Ledger (Debit = Kredit) = 100% tanpa jurnal gantung.',
      '0 denda keterlambatan pembayaran hutang supplier jatuh tempo.',
      'Sinkronisasi 5 tab Google Sheets terverifikasi mutakhir pada akhir hari kerja.',
    ],
    keywords: [
      'FINANCE',
      'keuangan',
      'akuntansi',
      'rekonsiliasi',
      'setoran kas',
      'Surplus',
      'Shortage',
      'arus kas',
      'jurnal',
      'piutang',
      'hutang',
      'laba rugi',
      'Google Sheets',
      'SNAPSHOT_SYSTEM',
      'MASTER_PRODUK',
      'TRANSAKSI_POS',
      'ARUS_KEUANGAN',
      'JURNAL_AKUNTANSI',
    ],
  },
  {
    id: 'MANAGER',
    code: 'DIV-05',
    name: 'Divisi Supervisor / Manajer Operasional',
    shortName: 'Supervisor / Manager',
    rbacRole: 'MANAGER',
    icon: UserCheck,
    mission:
      'Mengendalikan kelancaran operasional harian toko, menjaga integritas otorisasi PIN Supervisor di lapangan, menyelesaikan kendala pelanggan, dan mengaudit kepatuhan SOP seluruh staf.',
    rbacGuardrail:
      'Memiliki akses operasional, persetujuan, dan audit lapangan tanpa kewenangan mengubah kredensial Cloud maupun PIN utama Owner di SuperAdmin. Dilarang keras membagikan PIN Supervisor kepada kasir.',
    coreStandards: [
      'Kontrol pembukaan dan penutupan shift seluruh loket kasir serta verifikasi fisik kas laci saat serah terima.',
      'Lakukan verifikasi langsung dan input PIN Otorisasi Supervisor pada SupervisorPinModal setiap kali kasir membutuhkan Void Nota, Hapus Item Keranjang, Diskon Manual, atau Buka Laci Kas — tanpa pernah memberitahukan PIN kepada kasir.',
      'Tangani komplain pelanggan dan proses persetujuan retur barang/tukar varian sesuai kebijakan toko.',
      'Lakukan pemeriksaan harian Audit Trail Log untuk mendeteksi pola void berulang, diskon tidak wajar, atau selisih kas.',
      'Bagikan dan sosialisasikan SOP divisi kepada karyawan baru maupun dalam briefing rutin agar seluruh staf patuh terhadap standar kerja.',
    ],
    dailyTasks: {
      awalShift: [
        'Pimpin briefing singkat 5 menit: cek kehadiran staf, promo aktif hari ini, dan kesiapan perangkat kasir/gudang.',
        'Verifikasi modal awal laci kasir dan pastikan kebijakan wajib PIN Supervisor aktif.',
      ],
      saatOperasional: [
        'Hadir langsung di meja kasir saat diminta otorisasi PIN pada SupervisorPinModal; cek fisik barang/alasan sebelum menyetujui.',
        'Tangani eskalasi komplain pelanggan, persetujuan retur barang, serta koordinasi pemenuhan rak kosong dengan Gudang.',
        'Pantau trafik antrean kasir dan buka loket cadangan bila terjadi antrean padat.',
      ],
      akhirShift: [
        'Dampingi perhitungan kas fisik laci saat Tutup Shift dan pastikan Z-Report terkirim ke WhatsApp Owner.',
        'Periksa Audit Trail Log harian dan catat evaluasi kepatuhan SOP jika ada temuan untuk dilaporkan ke Owner.',
      ],
    },
    complianceKpis: [
      '100% otorisasi PIN Supervisor diinput langsung oleh Supervisor/Owner (0 kebocoran PIN ke kasir).',
      'Audit Trail Log diperiksa dan ditandatangani secara digital/manual setiap akhir hari operasional.',
      'Seluruh komplain/retur pelanggan terselesaikan sesuai SLA toko pada hari yang sama.',
      'Kepatuhan kehadiran, buka/tutup shift, dan pengiriman Z-Report tim lapangan = 100%.',
    ],
    keywords: [
      'MANAGER',
      'supervisor',
      'manajer operasional',
      'kontrol shift',
      'PIN Otorisasi Supervisor',
      'SupervisorPinModal',
      'komplain',
      'retur',
      'Audit Trail Log',
      'kepatuhan SOP',
    ],
  },
  {
    id: 'HR',
    code: 'DIV-06',
    name: 'Divisi Human Resources & Penggajian',
    shortName: 'HR & Gaji',
    rbacRole: 'MANAGER / OWNER',
    icon: Users,
    mission:
      'Mengelola direktori staf, pencatatan presensi, pengajuan cuti, kalkulasi insentif komisi, serta sinkronisasi rekapitulasi gaji ke modul keuangan.',
    rbacGuardrail:
      'Akses khusus modul HR & Gaji. Dilindungi dari akses kasir lapangan dan staf gudang non-HR.',
    coreStandards: [
      'Catat kehadiran, clock-in, clock-out, dan rekapitulasi lembur karyawan secara akurat.',
      'Proses persetujuan atau penolakan pengajuan cuti dan izin staf.',
      'Sinkronkan rekapitulasi penggajian bulanan dan komponen BPJS ke jurnal Divisi Keuangan.',
    ],
    dailyTasks: {
      awalShift: ['Tinjau absensi staf yang hadir dan verifikasi status clock-in operasional toko.'],
      saatOperasional: ['Proses permohonan cuti / izin dan perbarui data direktori kepegawaian.'],
      akhirShift: ['Rekapitulasi jam kerja & lembur untuk persiapan siklus penggajian bulanan.'],
    },
    complianceKpis: [
      '100% data absensi dan komisi terhitung akurat tanpa selisih.',
      'Sinkronisasi rekap gaji ke jurnal keuangan tepat waktu setiap akhir bulan.',
    ],
    keywords: ['HR', 'SDM', 'Gaji', 'Presensi', 'Cuti', 'Absensi', 'Komisi', 'BPJS'],
  },
  {
    id: 'OWNER',
    code: 'DIV-07',
    name: 'Divisi Owner / Executive',
    shortName: 'Owner / Executive',
    rbacRole: 'OWNER',
    icon: ShieldCheck,
    mission:
      'Menetapkan arah kebijakan harga, promo, dan tata kelola sistem, mengamankan infrastruktur Dual-Backend Cloud & RBAC, serta mengawasi rilis pembaruan produksi.',
    rbacGuardrail:
      'Pemegang otoritas tertinggi (OWNER / SuperAdmin) atas PIN utama, kredensial Supabase & Google Apps Script, profil toko, serta rilis produksi. Wajib mengunci kembali panel kredensial Cloud setelah selesai melakukan pengaturan.',
    coreStandards: [
      'Tetapkan kebijakan harga jual, margin minimum, serta program promo musiman/cuci gudang berdasarkan analisis omzet dan laporan cabang.',
      'Evaluasi performa omzet, margin laba, arus kas, dan laporan Z-Report harian yang masuk ke WhatsApp Owner.',
      'Amankan PIN utama Owner, PIN Supervisor, serta kredensial Dual-Backend Cloud (Supabase URL/Anon Key + Google Apps Script Web App URL) dan selalu klik "Kunci Kembali Akses Kunci" setelah verifikasi.',
      'Distribusikan "Magic Link Auto-Connect Toko" (?jacs_autoconnect=...) secara terkendali hanya kepada perangkat/akun resmi toko agar onboarding berjalan otomatis tanpa mengetik kredensial manual.',
      'Pastikan setiap pembaruan aplikasi lulus pemeriksaan tipe (tsc --noEmit) dan berstatus Built sebelum menekan Publish di Google AI Studio ke GitHub (jacksmile1288-cmd/jacs-retailos-erp-v02) dan Vercel.',
    ],
    dailyTasks: {
      awalShift: [
        'Tinjau ringkasan omzet, saldo kas likuid, margin cabang, dan antrean persetujuan (Approval Queue) di Exc Manager.',
        'Pastikan status sinkronisasi Dual-Backend (Supabase + Google Apps Script) dalam kondisi sehat.',
      ],
      saatOperasional: [
        'Review usulan promo, penyesuaian harga jual, atau PO bernilai besar yang memerlukan persetujuan Direksi/Owner.',
        'Gunakan "Salin Magic Link Auto-Connect Toko" (?jacs_autoconnect=...) bila ada penambahan perangkat kasir/staf baru, lalu pastikan akses kunci Cloud dikunci kembali.',
      ],
      akhirShift: [
        'Verifikasi rekap Z-Report tutup shift yang diterima di WhatsApp Owner dan bandingkan dengan catatan Audit Trail Log.',
        'Saat merilis pembaruan sistem: cek status Built, klik Publish ke GitHub (jacksmile1288-cmd/jacs-retailos-erp-v02) & Vercel, lalu lakukan uji coba di tab/perangkat terpisah.',
      ],
    },
    complianceKpis: [
      'Identitas entitas toko aktif (nama toko, alamat, NPWP, dan rekening resmi) tampil konsisten pada seluruh struk & dokumen.',
      'Panel kredensial Dual-Backend Cloud selalu dalam status terkunci saat tidak digunakan.',
      '100% rilis pembaruan ke GitHub & Vercel lulus tsc --noEmit, berstatus Built, dan diuji di perangkat terpisah.',
      'Audit margin, omzet, dan Z-Report harian ditinjau konsisten setiap hari.',
    ],
    keywords: [
      'OWNER',
      'executive',
      'harga',
      'promo',
      'omzet',
      'margin',
      'PIN utama',
      'Dual-Backend',
      'Supabase',
      'GAS',
      'Magic Link Auto-Connect Toko',
      'jacs_autoconnect',
      'Publish',
      'GitHub',
      'jacksmile1288-cmd/jacs-retailos-erp-v02',
      'Vercel',
      'Built',
      'Profil Toko',
    ],
  },
];

function openWhatsAppShareUrl(message: string, rawPhone?: string): { ok: boolean; normalizedPhone?: string; error?: string } {
  const trimmedPhone = (rawPhone || '').trim();
  let url = '';
  let normalizedPhone = '';

  if (trimmedPhone) {
    normalizedPhone = normalizeIndonesianPhone(trimmedPhone);
    if (!normalizedPhone) {
      return {
        ok: false,
        error: 'Nomor WA karyawan tidak valid. Gunakan format 08xx atau 628xx (9–15 digit), atau kosongkan untuk pilih grup langsung di WhatsApp.',
      };
    }
    url = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
  } else {
    url = `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  if (typeof document !== 'undefined') {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return { ok: true, normalizedPhone: normalizedPhone || undefined };
}

export const B2B_NO_POS_DIVISION_SOP_RECORDS: DivisionSopRecord[] = [
  {
    id: 'MANAGER',
    code: 'B2B-01',
    name: 'Manager (B2B: Manajemen & Executive)',
    shortName: 'Manager',
    rbacRole: 'MANAGER',
    icon: UserCheck,
    mission:
      'Mengendalikan KPI lintas-divisi distribusi B2B, approval Credit Note (CN) & retur, override Smart Credit Lock, Ask AI khusus Manager, dan Audit Log.',
    rbacGuardrail:
      'Akses penuh ke Command Center Manager, Sales Order, Approval CN/Retur, Ask AI Manager, dan peninjauan Audit Log. Pengaturan master server & kunci preset tetap berada di SuperAdmin.',
    coreStandards: [
      'Pantau KPI lintas-divisi (Omzet Bersih, Piutang AR/Overdue, Klaim Prinsipal, dan DO-B2B aktif) di workspace Manager.',
      'Proses antrean approval Credit Note (CN)/retur dan evaluasi override Smart Credit Lock hanya bila risiko kredit outlet terkendali.',
      'Gunakan fitur Ask AI Khusus Manager di dalam modul Manager untuk diagnosa KPI, aging AR-AP, anomali GRN/DO-B2B, dan Audit Log.',
      'Pastikan seluruh perubahan status penting tercatat di Audit Log sebelum akhir hari.',
    ],
    dailyTasks: {
      awalShift: [
        'Buka kartu Manager (PIN 1234 / PIN divisi) dan cek antrean approval CN/retur serta outlet terkunci Smart Credit Lock.',
        'Jalankan ringkasan Ask AI Manager untuk memeriksa prioritas risiko kredit dan pengiriman armada hari ini.',
      ],
      saatOperasional: [
        'Setujui atau tolak CN/retur serta Sales Order yang memerlukan otorisasi Manager.',
        'Koordinasikan anomali GRN/DO-B2B antara divisi Warehouse, Purchasing, dan Finance.',
      ],
      akhirShift: [
        'Tinjau Audit Log harian dan pastikan tidak ada antrean Re-Run GL yang tertahan.',
      ],
    },
    complianceKpis: [
      '100% Credit Note (CN) tertunda ditinjau Manager dalam hari yang sama.',
      'Audit Log diperiksa harian tanpa anomali akses tidak sah.',
    ],
    keywords: ['Manager', 'KPI', 'Approval CN', 'Smart Credit Lock', 'Ask AI Manager', 'Audit Log'],
  },
  {
    id: 'HR',
    code: 'B2B-02',
    name: 'HR (Karyawan & Presensi)',
    shortName: 'HR',
    rbacRole: 'HR',
    icon: Users,
    mission:
      'Mengelola data karyawan operasional B2B, absensi harian, pengajuan cuti, BPJS, serta perhitungan payroll dan komisi salesman.',
    rbacGuardrail:
      'Fokus pada modul HR & Penggajian; akses terisolasi dari mutasi buku besar Finance, approval PO, maupun pengaturan SuperAdmin.',
    coreStandards: [
      'Rekam clock-in/clock-out tim gudang, armada pengiriman, salesman, dan staf administrasi secara tertib.',
      'Verifikasi pengajuan cuti dan pemutakhiran data BPJS sebelum tanggal cut-off penggajian.',
      'Sinkronkan rekap payroll ke Finance setelah disetujui Manager/Owner.',
    ],
    dailyTasks: {
      awalShift: ['Verifikasi daftar hadir karyawan, driver armada, dan salesman lapangan.'],
      saatOperasional: ['Proses persetujuan cuti, pembaruan data staf, dan pencatatan insentif tim.'],
      akhirShift: ['Finalisasi rekap absensi harian untuk bahan hitung payroll bulanan.'],
    },
    complianceKpis: [
      'Akurasi kehadiran karyawan & armada ≥ 99% per bulan.',
      'Payroll dan BPJS disinkronkan tepat waktu sebelum jadwal pembayaran.',
    ],
    keywords: ['HR', 'Karyawan', 'Presensi', 'Cuti', 'BPJS', 'Payroll'],
  },
  {
    id: 'WAREHOUSE',
    code: 'B2B-03',
    name: 'Warehouse (Gudang, DO-B2B & Armada)',
    shortName: 'Warehouse',
    rbacRole: 'WAREHOUSE',
    icon: Boxes,
    mission:
      'Menjamin akurasi stok batch FEFO, karantina/Bad Stock, penerbitan DO-B2B & manifest armada, konfirmasi e-POD, dan penerimaan GRN prinsipal.',
    rbacGuardrail:
      'Akses difokuskan pada Gudang FEFO, DO-B2B & Armada, serta GRN/Karantina tanpa otorisasi approval CN/keuangan.',
    coreStandards: [
      'Lakukan picking barang keluar berdasarkan urutan batch FEFO dan hindari pengiriman barang mendekati kedaluwarsa tanpa catatan.',
      'Terbitkan DO-B2B & Manifest Armada untuk setiap Sales Order terkonfirmasi lengkap dengan identitas kendaraan dan pengemudi.',
      'Catat penerimaan GRN dari PO prinsipal secara akurat serta pindahkan barang rusak ke QUARANTINE_WH.',
    ],
    dailyTasks: {
      awalShift: ['Cek daftar DO-B2B siap muat, manifest armada, serta batch mendekati kedaluwarsa (NEAR_EXPIRY).'],
      saatOperasional: ['Proses picking FEFO, muat armada, konfirmasi e-POD (DELIVERED_EPOD), dan input GRN masuk.'],
      akhirShift: ['Rekonsiliasi surat jalan kembali dan periksa daftar stok karantina/selisih GRN.'],
    },
    complianceKpis: [
      '0 keterlambatan DO-B2B tanpa update status manifest/e-POD.',
      '100% barang rusak/kedaluwarsa tercatat di karantina (QUARANTINE_WH).',
    ],
    keywords: ['Warehouse', 'FEFO', 'DO-B2B', 'Armada', 'e-POD', 'GRN', 'Karantina'],
  },
  {
    id: 'FINANCE',
    code: 'B2B-04',
    name: 'Finance (Keuangan, AR/AP & Re-Run GL)',
    shortName: 'Finance',
    rbacRole: 'FINANCE',
    icon: CreditCard,
    mission:
      'Mengelola penagihan piutang AR & aging, rekonsiliasi QRIS/Giro, pembayaran AP prinsipal, pembukuan jurnal GL, serta resolusi antrean Re-Run GL.',
    rbacGuardrail:
      'Akses ke Keuangan, AR/AP, Jurnal & COA, serta Re-Run GL B2B; penutupan periode dan reversal GL tetap tunduk pada validasi glValidator.',
    coreStandards: [
      'Monitor faktur AR jatuh tempo/overdue dan rekonsiliasi pembayaran transfer, QRIS, maupun kliring giro pelanggan.',
      'Catat pelunasan hutang AP prinsipal sesuai termin dan dokumen GRN tervalidasi.',
      'Tinjau antrean BLOCKED_COA_MAPPING pada Validator Pre-Posting & Re-Run GL B2B serta posting menggunakan akun leaf COA yang sah.',
    ],
    dailyTasks: {
      awalShift: ['Periksa faktur AR overdue, giro jatuh tempo hari ini, dan antrean Re-Run GL.'],
      saatOperasional: ['Input pelunasan AR/AP, tandai kliring giro (CLEARED/BOUNCED), dan selesaikan mapping COA Re-Run GL.'],
      akhirShift: ['Verifikasi keseimbangan Neraca (Aset = Kewajiban + Ekuitas) dan saldo kas/bank.'],
    },
    complianceKpis: [
      '0 antrean Re-Run GL tertahan di akhir tutup buku.',
      'Neraca Buku Besar B2B seimbang 100% setiap hari.',
    ],
    keywords: ['Finance', 'AR', 'AP', 'QRIS', 'Giro', 'Re-Run GL', 'COA', 'Neraca'],
  },
  {
    id: 'POS_LOCKED',
    code: 'B2B-05',
    name: 'POS Kasir (Terkunci / Nonaktif — B2B_NO_POS)',
    shortName: 'POS Kasir (Terkunci)',
    rbacRole: 'CASHIER',
    icon: Lock,
    mission:
      'Memastikan modul kasir retail, loket POS-01..0N, dan kontrol printer thermal terkunci penuh sesuai regulasi preset B2B_NO_POS (hasPos=false, quotaLoket=0).',
    rbacGuardrail:
      'Preset B2B_NO_POS menolak keras seluruh akses modul POS, pembukaan shift kasir retail, dan konfigurasi printer thermal. Seluruh transaksi wajib melalui alur B2B resmi.',
    coreStandards: [
      'Verifikasi status kartu POS Kasir pada grid 6 divisi tetap terkunci/nonaktif (hasPos=false, quotaLoket=0).',
      'Tidak ada kuota loket kasir ataupun sesi transaksi POS eceran yang diizinkan berjalan pada preset ini.',
      'Bila bisnis membutuhkan kasir POS retail, aktivasi hanya dapat dilakukan melalui konsol SuperAdmin pada preset RETAIL_POS atau HYBRID_CONTROLLED.',
    ],
    dailyTasks: {
      awalShift: ['Pastikan rute aktif tetap di /b2b/dashboard dengan POS Kasir terkunci penuh.'],
      saatOperasional: ['Arahkan seluruh order pelanggan ke Sales Order (SO) & DO-B2B, bukan terminal kasir retail.'],
      akhirShift: ['Pastikan tidak ada perubahan konfigurasi lintas preset pada jacs_preset_ns_v1_B2B_NO_POS.'],
    },
    complianceKpis: [
      'hasPos = false dan quotaLoket = 0 terjaga 100% di namespace B2B_NO_POS.',
      '0 transaksi retail/POS lolos pada mode distribusi B2B murni.',
    ],
    keywords: ['POS Kasir', 'Terkunci', 'Nonaktif', 'B2B_NO_POS', 'hasPos=false', 'quotaLoket=0'],
  },
  {
    id: 'PURCHASING',
    code: 'B2B-06',
    name: 'Purchasing (PO Prinsipal & Sales/CRM B2B)',
    shortName: 'Purchasing',
    rbacRole: 'PURCHASING',
    icon: ShoppingBag,
    mission:
      'Mengelola pengadaan PO Prinsipal, akrual klaim rebate/promo prinsipal, master Outlet B2B 4-tier, dan penyusunan Sales Order (SO).',
    rbacGuardrail:
      'Akses difokuskan pada PO Prinsipal, Outlet & Sales/CRM B2B, dan Trade Promo. Override Smart Credit Lock dan approval CN tetap memerlukan Manager.',
    coreStandards: [
      'Terbitkan PO Prinsipal berdasarkan stok kritis FEFO dan proyeksi permintaan outlet B2B.',
      'Kelola data Outlet B2B, batas kredit, dan harga 4-tier (Grosir Besar, Semi-Grosir, Warung, Horeka).',
      'Ajukan Sales Order (SO) dan pantau klaim promo prinsipal hingga status TERKLAIM.',
    ],
    dailyTasks: {
      awalShift: ['Tinjau kebutuhan restock SKU dan status klaim promo prinsipal aktif.'],
      saatOperasional: ['Buat PO Prinsipal baru, catat kunjungan/order outlet B2B, dan koordinasikan jadwal kedatangan barang ke Warehouse.'],
      akhirShift: ['Rekap PO terbuka dan Sales Order yang menunggu proses DO-B2B.'],
    },
    complianceKpis: [
      'PO Prinsipal selalu mencantumkan harga beli, TOP, dan estimasi batch/ED.',
      'Klaim promo prinsipal tertagih tepat waktu sesuai kuota program.',
    ],
    keywords: ['Purchasing', 'PO Prinsipal', 'Outlet B2B', 'Sales Order', '4-Tier', 'Promo'],
  },
];

interface DivisionSopHandbookTabProps {
  isDark?: boolean;
  hideFeatureModeSwitch?: boolean;
}

export const DivisionSopHandbookTab: React.FC<DivisionSopHandbookTabProps> = ({
  isDark: isDarkProp,
  hideFeatureModeSwitch = false,
}) => {
  const { theme, language, businessProfile, showToast, operationalPresetConfig } = useApp();
  const isB2bNoPos = Boolean(
    operationalPresetConfig?.presetId === 'B2B_NO_POS' && !operationalPresetConfig?.hasPos
  );
  const activeDivisionRecords = isB2bNoPos
    ? B2B_NO_POS_DIVISION_SOP_RECORDS
    : DIVISION_SOP_RECORDS;
  const isDark = typeof isDarkProp === 'boolean' ? isDarkProp : theme === 'dark';
  const isLight = !isDark;
  const isEn = language === 'en';

  const [handbookView, setHandbookView] = useState<'divisions' | 'features'>('divisions');
  const [selectedDivision, setSelectedDivision] = useState<DivisionSopId>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [targetWaPhone, setTargetWaPhone] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkedKpis, setCheckedKpis] = useState<Record<string, boolean>>({});

  const storeName = (
    businessProfile?.name ||
    businessProfile?.businessName ||
    (isB2bNoPos ? 'Pure B2B Distribution' : 'Unit Bisnis Aktif')
  ).trim();

  const filteredDivisions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeDivisionRecords.filter((div) => {
      if (selectedDivision !== 'ALL' && div.id !== selectedDivision) return false;
      if (!q) return true;
      const haystack = [
        div.code,
        div.name,
        div.shortName,
        div.rbacRole,
        div.mission,
        div.rbacGuardrail,
        ...div.coreStandards,
        ...div.dailyTasks.awalShift,
        ...div.dailyTasks.saatOperasional,
        ...div.dailyTasks.akhirShift,
        ...div.complianceKpis,
        ...div.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeDivisionRecords, selectedDivision, searchQuery]);

  const totalCheckedKpis = useMemo(
    () => Object.values(checkedKpis).filter(Boolean).length,
    [checkedKpis]
  );

  const toggleKpiCheck = (key: string) => {
    setCheckedKpis((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const buildDivisionWhatsAppText = (div: DivisionSopRecord): string => {
    const lines = [
      `*SOP STANDAR PEKERJAAN & CARA KERJA — ${div.name.toUpperCase()}*`,
      `*${storeName.toUpperCase()}* | Peran RBAC: \`${div.rbacRole}\``,
      '================================',
      `_${div.mission}_`,
      '',
      '*1. STANDAR KERJA UTAMA:*',
      ...div.coreStandards.map((item, idx) => `${idx + 1}. ${item}`),
      '',
      '*2. TUGAS HARIAN — AWAL SHIFT:*',
      ...div.dailyTasks.awalShift.map((item) => `• ${item}`),
      '',
      '*3. TUGAS HARIAN — SAAT OPERASIONAL:*',
      ...div.dailyTasks.saatOperasional.map((item) => `• ${item}`),
      '',
      '*4. TUGAS HARIAN — AKHIR SHIFT:*',
      ...div.dailyTasks.akhirShift.map((item) => `• ${item}`),
      '',
      '*5. INDIKATOR KEPATUHAN (KPI / CHECKLIST):*',
      ...div.complianceKpis.map((item) => `☑ ${item}`),
      '',
      '*BATAS AKSES RBAC & KEAMANAN:*',
      div.rbacGuardrail,
      '================================',
      `_SOP Resmi Operasional • ${storeName}_`,
    ];
    return lines.join('\n');
  };

  const buildCombinedShareText = (): string => {
    if (filteredDivisions.length === 1) {
      return buildDivisionWhatsAppText(filteredDivisions[0]);
    }
    const header = [
      `*BUKU SAKU SOP STANDAR PEKERJAAN PER DIVISI (${filteredDivisions.length} DIVISI)*`,
      `*${storeName.toUpperCase()}* • Dokumen Standar Operasional Resmi`,
      '================================',
      '',
    ].join('\n');
    return (
      header +
      filteredDivisions
        .map(buildDivisionWhatsAppText)
        .join('\n\n--------------------------------\n\n')
    );
  };

  const handleCopyDivision = async (div?: DivisionSopRecord) => {
    const text = div ? buildDivisionWhatsAppText(div) : buildCombinedShareText();
    const key = div ? div.id : '__ALL__';
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(
        div
          ? `SOP ${div.name} berhasil disalin (siap kirim ke WhatsApp grup/karyawan).`
          : `SOP ${filteredDivisions.length} divisi berhasil disalin ke clipboard.`,
        'success'
      );
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2400);
    } catch {
      showToast('Gagal menyalin SOP ke clipboard. Periksa izin browser.', 'warning');
    }
  };

  const handleForwardToWhatsApp = (div?: DivisionSopRecord) => {
    const text = div ? buildDivisionWhatsAppText(div) : buildCombinedShareText();
    const res = openWhatsAppShareUrl(text, targetWaPhone);
    if (!res.ok) {
      showToast(res.error || 'Nomor WhatsApp tidak valid.', 'warning');
      return;
    }
    showToast(
      res.normalizedPhone
        ? `Membuka WhatsApp (+${res.normalizedPhone}) untuk meneruskan ${div ? div.name : 'SOP Divisi'}.`
        : `Membuka WhatsApp — pilih grup divisi atau kontak karyawan untuk meneruskan ${div ? div.name : 'SOP Divisi'}.`,
      'success'
    );
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const activeDivisionObj =
    selectedDivision !== 'ALL'
      ? activeDivisionRecords.find((d) => d.id === selectedDivision) || null
      : null;

  return (
    <div className="space-y-5 font-sans">
      {/* Print-only stylesheet so Cetak / Simpan PDF SOP Divisi outputs a crisp, clean document */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-division-sop-handbook,
          #printable-division-sop-handbook * {
            visibility: visible !important;
          }
          #printable-division-sop-handbook {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #0f172a !important;
            padding: 12mm !important;
          }
          #printable-division-sop-handbook .print\\:hidden {
            display: none !important;
          }
          .division-sop-card {
            break-inside: avoid;
            page-break-inside: avoid;
            border: 1px solid #cbd5e1 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      {/* Sub-Navigasi Terintegrasi: SOP Per Divisi vs SOP Per Fitur */}
      {!hideFeatureModeSwitch && (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2 rounded-xl border print:hidden ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              id="btn-exc-sop-mode-divisions"
              onClick={() => setHandbookView('divisions')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
                handbookView === 'divisions'
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : isLight
                    ? 'text-slate-700 hover:bg-white'
                    : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? 'Division Work Standards SOP (Ready to Share)'
                  : 'SOP Standar Kerja per Divisi (Siap Teruskan)'}
              </span>
            </button>
            <button
              type="button"
              id="btn-exc-sop-mode-features"
              onClick={() => setHandbookView('features')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
                handbookView === 'features'
                  ? 'bg-cyan-600 text-white shadow-xs'
                  : isLight
                    ? 'text-slate-700 hover:bg-white'
                    : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? 'Feature Operational SOP (6 Categories)'
                  : 'SOP Operasional Setiap Fitur (6 Kategori)'}
              </span>
            </button>
          </div>
          <div className="px-2 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {isEn ? `${storeName} · Exc Manager & Staff Compliance` : `${storeName} · Exc Manager & Kepatuhan Staf`}
          </div>
        </div>
      )}

      {handbookView === 'features' && !hideFeatureModeSwitch ? (
        <OperationalSopGuide />
      ) : (
        <div id="printable-division-sop-handbook" className="space-y-5">
          {/* Print Document Header (visible on print) */}
          <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
            <div className="text-xs text-slate-500">
              {storeName} · Dokumen Standar Operasional Resmi
            </div>
            <h1 className="text-lg font-bold text-slate-900 mt-0.5">
              SOP Standar Pekerjaan &amp; Cara Kerja per Divisi
              {activeDivisionObj ? ` — ${activeDivisionObj.name}` : ' (Seluruh Divisi)'}
            </h1>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Dicetak pada {new Date().toLocaleString('id-ID')} · Dokumen Internal Kepatuhan RBAC &amp; Operasional
            </div>
          </div>

          {/* Header Panel & Toolbar Teruskan SOP ke Karyawan */}
          <div
            className={`rounded-xl border p-5 space-y-4 ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-slate-900/90 border-slate-800 text-slate-100'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{storeName}</span>
                  <span aria-hidden="true">·</span>
                  <span>SOP Operasional</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {isEn ? '6 Operational Divisions' : '6 Divisi Operasional'}
                  </span>
                </div>
                <h2 className="text-xl font-bold tracking-tight flex items-center gap-2.5 text-slate-900 dark:text-white">
                  <ClipboardCheck className="w-5 h-5 text-cyan-500 shrink-0" />
                  <span>
                    {isEn
                      ? 'Division Work Standards & Operational SOP'
                      : 'SOP Standar Pekerjaan & Cara Kerja per Divisi'}
                  </span>
                </h2>
                <p className={`text-xs leading-relaxed max-w-3xl ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  {isEn
                    ? 'Daily task guide (Opening, Operations, Closing), workflow standards, RBAC & Supervisor PIN security guardrails, and compliance KPIs ready to share via WhatsApp or print as PDF.'
                    : 'Panduan tugas harian (Awal Shift, Saat Operasional, Akhir Shift), standar cara kerja, batas keamanan RBAC & PIN Supervisor, serta indikator kepatuhan (KPI) yang siap diteruskan ke grup WhatsApp atau dicetak PDF untuk setiap karyawan.'}
                </p>
              </div>

              {/* Aksi Teruskan / Salin / Cetak PDF */}
              <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
                {totalCheckedKpis > 0 && (
                  <button
                    type="button"
                    onClick={() => setCheckedKpis({})}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                      isLight
                        ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="tabular-nums">Reset KPI ({totalCheckedKpis})</span>
                  </button>
                )}
                <button
                  type="button"
                  id="btn-copy-division-sop"
                  onClick={() => handleCopyDivision(activeDivisionObj || undefined)}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    copiedKey === (activeDivisionObj?.id || '__ALL__')
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : isLight
                        ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
                  }`}
                >
                  {copiedKey === (activeDivisionObj?.id || '__ALL__') ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedKey === (activeDivisionObj?.id || '__ALL__')
                      ? isEn
                        ? 'SOP Copied'
                        : 'SOP Tersalin'
                      : activeDivisionObj
                        ? isEn
                          ? `Copy ${activeDivisionObj.shortName} SOP`
                          : `Salin SOP ${activeDivisionObj.shortName}`
                        : isEn
                        ? 'Copy Division SOP'
                        : 'Salin SOP Divisi'}
                  </span>
                </button>
                <button
                  type="button"
                  id="btn-print-division-sop-pdf"
                  onClick={handlePrintPdf}
                  className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Print / Save PDF SOP' : 'Cetak / Simpan PDF SOP Divisi'}</span>
                </button>
              </div>
            </div>

            {/* Pemilih Divisi */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 print:hidden">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  id="btn-div-filter-ALL"
                  onClick={() => setSelectedDivision('ALL')}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedDivision === 'ALL'
                      ? 'bg-cyan-600 border-cyan-500 text-white'
                      : isLight
                        ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                        : 'bg-slate-950/60 hover:bg-slate-800 border-slate-800 text-slate-300'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'All Divisions' : 'Semua Divisi'}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      selectedDivision === 'ALL' ? 'text-cyan-100' : 'text-slate-400'
                    }`}
                  >
                    ({activeDivisionRecords.length})
                  </span>
                </button>
                {activeDivisionRecords.map((div) => {
                  const Icon = div.icon;
                  const active = selectedDivision === div.id;
                  return (
                    <button
                      key={div.id}
                      type="button"
                      id={`btn-div-filter-${div.id}`}
                      onClick={() => setSelectedDivision(div.id)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-cyan-600 border-cyan-500 text-white'
                          : isLight
                            ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                            : 'bg-slate-950/60 hover:bg-slate-800 border-slate-800 text-slate-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{div.shortName}</span>
                    </button>
                  );
                })}
              </div>

              {/* Bar Pencarian + Teruskan Langsung ke WhatsApp Karyawan / Grup */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                <div className="relative lg:col-span-6">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="input-division-sop-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari SOP divisi (misal: RENCENG, 60x35mm, PO, Google Sheets, SupervisorPinModal, Magic Link)..."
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
                      aria-label="Hapus pencarian SOP divisi"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="lg:col-span-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1">
                    <MessageCircle className="w-4 h-4 text-emerald-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="input-division-sop-wa-phone"
                      type="tel"
                      value={targetWaPhone}
                      onChange={(e) => setTargetWaPhone(e.target.value)}
                      placeholder="No. WA Karyawan (opsional, kosongkan = pilih grup WA)"
                      className={`w-full pl-9 pr-3 py-2.5 rounded-lg border text-xs font-mono outline-none transition ${
                        isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:border-emerald-500'
                          : 'bg-slate-950 border-slate-800 text-slate-100 focus:border-emerald-400'
                      }`}
                    />
                  </div>
                  <button
                    type="button"
                    id="btn-forward-division-sop-wa"
                    onClick={() => handleForwardToWhatsApp(activeDivisionObj || undefined)}
                    className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {activeDivisionObj
                        ? `Teruskan WA (${activeDivisionObj.shortName})`
                        : 'Teruskan ke WA Karyawan'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Kartu SOP per Divisi */}
          {filteredDivisions.length === 0 ? (
            <div
              className={`rounded-xl border p-10 text-center space-y-3 ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-700'
                  : 'bg-slate-900/90 border-slate-800 text-slate-300'
              }`}
            >
              <ClipboardCheck className="w-8 h-8 mx-auto text-slate-400" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Tidak ada divisi yang cocok dengan kata kunci
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hapus filter pencarian atau pilih &ldquo;Semua Divisi&rdquo; untuk menampilkan kembali seluruh SOP divisi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedDivision('ALL');
                }}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Tampilkan Semua 6 Divisi
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredDivisions.map((div) => {
                const DivIcon = div.icon;
                const doneKpis = div.complianceKpis.filter(
                  (_, idx) => checkedKpis[`${div.id}-kpi-${idx}`]
                ).length;

                return (
                  <section
                    key={div.id}
                    id={`division-sop-card-${div.id}`}
                    className={`division-sop-card rounded-xl border p-5 space-y-5 ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-900'
                        : 'bg-slate-900/90 border-slate-800 text-slate-100'
                    }`}
                  >
                    {/* Header Divisi */}
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">
                            {div.code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">RBAC: {div.rbacRole}</span>
                          <span aria-hidden="true">·</span>
                          <span>{storeName}</span>
                        </div>
                        <h3 className="text-base font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                          <DivIcon className="w-4.5 h-4.5 text-cyan-500 shrink-0" />
                          <span>{div.name}</span>
                        </h3>
                        <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                          {div.mission}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyDivision(div)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                            copiedKey === div.id
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : isLight
                                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                                : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200'
                          }`}
                        >
                          {copiedKey === div.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedKey === div.id ? 'Tersalin' : 'Salin SOP Divisi'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleForwardToWhatsApp(div)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                            isLight
                              ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
                              : 'bg-emerald-950/50 hover:bg-emerald-900/60 border-emerald-500/35 text-emerald-300'
                          }`}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Teruskan ke WA</span>
                        </button>
                      </div>
                    </div>

                    {/* 1. Standar Cara Kerja Utama */}
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Standar Pekerjaan &amp; Cara Kerja Utama
                      </h4>
                      <ol className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                        {div.coreStandards.map((std, idx) => (
                          <li
                            key={idx}
                            className={`text-xs leading-relaxed flex items-start gap-2.5 ${
                              isLight ? 'text-slate-700' : 'text-slate-300'
                            }`}
                          >
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-cyan-600 dark:text-cyan-400 mt-0.5 shrink-0">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span>{std}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    {/* 2. Ringkasan Tugas Harian (Awal Shift, Saat Operasional, Akhir Shift) */}
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Ringkasan Tugas Harian (Awal Shift · Saat Operasional · Akhir Shift)
                      </h4>
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div
                          className={`p-3.5 rounded-lg border space-y-2 ${
                            isLight
                              ? 'bg-slate-50/70 border-slate-200'
                              : 'bg-slate-950/60 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                            <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>Awal Shift</span>
                          </div>
                          <ul className="space-y-1.5">
                            {div.dailyTasks.awalShift.map((t, idx) => (
                              <li
                                key={idx}
                                className={`text-xs leading-relaxed flex items-start gap-2 ${
                                  isLight ? 'text-slate-600' : 'text-slate-300'
                                }`}
                              >
                                <span className="text-slate-400 shrink-0">•</span>
                                <span>{t}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div
                          className={`p-3.5 rounded-lg border space-y-2 ${
                            isLight
                              ? 'bg-slate-50/70 border-slate-200'
                              : 'bg-slate-950/60 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                            <Clock className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                            <span>Saat Operasional</span>
                          </div>
                          <ul className="space-y-1.5">
                            {div.dailyTasks.saatOperasional.map((t, idx) => (
                              <li
                                key={idx}
                                className={`text-xs leading-relaxed flex items-start gap-2 ${
                                  isLight ? 'text-slate-600' : 'text-slate-300'
                                }`}
                              >
                                <span className="text-slate-400 shrink-0">•</span>
                                <span>{t}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div
                          className={`p-3.5 rounded-lg border space-y-2 ${
                            isLight
                              ? 'bg-slate-50/70 border-slate-200'
                              : 'bg-slate-950/60 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                            <Sunset className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            <span>Akhir Shift</span>
                          </div>
                          <ul className="space-y-1.5">
                            {div.dailyTasks.akhirShift.map((t, idx) => (
                              <li
                                key={idx}
                                className={`text-xs leading-relaxed flex items-start gap-2 ${
                                  isLight ? 'text-slate-600' : 'text-slate-300'
                                }`}
                              >
                                <span className="text-slate-400 shrink-0">•</span>
                                <span>{t}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* 3. Indikator Kepatuhan (KPI / Checklist) + Batas Akses RBAC & PIN */}
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-7 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900 dark:text-white">
                            Indikator Kepatuhan (KPI / Checklist Evaluasi)
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 print:hidden">
                            {doneKpis}/{div.complianceKpis.length} terpenuhi
                          </span>
                        </div>
                        <ul className="space-y-1.5">
                          {div.complianceKpis.map((kpi, idx) => {
                            const kpiKey = `${div.id}-kpi-${idx}`;
                            const checked = Boolean(checkedKpis[kpiKey]);
                            return (
                              <li key={kpiKey}>
                                <button
                                  type="button"
                                  onClick={() => toggleKpiCheck(kpiKey)}
                                  className={`w-full text-left flex items-start gap-2 p-1.5 rounded-lg transition cursor-pointer ${
                                    checked
                                      ? isLight
                                        ? 'bg-emerald-50 text-slate-500 line-through'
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
                                  <span className="text-xs leading-snug">{kpi}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      <div
                        className={`lg:col-span-5 p-3.5 rounded-lg border space-y-1.5 self-start ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-700'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                          <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>Isolasi Hak Akses (RBAC) &amp; Keamanan PIN</span>
                        </div>
                        <p className="text-xs leading-relaxed">{div.rbacGuardrail}</p>
                        <div className="pt-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <KeyRound className="w-3 h-3 shrink-0" />
                          <span>Standar Resmi · {storeName}</span>
                        </div>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
