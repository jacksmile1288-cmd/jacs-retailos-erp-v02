import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Printer,
  Copy,
  ShieldCheck,
  Database,
  TrendingUp,
  AlertTriangle,
  Wifi,
  Clock,
  LifeBuoy,
  Zap,
  CheckCircle2,
  Lock,
  ArrowRight,
  KeyRound,
  Layers,
  Store,
  Barcode,
  RefreshCw,
  FileSpreadsheet,
  Monitor,
  HardDrive,
  Server,
  ShieldAlert,
  Download,
  Users,
  Ban,
  UtensilsCrossed,
  Building2,
  Megaphone,
  FileJson,
  Sparkles,
  CloudCog,
  Bot,
  ClipboardCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  getEffectiveBusinessDomainConfig,
  resolveDomainPresentation,
} from '../../utils/businessDomainConfig';
import { OperationalSopGuide } from '../common/OperationalSopGuide';
import { DivisionSopHandbookTab } from '../executive/DivisionSopHandbookTab';

export const JacsSOPManualTab: React.FC = () => {
  const { theme, showToast, businessProfile, language } = useApp();
  const isLight = theme === 'light';
  const domainPresentation = resolveDomainPresentation(
    getEffectiveBusinessDomainConfig(businessProfile),
    language
  );
  const [sopViewMode, setSopViewMode] = useState<'operational' | 'divisions' | 'technical'>('operational');
  const [openAccordion, setOpenAccordion] = useState<string | null>('modul-1');
  const [expandAll, setExpandAll] = useState<boolean>(false);

  const toggleAccordion = (id: string) => {
    setExpandAll(false);
    setOpenAccordion(openAccordion === id ? null : id);
  };

  const [showPrintPreview, setShowPrintPreview] = useState<boolean>(false);
  const storeName = (
    businessProfile?.name ||
    businessProfile?.businessName ||
    'Unit Bisnis Aktif'
  ).trim();

  const getSopSummaryText = () => `
JacS RetailOS ERP — Standard Operating Procedure (SOP)
VERSI: V4.0 — EDISI FINAL PRODUCTION READY (NOVEMBER 2026) & MULTI-INDUSTRI
================================================================================

MODUL 1: SELF-HEALING & STRICT GUARDRAILS LINTAS-MODUL
- 5 Sensor Diagnosa Sistem:
  1. Check Cash Liquidity: Pantau saldo kas likuid positif; Self-Healing [Normalisasi Saldo Kas] (+Rp 5.000.000 darurat).
  2. Check Inventory Integrity: Pindai anomali stok negatif; Self-Healing [Karantina Stok Minus] (buffer aman 5 unit).
  3. Check Ledger Balance: Audit keseimbangan Debit vs Kredit (General Ledger Sync).
  4. Check PO Compliance: PO > Rp 20.000.000 wajib otorisasi Direksi/Executive (SYSTEM_LOCKED).
  5. Check Terminal Latency: Pastikan API aktif & latensi < 2000ms.
- 6 Strict Guardrails Lintas-Modul:
  1. [SCN-01-EXPIRY] Blokir scan item kedaluwarsa di POS tanpa mengganggu mode Non-Blocking Stok 0; write-off stok aktif & jurnal debit Beban Spoilage (6-10501).
  2. [SCN-02-RETUR] Retur pembeli memisahkan kondisi GOOD (+stok aktif) vs DAMAGED (+stok karantina retur supplier) serta memotong saldo kas laci kasir sesuai refund tunai.
  3. [SCN-03-OVERDUE-DIST] Blokir PO baru ke distributor yang punya faktur AP jatuh tempo (overdue) tanpa otorisasi PIN Manager, serta posting denda keterlambatan ke Beban OPEX Finance.
  4. [SCN-04-SHORT-DELIVERY] QC penerimaan gudang hanya menambah stok sebesar received_good_qty, mencatat AP sebesar received_good_qty × HPP, dan menerbitkan otomatis Nota Debit untuk selisih rusak & hilang.
  5. [SCN-05-SICK-SHIFT] Kunci sesi kasir sakit mendadak, buka laci baru kasir pengganti, dan tambahkan otomatis tunjangan lembur (overtime_allowance) ke HR Payroll.
  6. [SCN-06-CASH-SHORTAGE] Saat Closing Shift (Z-Report), jika selisih kurang uang fisik melebihi batas toleransi, omzet penjualan tetap utuh dan sistem otomatis membentuk Piutang Karyawan (1-10305) + antrean potongan gaji di HR Payroll.

MODUL 2: ONBOARDING KLIEN BARU, RESET DATA BERSIH & MIGRASI MASTER
- Gunakan tombol "Inisialisasi Data Bersih Klien Baru" di tab Status Sistem SuperAdmin (konfirmasi centang + ketik BERSIHKAN DATA) untuk menghapus seluruh transaksi, jurnal, PO, mutasi stok, kontrak sewa, antrean offline, dan produk dummy ke 0 item tanpa menghapus struktur Akun Akuntansi (COA), Profil Toko, Logo/Struk, dan akun/terminal.
- Migrasi CSV/Excel POS lama via AI Smart Column Mapper di tab Data Master & Migrasi, plus Quick Barcode SKU (INT-XXXX) & Label Rak Thermal/A4.

MODUL 3: KEAMANAN GERBANG PUBLIK & MODE DEMO MULTI-BISNIS
- Sakelar "Kunci Akses PIN Produksi" di tab Status Sistem menyembunyikan form PIN divisi & SuperAdmin di layar depan saat mode showcase publik diaktifkan (tersinkronisasi lokal & cloud Supabase).
- Cara membuka kembali gerbang login produksi saat terkunci: ketuk logo "JacS Enterprise" 5 kali berturut-turut di layar depan, atau tekan pintasan keyboard Ctrl + Shift + L.
- Mode Demo Tanpa PIN (Retail, F&B, Apotek, Bengkel, Fashion, Laundry, Material, Salon, dll.) berjalan di sandbox terisolasi sehingga pengunjung/prospek tidak pernah menyentuh data produksi.

MODUL 4: OPERASIONAL KASIR RITEL VS F&B SPLIT-SCREEN
- POS Ritel & 9 Sektor Lain: Tata letak tabel belanja cepat, scan barcode instan, harga bertingkat (Retail/Member/Grosir), dan mode Non-Blocking Stok 0.
- POS F&B (businessType === 'FNB'): Tata letak Split-Screen 58% : 42% — Panel Kiri 58% (filter kategori horizontal + grid kartu menu foto kuliner asli compact 96px, 1-klik tambah item) dan Panel Kanan 42% min-width 420px (pemilih Dine-In / Take Away / Delivery, pilih Meja, catatan dapur, cetak KOT Dapur, dan tombol Bayar [F10]).

MODUL 5: MANAJEMEN SEWA TENANT/GERAI & PEMASARAN DIGITAL
- Modul Finance -> Tab "Manajemen Sewa Tenant & Gerai": Catat kontrak 2 arah — Beban Sewa Gerai (Cost/OPEX 6-10201 yang mengurangi Laba Bersih) & Pendapatan Sewa Tenant / Bagi Hasil (4-10999, skema Tetap Bulanan atau % Omzet POS), status Lunas/Jatuh Tempo/Belum Bayar, dan pelunasan 1-klik ke Kas/Bank.
- Master Produk -> Poster Promo & Broadcast WA: Unduh Poster Promo .png resolusi tajam (2x HD) format Cetak, Instagram, TikTok, Facebook, Threads langsung dari katalog produk + draf Broadcast WhatsApp otomatis lengkap dengan tautan promo & URL foto produk.

MODUL 6: ARSITEKTUR SINKRONISASI MULTI-KASIR & OFFLINE QUEUE
- Transaksi paralel 2+ terminal kasir berbasis UUID (crypto.randomUUID()) append-only ke tabel pos_transactions (onConflict: 'id'), tidak saling menimpa snapshot.
- Pembaruan stok atomik via mutasi qty_delta ke stock_movements dan RPC PostgreSQL adjust_product_stock(p_product_id, p_delta).
- Sinkronisasi instan via Supabase Realtime + antrean lokal otomatis jacs_offline_tx_queue saat internet terputus (auto-flush saat online kembali).

MODUL 7: PROSEDUR AUDIT & PUSAT UJI SISTEM JSON CHAOS
- Tab Pusat Uji Sistem menyediakan Automated JSON Chaos & Logic Test Runner (Jacs_RetailOS_ERP_Field_Chaos_v1 — 6 skenario) yang berjalan 100% di memori sementara terisolasi (0 mutasi data produksi & Mode Demo).
- Mendukung Editor JSON, unggah file .json skenario uji kustom, tampilan kartu PASS/FAIL Expected vs Actual, dan unduh laporan QA (.json) sebelum go-live klien.

MODUL 8: CHECKLIST PEMELIHARAAN BERKALA & EMERGENCY ACTION GUIDE (FAQ)
- Harian: Cek modal awal kasir, jalankan Pusat Uji Sistem (1x pagi), audit systemErrorLogs, pastikan status ONLINE — SYNCED.
- Mingguan: Rekonsiliasi stok fisik vs sistem, review PO Pending/Locked & Nota Debit, kliring log DEBUG/INFO.
- Bulanan: Monthly Closing, ekspor Full Snapshot Backup JSON, rotasi berkala PIN & API Token.
- Darurat: Selisih kas/shortage, stok minus, antrean offline tertahan, & proxy CORS Clover/GAS.

MODUL 9: INSTALASI SINGLE PC & DEPLOYMENT MULTI-PC PARALEL
- Single PC Windows: Windows 10/11 64-bit, jam otomatis ON, akun Standard User kasir, instalasi PWA Standalone, dan folder backup lokal (.json).
- Multi-PC Paralel: PC-1 (Backoffice/Admin) pusat master data; PC-2/PC-3+ (POS-01, POS-02, dst.) terminal kasir paralel (1 Akun = 1 Loket); tambah kuota loket tanpa instal ulang.

MODUL 10: LARANGAN & KEPATUHAN STAF TOKO
1. DILARANG memakai Incognito / Guest Browser.
2. DILARANG membersihkan Site Data / Cookies via CCleaner saat masih ada antrean offline.
3. DILARANG berbagi PIN kasir lintas loket (1 Akun = 1 Loket).
4. DILARANG menutup aplikasi langsung dengan tombol [X] tanpa Tutup Shift (Z-Report) / Keluar.
5. DILARANG mengubah isi file backup .json bertanda tangan SHA-256 secara manual.

MODUL 11: SOP KONFIGURASI MULTI-PROVIDER AI ENGINE (BYOK) & AUTO-FAILOVER
- 6 Provider AI yang Didukung (SuperAdmin -> AI & Smart Tools):
  1. Google Gemini (Gratis via Google AI Studio — Prefix: AIza... / AQ...) — Direkomendasikan sebagai Engine Utama.
  2. OpenAI / ChatGPT (GPT-4o Mini — Prefix: sk-...)
  3. Anthropic Claude (Claude 3.5 Haiku/Sonnet — Prefix: sk-ant-...)
  4. DeepSeek (DeepSeek Chat Ekonomis — Prefix: sk-...)
  5. Groq (Gratis & Super Cepat Llama 3.3 — Prefix: gsk_...)
  6. OpenRouter (Multi-Model Gateway — Prefix: sk-or-...)
- Pengaturan & Penyimpanan Independen:
  * Pilih provider dari dropdown "Pilih Provider AI Utama" di menu SuperAdmin -> AI & Smart Tools.
  * Setiap provider memiliki slot penyimpanan kunci terpisah di browser & snapshot cloud Supabase (jacs_erp_snapshots), sehingga mengisi kunci baru tidak menghapus kunci provider lain.
- Mode Kerja Bersama (Auto-Failover):
  * Isi lebih dari 1 provider (misal Google Gemini sebagai Utama + Groq atau OpenAI sebagai Cadangan) lalu aktifkan centang Auto-Failover.
  * Jika Engine Utama mencapai batas kuota (HTTP 429) atau gangguan koneksi, sistem otomatis mengalihkan permintaan JacS Assistant, AI Executive Advisor, dan AI Smart Mapper ke provider cadangan tanpa menghentikan operasional.
- Verifikasi & Keamanan:
  * Selalu klik "Tes Koneksi [Provider]" sebelum menekan "Simpan Konfigurasi", dan jangan pernah membagikan API Key kepada pihak luar atau kasir reguler.

MODUL 12: SOP OPERASIONAL SETIAP FITUR (SUPERADMIN, POS, THERMAL, RBAC, WHATSAPP & CLOUD)
- Profil Toko Aktif: ${storeName} (alamat, kontak, NPWP), ukuran kertas 58mm/80mm, toggle Auto-Print, toggle Struk WA Otomatis di Layar Sukses POS, Nomor WhatsApp Owner (Penerima Z-Report), & Live Preview Kop Struk POS.
- Cloud Dual-Backend (Supabase + Google Apps Script): Uji Koneksi & Sync Sekarang / Pull Sync -> jacs_erp_snapshots & 5 tab spreadsheet (SNAPSHOT_SYSTEM, MASTER_PRODUK, TRANSAKSI_POS, ARUS_KEUANGAN, JURNAL_AKUNTANSI), Salin Magic Link Auto-Connect Toko (?jacs_autoconnect=...), lalu klik Kunci Kembali Akses Kunci.
- RBAC 4 Tingkat & PIN Supervisor: wajib PIN terkonfigurasi (dikelola via Owner / SUPERADMIN_PIN) untuk Void Nota, Hapus Item Keranjang, Diskon Manual, Buka Laci Kas via SupervisorPinModal (tanpa membagikan PIN ke kasir); peran CASHIER terkunci dari SuperAdmin, Keuangan, Pembelian, Executive AI, HPP/Margin, & nilai aset gudang; semua tercatat di Audit Trail Log.
- Kasir POS, Thermal & Label Rak: Cetak Struk 58mm/80mm & Auto-Print di ReceiptModal atau cetak ulang dari Riwayat Transaksi; cetak label rak/barcode (60x35mm, 70x40mm, 40x25mm) dengan jumlah copy sesuai kebutuhan.
- WhatsApp Pelanggan & Z-Report Owner: Normalisasi 0812... -> 62812..., Kirim Struk ke WA Pelanggan / Salin Teks Struk WA; Tutup Shift dengan Saldo Kas Fisik Aktual -> Simpan Tutup Shift & Kirim Z-Report ke WA Owner.
- Rilis Produksi: tsc --noEmit lulus, status build Built, uji di tab/perangkat terpisah.

================================================================================
${storeName.toUpperCase()} — STANDAR OPERASIONAL PROSEDUR V4.1
  `.trim();

  const handleCopySummary = async () => {
    const summary = getSopSummaryText();
    try {
      await navigator.clipboard.writeText(summary);
      showToast('Ringkasan SOP Operasional & Teknis berhasil disalin ke clipboard.', 'success');
    } catch {
      showToast('Gagal menyalin otomatis. Pastikan izin clipboard browser aktif.', 'warning');
    }
  };

  const handleOpenPrintPreview = () => {
    setShowPrintPreview(true);
  };

  const handleExecutePrintNow = () => {
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (printWindow) {
      const summary = getSopSummaryText();
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Dokumen SOP & Panduan Teknis - ${storeName}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #0f172a; background: #ffffff; }
            .kop { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
            h1 { font-size: 18px; font-weight: 800; margin: 0; text-transform: uppercase; }
            p { margin: 0; font-size: 11px; color: #475569; }
            .sig { margin-top: 50px; display: flex; justify-content: space-between; page-break-inside: avoid; }
            .sig-box { text-align: center; width: 220px; }
            .sig-line { margin-top: 65px; border-bottom: 1px solid #0f172a; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="kop">
            <div>
              <h1>${storeName.toUpperCase()}</h1>
              <p>Dokumen Resmi Standard Operating Procedure (SOP) &amp; Panduan Teknis (${storeName})</p>
            </div>
            <div style="text-align: right; font-size: 10px; color: #475569;">
              Tanggal: ${new Date().toLocaleDateString('id-ID')}<br/>
              Entitas Aktif: ${storeName}
            </div>
          </div>
          <div style="font-family: monospace; font-size: 11px; white-space: pre-wrap; line-height: 1.5;">${summary}</div>
          <div class="sig">
            <div class="sig-box">
              <p style="font-size: 11px; margin: 0;">Disetujui Oleh (Pemilik Toko),</p>
              <div class="sig-line"></div>
              <p style="font-size: 11px; margin: 4px 0 0 0; font-weight: bold;">Owner / Direktur Utama</p>
            </div>
            <div class="sig-box">
              <p style="font-size: 11px; margin: 0;">Diserahkan Oleh (Implementator),</p>
              <div class="sig-line"></div>
              <p style="font-size: 11px; margin: 4px 0 0 0; font-weight: bold;">Super Admin / Manajer</p>
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); };
          </script>
        </body>
        </html>
      `);
      printWindow.document.close();
    } else {
      window.print();
    }
  };

  const handleDownloadFile = () => {
    const summary = getSopSummaryText();
    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `JacS_RetailOS_SOP_Manual_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Dokumen SOP berhasil diunduh sebagai cadangan (.txt).', 'success');
  };

  const AccordionItem = ({
    id,
    moduleLabel,
    title,
    badge,
    badgeTone = 'indigo',
    icon: Icon,
    children,
  }: {
    id: string;
    moduleLabel: string;
    title: string;
    badge?: string;
    badgeTone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan';
    icon: any;
    children: React.ReactNode;
  }) => {
    const isOpen = expandAll || openAccordion === id;
    const badgeClasses =
      badgeTone === 'emerald'
        ? isLight
          ? 'bg-emerald-50 text-emerald-700 border-emerald-300/80'
          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
        : badgeTone === 'amber'
        ? isLight
          ? 'bg-amber-50 text-amber-700 border-amber-300/80'
          : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
        : badgeTone === 'rose'
        ? isLight
          ? 'bg-rose-50 text-rose-700 border-rose-300/80'
          : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
        : badgeTone === 'cyan'
        ? isLight
          ? 'bg-cyan-50 text-cyan-700 border-cyan-300/80'
          : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
        : isLight
        ? 'bg-indigo-50 text-indigo-700 border-indigo-300/80'
        : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';

    return (
      <div
        className={`rounded-2xl border transition-all duration-200 overflow-hidden mb-4 ${
          isLight
            ? isOpen
              ? 'bg-white border-cyan-500 shadow-[0_0_22px_rgba(6,182,212,0.24)]'
              : 'bg-white border-cyan-500/70 shadow-[0_0_16px_rgba(6,182,212,0.14)] hover:border-cyan-500 hover:shadow-[0_0_22px_rgba(6,182,212,0.28)]'
            : isOpen
            ? 'bg-slate-900 border-cyan-400/70 shadow-[0_0_20px_rgba(6,182,212,0.16)]'
            : 'bg-slate-900 border-cyan-500/35 shadow-[0_0_16px_rgba(6,182,212,0.08)] hover:border-cyan-400/60 hover:shadow-[0_0_20px_rgba(6,182,212,0.16)]'
        }`}
      >
        <button
          type="button"
          onClick={() => toggleAccordion(id)}
          className={`w-full flex items-center justify-between p-5 text-left transition-colors cursor-pointer ${
            isLight ? 'hover:bg-cyan-50/40' : 'hover:bg-slate-800/50'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`p-2.5 rounded-xl border shrink-0 ${
                isLight
                  ? 'bg-cyan-50/80 border-cyan-500/30 text-cyan-600'
                  : 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400'
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[11px] uppercase tracking-widest font-mono font-bold ${
                    isLight ? 'text-cyan-700' : 'text-cyan-400'
                  }`}
                >
                  {moduleLabel}
                </span>
                {badge && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] uppercase tracking-widest font-mono font-semibold border ${badgeClasses}`}
                  >
                    {badge}
                  </span>
                )}
              </div>
              <span
                className={`font-semibold tracking-wide text-[15px] leading-snug ${
                  isLight ? 'text-slate-900' : 'text-slate-100'
                }`}
              >
                {title}
              </span>
            </div>
          </div>
          <span className="print:hidden shrink-0 ml-3">
            {isOpen ? (
              <ChevronUp className="w-5 h-5 text-cyan-500" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-400" />
            )}
          </span>
        </button>

        <div
          className={`${
            isOpen ? 'block' : 'hidden print:block'
          } p-6 pt-0 border-t ${
            isLight ? 'border-cyan-500/20' : 'border-slate-800/70'
          } animate-in slide-in-from-top-2 duration-300`}
        >
          {children}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto font-sans">
      {/* Pemilih Mode Tampilan SOP */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2 rounded-xl border print:hidden ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
        }`}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            id="btn-sop-tab-operational"
            onClick={() => setSopViewMode('operational')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              sopViewMode === 'operational'
                ? 'bg-cyan-600 text-white shadow-xs'
                : isLight
                  ? 'text-slate-700 hover:bg-white'
                  : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>SOP Operasional Setiap Fitur (6 Kategori)</span>
          </button>
          <button
            type="button"
            id="btn-sop-tab-divisions"
            onClick={() => setSopViewMode('divisions')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              sopViewMode === 'divisions'
                ? 'bg-cyan-600 text-white shadow-xs'
                : isLight
                  ? 'text-slate-700 hover:bg-white'
                  : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>SOP Standar Kerja per Divisi (6 Divisi)</span>
          </button>
          <button
            type="button"
            id="btn-sop-tab-technical"
            onClick={() => setSopViewMode('technical')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              sopViewMode === 'technical'
                ? 'bg-cyan-600 text-white shadow-xs'
                : isLight
                  ? 'text-slate-700 hover:bg-white'
                  : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Manual Teknis &amp; Arsitektur (11 Modul)</span>
          </button>
        </div>
        <div className="px-2 flex items-center gap-2 whitespace-nowrap">
          <span
            title={`Mekanisme teknis: ${domainPresentation.technicalMechanism}`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase tracking-wider border ${
              isLight ? domainPresentation.badgeClassName : domainPresentation.darkBadgeClassName
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${domainPresentation.dotClassName}`} />
            <span>{domainPresentation.badgeLabel}</span>
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {storeName} · Jacs Enterprise
          </span>
        </div>
      </div>

      {sopViewMode === 'operational' ? (
        <OperationalSopGuide />
      ) : sopViewMode === 'divisions' ? (
        <DivisionSopHandbookTab isDark={!isLight} hideFeatureModeSwitch />
      ) : (
        <div className="space-y-6">
          {/* Header & Export Tools (V4.0) */}
          <div
            className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-5 rounded-2xl border transition-all duration-200 ${
              isLight
                ? 'bg-white border-cyan-500/70 shadow-[0_0_16px_rgba(6,182,212,0.18)] hover:border-cyan-500 hover:shadow-[0_0_22px_rgba(6,182,212,0.32)]'
                : 'bg-slate-900/90 border-cyan-500/35 shadow-[0_0_16px_rgba(6,182,212,0.08)] hover:border-cyan-400/60 hover:shadow-[0_0_20px_rgba(6,182,212,0.16)]'
            }`}
          >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              className={`text-xl font-bold tracking-wide flex items-center gap-2.5 ${
                isLight ? 'text-slate-900' : 'text-cyan-300'
              }`}
            >
              <BookOpen className="w-5 h-5 text-cyan-500 shrink-0" />
              <span>SOP &amp; Petunjuk Teknis SuperAdmin</span>
            </h2>
            <span
              title={`Mekanisme teknis: ${domainPresentation.technicalMechanism}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase tracking-wider border ${
                isLight ? domainPresentation.badgeClassName : domainPresentation.darkBadgeClassName
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${domainPresentation.dotClassName}`} />
              <span>{domainPresentation.badgeLabel}</span>
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] uppercase tracking-widest font-mono font-bold border ${
                isLight
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-400/70'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
              }`}
            >
              V4.0 — EDISI FINAL PRODUCTION READY (NOVEMBER 2026)
            </span>
          </div>
          <p
            className={`text-xs font-normal tracking-wide leading-relaxed ${
              isLight ? 'text-slate-600' : 'text-slate-400'
            }`}
          >
            <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>
              EDISI PRODUCTION READY &amp; MULTI-INDUSTRI (11 MODUL TERSTRUKTUR):
            </strong>{' '}
            Panduan lengkap Self-Healing &amp; 6 Strict Guardrails, Onboarding Klien Baru, Keamanan Gerbang Publik &amp; Mode Demo, Kasir Ritel vs F&amp;B Split-Screen, Sewa Tenant &amp; Pemasaran Digital, Sinkronisasi Multi-Kasir UUID, Audit QA JSON Chaos, serta Konfigurasi Multi-Provider AI Engine (BYOK) &amp; Auto-Failover.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
          <button
            type="button"
            onClick={() => setExpandAll((prev) => !prev)}
            className={`px-3 py-2 rounded-xl text-[11px] uppercase tracking-wider font-semibold transition cursor-pointer border ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            {expandAll ? 'Lipat Semua' : 'Buka 11 Modul'}
          </button>
          <button
            type="button"
            onClick={handleCopySummary}
            className={`px-4 py-2 rounded-xl text-[11px] uppercase tracking-widest font-medium flex items-center gap-2 transition cursor-pointer active:scale-95 border ${
              isLight
                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white shadow-xs'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
            }`}
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Salin Ringkasan SOP</span>
          </button>
          <button
            type="button"
            onClick={handleOpenPrintPreview}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[11px] uppercase tracking-widest font-medium flex items-center gap-2 transition cursor-pointer shadow-lg shadow-indigo-500/20 active:scale-95"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Dokumen SOP</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {/* MODUL 1: SELF-HEALING & STRICT GUARDRAILS */}
        <AccordionItem
          id="modul-1"
          moduleLabel="Modul 1"
          title="Self-Healing & Strict Guardrails Lintas-Modul (5 Sensor + 6 Aturan Perlindungan)"
          badge="V4.0 Guardrails"
          badgeTone="emerald"
          icon={Zap}
        >
          <div className="space-y-5 mt-4">
            {/* Bagian A: 5 Sensor Diagnosa Sistem */}
            <div>
              <h4 className="text-[11px] uppercase tracking-widest font-mono font-bold text-cyan-500 mb-3">
                A. 5 Sensor Diagnosa Sistem &amp; Protokol Self-Healing
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50/90 border-slate-200/90' : 'bg-slate-800/30 border-slate-700/80'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className={`text-[13px] font-semibold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                      1. Check Cash Liquidity
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Memastikan saldo kas likuid (Physical Drawer + Ledger) tetap positif. Jika defisit akibat input biaya/PO mendahului modal masuk, jalankan Self-Healing{' '}
                    <code className="bg-emerald-500/15 text-emerald-500 px-1.5 py-0.5 rounded font-mono text-[11px]">
                      [Normalisasi Saldo Kas]
                    </code>{' '}
                    (+Rp 5.000.000 modal darurat).
                  </p>
                </div>

                <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50/90 border-slate-200/90' : 'bg-slate-800/30 border-slate-700/80'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Database className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className={`text-[13px] font-semibold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                      2. Check Inventory Integrity
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Memindai anomali stok negatif pada seluruh katalog SKU aktif. Gunakan Self-Healing{' '}
                    <code className="bg-amber-500/15 text-amber-500 px-1.5 py-0.5 rounded font-mono text-[11px]">
                      [Karantina Stok Minus]
                    </code>{' '}
                    untuk menormalkan stok negatif ke buffer aman 5 unit sebelum Stock Opname resmi.
                  </p>
                </div>

                <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50/90 border-slate-200/90' : 'bg-slate-800/30 border-slate-700/80'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span className={`text-[13px] font-semibold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                      3. Check Ledger Balance (GL Sync)
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Audit pembukuan berpasangan (Debit vs Kredit) antara transaksi POS, Finance, dan General Ledger. Jika muncul status <span className="font-mono text-[11px]">GL Desync</span>, tinjau jurnal terakhir sebelum tutup buku.
                  </p>
                </div>

                <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50/90 border-slate-200/90' : 'bg-slate-800/30 border-slate-700/80'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Lock className="w-4 h-4 text-rose-500 shrink-0" />
                    <span className={`text-[13px] font-semibold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                      4. Check PO Compliance (&gt; Rp 20.000.000) &amp; 5. Terminal Latency
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    PO di atas <strong>Rp 20.000.000</strong> otomatis terkunci (<span className="font-mono text-[11px]">SYSTEM_LOCKED</span>) hingga disetujui Direksi/Executive. Sensor latensi memastikan respons API &amp; terminal berada di bawah <strong>2000ms</strong>.
                  </p>
                </div>
              </div>
            </div>

            {/* Bagian B: 6 Aturan Perlindungan Ketat Lintas-Modul */}
            <div>
              <h4 className="text-[11px] uppercase tracking-widest font-mono font-bold text-emerald-500 mb-3">
                B. 6 Aturan Perlindungan Ketat Lintas-Modul (Strict Business Guardrails V4.0)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-rose-50/60 border-rose-200' : 'bg-rose-500/5 border-rose-500/25'}`}>
                  <div className="text-xs font-bold text-rose-500 mb-1">1. Blokir Item Kedaluwarsa di POS (SCN-01-EXPIRY)</div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Scan POS otomatis diblokir jika tanggal kedaluwarsa item sudah lewat dari hari ini—<strong>tanpa mengganggu mode Non-Blocking Stok 0</strong>. Stok kedaluwarsa di-<em>write-off</em> dari stok aktif dan dicatat ke jurnal debit Beban Kerugian/Spoilage (<span className="font-mono text-[11px]">6-10501</span>).
                  </p>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-amber-50/60 border-amber-200' : 'bg-amber-500/5 border-amber-500/25'}`}>
                  <div className="text-xs font-bold text-amber-500 mb-1">2. Pemisahan Stok Retur Layak vs Rusak (SCN-02-RETUR)</div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Saat retur pembeli diproses: item kondisi <strong>GOOD</strong> dikembalikan ke stok aktif (<span className="font-mono text-[11px]">+qty</span>), item kondisi <strong>DAMAGED</strong> masuk ke stok karantina/retur supplier (<span className="font-mono text-[11px]">+qty</span>), dan saldo kas laci kasir otomatis berkurang sebesar total refund tunai.
                  </p>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-indigo-50/60 border-indigo-200' : 'bg-indigo-500/5 border-indigo-500/25'}`}>
                  <div className="text-xs font-bold text-indigo-400 mb-1">3. Blokir PO Distributor Jatuh Tempo (SCN-03-OVERDUE-DIST)</div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Pembuatan PO baru ke vendor yang masih memiliki faktur AP jatuh tempo (<em>overdue</em>) diblokir otomatis kecuali dibuka dengan <strong>PIN Manager</strong>, disertai pencatatan denda keterlambatan ke Beban OPEX Finance (<span className="font-mono text-[11px]">6-10905</span>).
                  </p>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-cyan-50/60 border-cyan-200' : 'bg-cyan-500/5 border-cyan-500/25'}`}>
                  <div className="text-xs font-bold text-cyan-500 mb-1">4. Nota Debit Otomatis Selisih QC (SCN-04-SHORT-DELIVERY)</div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Pada QC penerimaan PO di Gudang, stok bertambah hanya sebesar <span className="font-mono text-[11px]">received_good_qty</span>, Utang Usaha (AP) tercatat sebesar <span className="font-mono text-[11px]">received_good_qty × HPP</span>, dan sistem menerbitkan otomatis <strong>Nota Debit</strong> untuk selisih barang rusak &amp; hilang.
                  </p>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-emerald-50/60 border-emerald-200' : 'bg-emerald-500/5 border-emerald-500/25'}`}>
                  <div className="text-xs font-bold text-emerald-500 mb-1">5. Kunci Sesi Kasir Sakit &amp; Lembur Pengganti (SCN-05-SICK-SHIFT)</div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Bila kasir mendadak berhalangan di tengah shift, sesi POS kasir sakit dikunci, kasir pengganti membuka laci baru secara terpisah, dan tunjangan lembur (<span className="font-mono text-[11px]">overtime_allowance</span>) otomatis masuk ke HR Payroll kasir pengganti.
                  </p>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-purple-50/60 border-purple-200' : 'bg-purple-500/5 border-purple-500/25'}`}>
                  <div className="text-xs font-bold text-purple-400 mb-1">6. Selisih Kas Laci ke Piutang &amp; Payroll (SCN-06-CASH-SHORTAGE)</div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Saat <em>Closing Shift</em> (Z-Report), jika selisih kurang uang fisik laci melebihi batas toleransi (default Rp 10.000), omzet penjualan tetap utuh dan sistem otomatis mencatat <strong>Piutang Karyawan (<span className="font-mono text-[11px]">1-10305</span>)</strong> serta antrean potongan gaji di HR Payroll.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 2: ONBOARDING KLIEN BARU & RESET DATA BERSIH */}
        <AccordionItem
          id="modul-2"
          moduleLabel="Modul 2"
          title="Onboarding Klien Baru, Reset Data Bersih & Migrasi Master Produk"
          badge="Handover Klien"
          badgeTone="rose"
          icon={Sparkles}
        >
          <div className="space-y-4 mt-4">
            <div className={`p-4 rounded-xl border ${isLight ? 'bg-rose-50/70 border-rose-200' : 'bg-rose-500/10 border-rose-500/30'}`}>
              <div className="flex items-center gap-2 mb-1.5">
                <RefreshCw className="w-4 h-4 text-rose-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-rose-900' : 'text-rose-300'}`}>
                  1. Prosedur "Inisialisasi Data Bersih Klien Baru" (Tab Status Sistem)
                </span>
              </div>
              <p className={`text-xs leading-relaxed mb-2.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Sebelum serah terima sistem ke klien produksi baru, buka tab <strong>Status Sistem</strong> di SuperAdmin lalu klik tombol merah <strong>&quot;Inisialisasi Data Bersih Klien Baru&quot;</strong>. Lakukan konfirmasi ganda (centang pernyataan + ketik <code className="font-mono font-bold text-rose-500">BERSIHKAN DATA</code>).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className={`p-3 rounded-lg border ${isLight ? 'bg-white border-rose-200' : 'bg-slate-950/60 border-rose-500/25'}`}>
                  <div className="font-bold text-rose-500 mb-1">Dihapus Bersih (0 Item):</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] opacity-85">
                    <li>Seluruh transaksi POS, Z-Report &amp; riwayat shift lama</li>
                    <li>Seluruh katalog produk, menu &amp; resep dummy</li>
                    <li>Jurnal keuangan, AP/AR, kontrak sewa &amp; PO lama</li>
                    <li>Mutasi stok, retur &amp; antrean sinkronisasi offline</li>
                  </ul>
                </div>
                <div className={`p-3 rounded-lg border ${isLight ? 'bg-white border-emerald-200' : 'bg-slate-950/60 border-emerald-500/25'}`}>
                  <div className="font-bold text-emerald-500 mb-1">Tetap Dipertahankan Utuh:</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] opacity-85">
                    <li>Struktur Akun Akuntansi / Chart of Accounts (COA)</li>
                    <li>Profil Toko, Legalitas, Logo &amp; Format Struk</li>
                    <li>Akun PIN Divisi, SuperAdmin &amp; Konfigurasi Loket</li>
                    <li>Kredensial koneksi Cloud Supabase / GAS</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className={`p-4 rounded-xl border ${isLight ? 'bg-cyan-50/60 border-cyan-200' : 'bg-cyan-500/5 border-cyan-500/25'}`}>
              <div className="flex items-center gap-2 mb-1.5">
                <FileSpreadsheet className="w-4 h-4 text-cyan-500 shrink-0" />
                <span className={`text-[13px] font-semibold ${isLight ? 'text-cyan-950' : 'text-cyan-300'}`}>
                  2. Migrasi CSV/Excel POS Lama (AI Smart Column Mapper) &amp; Clover Connector
                </span>
              </div>
              <p className={`text-xs leading-relaxed mb-2 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Buka tab <strong>Data Master &amp; Migrasi</strong> untuk mengimpor katalog produk toko klien dari file CSV/Excel atau menarik katalog riil via <strong>Clover POS Live Connector</strong>. Gunakan tombol <span className="font-mono text-[11px]">+ Quick Barcode SKU</span> (atau ID otomatis <span className="font-mono text-[11px]">INT-XXXX</span>) serta cetak <strong>Label Rak</strong> Thermal/A4.
              </p>
              <div className={`p-2.5 rounded-lg border font-mono text-[11px] ${isLight ? 'bg-white border-cyan-200 text-slate-800' : 'bg-slate-950/70 border-slate-700 text-slate-200'}`}>
                Skema Baku: Barcode / ID → No Kategori (2–471) → Nama Kategori → Nama Produk → Brand → HPP → Retail (+20%) → Member (+15%) → Grosir (+10%) → Stok
              </div>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 3: KEAMANAN GERBANG PUBLIK & MODE DEMO MULTI-BISNIS */}
        <AccordionItem
          id="modul-3"
          moduleLabel="Modul 3"
          title="Keamanan Gerbang Publik & Mode Demo Multi-Bisnis (Tanpa PIN)"
          badge="Akses Publik"
          badgeTone="amber"
          icon={Lock}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-amber-50/70 border-amber-200' : 'bg-amber-500/10 border-amber-500/30'}`}>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-amber-950' : 'text-amber-300'}`}>
                  1. Sakelar Kunci PIN Produksi
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Aktifkan sakelar <strong>ON (AKSES PUBLIK TERKUNCI)</strong> di bagian atas tab <strong>Status Sistem</strong> untuk menyembunyikan form login PIN divisi &amp; tombol SuperAdmin di layar depan. Status kunci tersimpan permanen di <span className="font-mono text-[11px]">localStorage</span> &amp; Cloud Supabase sehingga tidak tertimpa sinkronisasi.
              </p>
            </div>

            <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-indigo-50/70 border-indigo-200' : 'bg-indigo-500/10 border-indigo-500/30'}`}>
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-indigo-950' : 'text-indigo-300'}`}>
                  2. Membuka Gerbang Login Produksi
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Saat mode showcase publik terkunci, staf internal atau SuperAdmin tetap dapat memunculkan kembali form login produksi secara rahasia dengan cara:
                <br />• <strong>Ketuk logo &quot;JacS Enterprise&quot; 5 kali</strong> berturut-turut di layar depan, ATAU
                <br />• Tekan pintasan keyboard <code className="font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400">Ctrl + Shift + L</code>.
              </p>
            </div>

            <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-emerald-50/70 border-emerald-200' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-emerald-950' : 'text-emerald-300'}`}>
                  3. Isolasi Mode Demo Multi-Bisnis
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Tombol <strong>&quot;Coba Simulasi Demo (Pilih Tipe Bisnis — Tanpa PIN)&quot;</strong> menyediakan simulasi lengkap untuk <strong>Retail, F&amp;B, Apotek, Bengkel, Fashion, Laundry, Material, Salon</strong>, dll. Seluruh transaksi demo terisolasi penuh pada prefix sandbox sehingga prospek tidak pernah bisa melihat atau mengubah data produksi.
              </p>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 4: OPERASIONAL KASIR RITEL VS F&B SPLIT-SCREEN */}
        <AccordionItem
          id="modul-4"
          moduleLabel="Modul 4"
          title="Operasional Kasir Ritel vs F&B Split-Screen (Restoran & Kafe)"
          badge="Multi-Industri"
          badgeTone="cyan"
          icon={UtensilsCrossed}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/40 border-slate-700'}`}>
              <div className="flex items-center gap-2 mb-2">
                <Barcode className="w-4 h-4 text-cyan-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  A. Terminal Kasir Ritel &amp; 9 Sektor Non-F&amp;B
                </span>
              </div>
              <ul className={`space-y-1.5 text-xs list-disc pl-4 leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                <li>Tata letak <strong>Tabel Daftar Belanja</strong> berkecepatan tinggi dengan fokus utama input <strong>Scan Barcode 1-detik</strong> dan pencarian SKU/PLU cepat.</li>
                <li>Mendukung harga bertingkat otomatis (<strong>Retail / Member / Grosir</strong>), timbangan digital (curah), serta varian ukuran/warna untuk Fashion.</li>
                <li>Mempertahankan mode <strong>Non-Blocking Stok 0</strong> agar kasir tetap lancar melayani antrean meski stok gudang belum sempat diinput, namun tetap memblokir item kedaluwarsa.</li>
              </ul>
            </div>

            <div className={`p-4 rounded-xl border ${isLight ? 'bg-amber-50/60 border-amber-200' : 'bg-amber-500/10 border-amber-500/30'}`}>
              <div className="flex items-center gap-2 mb-2">
                <UtensilsCrossed className="w-4 h-4 text-amber-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-amber-950' : 'text-amber-300'}`}>
                  B. Terminal Kasir F&amp;B Split-Screen (58% : 42%)
                </span>
              </div>
              <ul className={`space-y-1.5 text-xs list-disc pl-4 leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                <li>Aktif otomatis saat profil atau demo menggunakan <span className="font-mono text-[11px]">businessType === &apos;FNB&apos;</span>.</li>
                <li><strong>Panel Kiri (58% — Katalog Visual):</strong> Bar filter kategori horizontal (<em>Semua, Kopi &amp; Espresso, Non-Kopi, Makanan, Snack</em>) + grid kartu menu dengan foto kuliner asli proporsi ringkas (<span className="font-mono text-[11px]">96px</span>), cukup 1 klik untuk masuk ke keranjang.</li>
                <li><strong>Panel Kanan (42%, min 420px — Meja &amp; Struk):</strong> Pemilih tipe pesanan <strong>Dine-In / Take Away / Delivery</strong>, pemilihan nomor Meja, catatan dapur/modifier, cetak <strong>KOT Dapur</strong>, tombol cepat <span className="font-mono text-[11px]">- / +</span>, dan pembayaran instan <strong>Bayar [F10]</strong>.</li>
              </ul>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 5: MANAJEMEN SEWA TENANT/GERAI & PEMASARAN DIGITAL */}
        <AccordionItem
          id="modul-5"
          moduleLabel="Modul 5"
          title="Manajemen Sewa Tenant/Gerai & Pemasaran Digital (Poster PNG + WA)"
          badge="Finance & Promo"
          badgeTone="emerald"
          icon={Building2}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-emerald-50/60 border-emerald-200' : 'bg-emerald-500/5 border-emerald-500/25'}`}>
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-emerald-950' : 'text-emerald-300'}`}>
                  1. Manajemen Sewa Tenant &amp; Gerai (Modul Finance)
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Buka tab <strong>Manajemen Sewa Tenant &amp; Gerai</strong> di modul Finance untuk mengelola kontrak 2 arah:
              </p>
              <ul className={`space-y-1 text-xs list-disc pl-4 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                <li><strong>Beban Sewa Gerai (Cost / OPEX):</strong> Saat toko menyewa ruko/lapak, pelunasan otomatis tercatat ke Beban OPEX (<span className="font-mono text-[11px]">6-10201</span>) dan mengurangi Laba Bersih di laporan Keuangan &amp; Executive.</li>
                <li><strong>Pendapatan Sewa Tenant / Bagi Hasil:</strong> Saat toko menyewakan teras/booth ke tenant, mendukung skema <em>Sewa Tetap Bulanan</em> maupun <em>Bagi Hasil % dari Omzet POS</em>, otomatis tercatat ke Pendapatan Lain-Lain (<span className="font-mono text-[11px]">4-10999</span>).</li>
                <li>Dilengkapi indikator status <strong>Lunas / Jatuh Tempo / Belum Bayar</strong> dan tombol <strong>Catat Pelunasan 1-Klik</strong> ke Kas/Bank.</li>
              </ul>
            </div>

            <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-indigo-50/60 border-indigo-200' : 'bg-indigo-500/5 border-indigo-500/25'}`}>
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-indigo-950' : 'text-indigo-300'}`}>
                  2. Poster Promo HD (.png) &amp; Broadcast WhatsApp
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Langsung dari baris produk pada <strong>Master Produk</strong> (atau Studio Promo Executive), klik tombol <strong>&quot;Poster &amp; WA&quot;</strong>:
              </p>
              <ul className={`space-y-1 text-xs list-disc pl-4 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                <li><strong>Ekspor PNG Beresolusi Tajam (2× HD):</strong> Mendukung format Cetak (A3/A4/Spanduk/Shelf Talker), Instagram (Square/Portrait), TikTok/Reels, Facebook Post, dan Threads dengan unduhan langsung file <span className="font-mono text-[11px]">.png</span>.</li>
                <li><strong>Broadcast WhatsApp Otomatis:</strong> Sistem menyusun otomatis draf pesan promo siap kirim yang memuat harga spesial, kode promo, tautan promo toko, serta URL foto produk untuk disebarkan ke daftar member.</li>
              </ul>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 6: ARSITEKTUR SINKRONISASI MULTI-KASIR & OFFLINE QUEUE */}
        <AccordionItem
          id="modul-6"
          moduleLabel="Modul 6"
          title="Arsitektur Sinkronisasi Multi-Kasir Paralel & Offline Queue"
          badge="Supabase Realtime"
          badgeTone="cyan"
          icon={CloudCog}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/35 border-slate-700'}`}>
              <div className="text-xs font-bold text-cyan-500 mb-1.5">1. Transaksi Append-Only Berbasis UUID (pos_transactions)</div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Setiap transaksi selesai dari 2+ terminal kasir paralel (<span className="font-mono text-[11px]">POS-01, POS-02, dst.</span>) dikirim sebagai baris independen memakai <span className="font-mono text-[11px]">crypto.randomUUID()</span> dan <span className="font-mono text-[11px]">terminal_id</span> (<span className="font-mono text-[11px]">UPSERT onConflict: &apos;id&apos;</span>) sehingga tidak pernah saling menimpa transaksi antar loket.
              </p>
            </div>

            <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/35 border-slate-700'}`}>
              <div className="text-xs font-bold text-emerald-500 mb-1.5">2. Mutasi Stok Atomik (stock_movements &amp; RPC)</div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Perubahan stok dicatat sebagai selisih (<span className="font-mono text-[11px]">qty_delta</span>, misal <span className="font-mono text-[11px]">-1</span> saat penjualan) ke tabel <span className="font-mono text-[11px]">stock_movements</span> dan dieksekusi melalui RPC PostgreSQL <span className="font-mono text-[11px]">adjust_product_stock(p_product_id, p_delta)</span> guna mencegah selisih akibat transaksi serentak.
              </p>
            </div>

            <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/35 border-slate-700'}`}>
              <div className="text-xs font-bold text-indigo-400 mb-1.5">3. Listener Supabase Realtime &amp; Dual-Backend</div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Pembaruan katalog harga, stok, maupun konfigurasi cabang dipancarkan otomatis ke seluruh terminal melalui kanal <strong>Supabase Realtime</strong>, dengan dukungan cadangan <strong>Google Apps Script (GAS)</strong> di tab Manajemen Kredensial.
              </p>
            </div>

            <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/35 border-slate-700'}`}>
              <div className="text-xs font-bold text-amber-500 mb-1.5">4. Antrean Otomatis Lokal (jacs_offline_tx_queue)</div>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Bila koneksi internet terputus di jam sibuk, transaksi kasir tetap terekam aman pada antrean lokal <span className="font-mono text-[11px]">jacs_offline_tx_queue</span> dan otomatis di-<em>sync</em> ulang ke server begitu koneksi kembali online.
              </p>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 7: PROSEDUR AUDIT & PUSAT UJI SISTEM JSON CHAOS */}
        <AccordionItem
          id="modul-7"
          moduleLabel="Modul 7"
          title="Prosedur Audit & Pusat Uji Sistem Automated JSON Chaos (QA Pre-Go-Live)"
          badge="QA Report"
          badgeTone="indigo"
          icon={FileJson}
        >
          <div className="space-y-4 mt-4">
            <div className={`p-4 rounded-xl border ${isLight ? 'bg-indigo-50/70 border-indigo-200' : 'bg-indigo-500/10 border-indigo-500/30'}`}>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Sebelum menyatakan aplikasi siap <em>go-live</em> kepada klien, SuperAdmin wajib menjalankan pengujian regresi otomatis pada tab <strong>Pusat Uji Sistem</strong> menggunakan <strong>Automated JSON Chaos &amp; Logic Test Runner</strong>:
              </p>
              <ol className={`mt-2.5 space-y-2 text-xs list-decimal pl-5 leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                <li>
                  Klik tombol 1-klik <strong>&quot;Jalankan Suite Uji Field Chaos v1 (6 Skenario)&quot;</strong> untuk menguji paket standar <code className="font-mono text-[11px]">Jacs_RetailOS_ERP_Field_Chaos_v1</code> (Expiry POS, Retur Beda Shift, Overdue Distributor, QC Short Delivery + Nota Debit, Kasir Sakit Lembur, dan Selisih Kas Laci ke HR Payroll).
                </li>
                <li>
                  Untuk kebutuhan pengujian khusus klien, klik <strong>Editor JSON</strong> untuk mengedit skenario atau klik <strong>Upload .json</strong> untuk mengunggah file paket uji kustom.
                </li>
                <li>
                  Verifikasi bahwa seluruh 6 kartu skenario berstatus <span className="font-mono font-bold text-emerald-500">PASS</span> pada kolom perbandingan <strong>Expected vs Actual</strong> (stok aktif, karantina retur, saldo kas laci, jurnal beban/piutang, serta lembur/potongan payroll).
                </li>
                <li>
                  Klik <strong>&quot;Unduh Report .json&quot;</strong> untuk menyimpan dokumen bukti audit kualitas (<em>QA Report</em>) sebagai lampiran berita acara serah terima klien. Seluruh pengujian berjalan di <strong>Isolated In-Memory Sandbox</strong> dengan <strong>0 mutasi</strong> ke database produksi maupun Mode Demo.
                </li>
              </ol>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 8: CHECKLIST PEMELIHARAAN BERKALA & EMERGENCY ACTION GUIDE (FAQ) */}
        <AccordionItem
          id="modul-8"
          moduleLabel="Modul 8"
          title="Checklist Pemeliharaan Berkala & Emergency Action Guide (FAQ)"
          badge="Operasional"
          badgeTone="cyan"
          icon={Clock}
        >
          <div className="space-y-6 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/20">
                <h4 className="text-[11px] uppercase tracking-widest font-mono font-bold text-indigo-500 mb-3 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Harian (Daily)
                </h4>
                <ul className={`space-y-2 text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <li className="flex gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                    <span>Cek saldo modal awal laci kasir &amp; jalankan 5 sensor Pusat Uji Sistem (1x pagi).</span>
                  </li>
                  <li className="flex gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                    <span>Audit <span className="font-mono text-[11px]">systemErrorLogs</span> &amp; pastikan indikator <span className="font-mono text-[11px] text-emerald-500">ONLINE — SYNCED</span>.</span>
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-purple-500/5 border border-purple-500/20">
                <h4 className="text-[11px] uppercase tracking-widest font-mono font-bold text-purple-500 mb-3 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Mingguan (Weekly)
                </h4>
                <ul className={`space-y-2 text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <li className="flex gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                    <span>Rekonsiliasi stok fisik vs sistem, cek barang karantina retur supplier &amp; Nota Debit QC.</span>
                  </li>
                  <li className="flex gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                    <span>Review PO <span className="font-mono text-[11px]">Pending / SYSTEM_LOCKED</span> &amp; kliring log DEBUG/INFO.</span>
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-cyan-500/5 border border-cyan-500/20">
                <h4 className="text-[11px] uppercase tracking-widest font-mono font-bold text-cyan-500 mb-3 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Bulanan (Monthly)
                </h4>
                <ul className={`space-y-2 text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <li className="flex gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
                    <span>Monthly Closing, verifikasi sewa tenant/gerai, &amp; ekspor Full Snapshot Backup JSON.</span>
                  </li>
                  <li className="flex gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
                    <span>Rotasi berkala PIN Otoritas Divisi, SuperAdmin &amp; API Token.</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="space-y-3">
              <div className={`text-[11px] uppercase tracking-widest font-mono font-bold flex items-center gap-2 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                <LifeBuoy className="w-4 h-4 text-rose-500 shrink-0" /> Emergency Action Guide (FAQ)
              </div>

              <div className="p-4 rounded-xl border border-rose-500/25 bg-rose-500/5">
                <h5 className="text-[13px] font-semibold text-rose-500 mb-1 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Q: Terjadi selisih kurang uang laci melebihi toleransi saat Tutup Shift?
                </h5>
                <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  Periksa catatan petty cash dan retur tunai pada shift berjalan. Sistem otomatis menjaga omzet penjualan tetap utuh dan mencatat selisih di atas batas toleransi ke <strong>Piutang Karyawan (1-10305)</strong> serta antrean potongan gaji pada tab Payroll HR.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-amber-500/25 bg-amber-500/5">
                <h5 className="text-[13px] font-semibold text-amber-500 mb-1 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Q: Ditemukan stok minus pada katalog SKU?
                </h5>
                <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  Jalankan sensor <strong>Check Inventory Integrity</strong> dan klik <span className="font-mono text-[11px]">[Karantina Stok Minus]</span>, lalu lakukan Stock Opname penyesuaian resmi di modul Warehouse agar saldo kartu stok akurat.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-cyan-500/25 bg-cyan-500/5">
                <h5 className="text-[13px] font-semibold text-cyan-500 mb-1 flex items-center gap-2">
                  <Wifi className="w-3.5 h-3.5 shrink-0" /> Q: Internet toko mati saat jam sibuk atau antrean offline tertahan?
                </h5>
                <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  Tetap lanjutkan transaksi seperti biasa (antrean tersimpan aman di <span className="font-mono text-[11px]">jacs_offline_tx_queue</span>). Jangan hapus cache browser atau menutup paksa tab. Setelah internet pulih, klik <strong>Refresh &amp; Sinkronisasi Data</strong> atau kirim <span className="font-mono text-[11px]">REMOTE_FORCE_SYNC</span> bila diperlukan.
                </p>
              </div>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 9: INSTALASI SINGLE PC & DEPLOYMENT MULTI-PC PARALEL */}
        <AccordionItem
          id="modul-9"
          moduleLabel="Modul 9"
          title="Instalasi Single PC (Windows PWA) & Deployment Multi-PC Paralel"
          badge="Deployment"
          badgeTone="emerald"
          icon={Server}
        >
          <div className="space-y-5 mt-4">
            <div>
              <h4 className="text-[11px] uppercase tracking-widest font-mono font-bold text-cyan-500 mb-3">
                A. Persiapan Single PC Windows &amp; PWA Standalone
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/30 border-slate-700'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Monitor className="w-4 h-4 text-cyan-500 shrink-0" />
                    <span className="text-xs font-bold">1. OS, Browser &amp; Sinkronisasi Jam</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Gunakan Windows 10/11 (64-bit) dengan Chrome/Edge terbaru. Aktifkan <span className="font-mono text-[11px]">Set time automatically = ON</span> agar timestamp struk dan checksum SHA-256 valid.
                  </p>
                </div>

                <div className={`p-4 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/30 border-slate-700'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Download className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="text-xs font-bold">2. Standard User, PWA Desktop &amp; Folder Backup</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Gunakan akun Windows <strong>Standard User</strong> untuk kasir, pasang aplikasi via <strong>&quot;Install Aplikasi ke Desktop PC&quot;</strong> (PWA Standalone), dan arahkan folder backup lokal (misal <code className="font-mono">D:\Backup_ERP_Toko\</code>) di Data Master.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-[11px] uppercase tracking-widest font-mono font-bold text-emerald-500 mb-3">
                B. Arsitektur Multi-PC Paralel (Kantor &amp; Multi-Loket POS)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className={`p-4 rounded-xl border ${isLight ? 'bg-cyan-50/60 border-cyan-200' : 'bg-cyan-500/5 border-cyan-500/25'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Store className="w-4 h-4 text-cyan-500 shrink-0" />
                    <span className="text-xs font-bold">PC-1 (Backoffice / Admin)</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Pusat kendali SuperAdmin, Executive, Warehouse, Purchasing, Finance &amp; HR. Perubahan master produk dan harga otomatis tersinkron ke Cloud Supabase.
                  </p>
                </div>

                <div className={`p-4 rounded-xl border ${isLight ? 'bg-indigo-50/60 border-indigo-200' : 'bg-indigo-500/5 border-indigo-500/25'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Users className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="text-xs font-bold">PC-2, PC-3+ (Loket POS Paralel)</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Login dengan kredensial khusus masing-masing kasir (<strong>1 Akun = 1 Loket Terikat</strong>). Transaksi berjalan paralel memakai UUID tanpa bentrok nomor struk maupun shift.
                  </p>
                </div>

                <div className={`p-4 rounded-xl border ${isLight ? 'bg-emerald-50/60 border-emerald-200' : 'bg-emerald-500/5 border-emerald-500/25'}`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <HardDrive className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="text-xs font-bold">Ekspansi Loket Tanpa Instal Ulang</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Cukup naikkan <strong>Kuota Loket Kasir</strong> di tab Legalitas Usaha dan tambahkan akun kasir baru di modul HR tanpa migrasi ulang database.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 10: LARANGAN & KEPATUHAN STAF TOKO */}
        <AccordionItem
          id="modul-10"
          moduleLabel="Modul 10"
          title="Larangan & Kepatuhan Operasional Staf Toko"
          badge="Wajib Patuh"
          badgeTone="rose"
          icon={ShieldAlert}
        >
          <div className="space-y-3 mt-4">
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10">
              <h5 className="text-[13px] font-semibold text-rose-600 dark:text-rose-300 mb-1 flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-500 shrink-0" /> 1. DILARANG menggunakan mode Incognito / Guest Browser
              </h5>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Mode penyamaran menghapus antrean transaksi offline (<span className="font-mono text-[11px]">jacs_offline_tx_queue</span>) dan ikatan loket POS secara permanen saat jendela ditutup.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10">
              <h5 className="text-[13px] font-semibold text-rose-600 dark:text-rose-300 mb-1 flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-500 shrink-0" /> 2. DILARANG membersihkan Site Data / Cookies via CCleaner / Cleaner Apps
              </h5>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Pembersihan cache pihak ketiga saat status antrean masih <span className="font-mono text-[11px] font-bold">QUEUED</span> dapat menghilangkan transaksi lokal yang belum tersinkronisasi ke Cloud.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10">
              <h5 className="text-[13px] font-semibold text-rose-600 dark:text-rose-300 mb-1 flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-500 shrink-0" /> 3. DILARANG berbagi PIN kasir lintas loket
              </h5>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Setiap akun kasir terikat ketat pada 1 terminal (<strong>1 Akun = 1 Loket</strong>) demi menjaga akurasi Z-Report, komisi penjualan, dan tanggung jawab fisik kas laci.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10">
              <h5 className="text-[13px] font-semibold text-rose-600 dark:text-rose-300 mb-1 flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-500 shrink-0" /> 4. DILARANG menutup aplikasi langsung lewat tombol silang [X] browser
              </h5>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Wajib tekan <strong>&quot;Tutup Shift (Z-Report)&quot;</strong> atau tombol <strong>&quot;Keluar&quot;</strong> agar sinkronisasi penutup dan Auto-Backup Lokal (<span className="font-mono text-[11px]">.json</span>) selesai sempurna.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10">
              <h5 className="text-[13px] font-semibold text-rose-600 dark:text-rose-300 mb-1 flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-500 shrink-0" /> 5. DILARANG mengubah isi file cadangan .json secara manual
              </h5>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Setiap file snapshot backup dilindungi tanda tangan kriptografi <strong>SHA-256</strong>. Modifikasi manual akan merusak checksum dan menyebabkan proses Restore ditolak oleh Security Shield.
              </p>
            </div>
          </div>
        </AccordionItem>

        {/* MODUL 11: SOP KONFIGURASI MULTI-PROVIDER AI ENGINE (BYOK) & AUTO-FAILOVER */}
        <AccordionItem
          id="modul-11"
          moduleLabel="Modul 11"
          title="SOP Konfigurasi Multi-Provider AI Engine (BYOK) & Auto-Failover"
          badge="6 Provider AI"
          badgeTone="cyan"
          icon={Bot}
        >
          <div className="space-y-5 mt-4">
            {/* Bagian A: Daftar 6 Provider AI yang Didukung */}
            <div>
              <h4 className="text-[11px] uppercase tracking-widest font-mono font-bold text-cyan-500 mb-3">
                A. Daftar 6 Provider AI yang Didukung, Kegunaan &amp; Format Kunci
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-emerald-50/70 border-emerald-300' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`text-xs font-bold ${isLight ? 'text-emerald-950' : 'text-emerald-300'}`}>
                      1. Google Gemini
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-500 border border-emerald-500/35">
                      Rekomendasi Utama
                    </span>
                  </div>
                  <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    Gratis via <strong>Google AI Studio</strong> (<span className="font-mono">gemini-2.5-flash</span> / <span className="font-mono">gemini-4-hydrogen</span>). Direkomendasikan sebagai <strong>Engine Utama</strong>.
                  </p>
                  <div className={`mt-2 text-[10px] font-mono font-semibold ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>
                    Prefix: AIza... / AQ...
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/40 border-slate-700/80'}`}>
                  <div className={`text-xs font-bold mb-1 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                    2. OpenAI / ChatGPT
                  </div>
                  <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                    Menggunakan model <strong>GPT-4o Mini</strong> untuk analisis eksekutif dan pemetaan kolom CSV presisi tinggi.
                  </p>
                  <div className={`mt-2 text-[10px] font-mono font-semibold ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`}>
                    Prefix: sk-...
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/40 border-slate-700/80'}`}>
                  <div className={`text-xs font-bold mb-1 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                    3. Anthropic Claude
                  </div>
                  <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                    Menggunakan <strong>Claude 3.5 Haiku / Sonnet</strong> untuk penalaran laporan bisnis &amp; jawaban asisten yang terstruktur.
                  </p>
                  <div className={`mt-2 text-[10px] font-mono font-semibold ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`}>
                    Prefix: sk-ant-...
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/40 border-slate-700/80'}`}>
                  <div className={`text-xs font-bold mb-1 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                    4. DeepSeek
                  </div>
                  <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                    Menggunakan <strong>DeepSeek Chat Ekonomis</strong> dengan biaya token sangat rendah untuk penggunaan operasional harian.
                  </p>
                  <div className={`mt-2 text-[10px] font-mono font-semibold ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`}>
                    Prefix: sk-...
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-cyan-50/60 border-cyan-200' : 'bg-cyan-500/10 border-cyan-500/30'}`}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`text-xs font-bold ${isLight ? 'text-cyan-950' : 'text-cyan-300'}`}>
                      5. Groq
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-cyan-500/20 text-cyan-500 border border-cyan-500/35">
                      Cadangan Cepat
                    </span>
                  </div>
                  <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    <strong>Gratis &amp; Super Cepat</strong> dengan <strong>Llama 3.3</strong> (<span className="font-mono">llama-3.3-70b-versatile</span>), ideal sebagai cadangan Auto-Failover.
                  </p>
                  <div className={`mt-2 text-[10px] font-mono font-semibold ${isLight ? 'text-cyan-800' : 'text-cyan-400'}`}>
                    Prefix: gsk_...
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/40 border-slate-700/80'}`}>
                  <div className={`text-xs font-bold mb-1 ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                    6. OpenRouter
                  </div>
                  <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                    <strong>Multi-Model Gateway</strong> terpadu (<span className="font-mono">google/gemini-2.5-flash</span>) untuk akses lintas-vendor dari satu saldo akun.
                  </p>
                  <div className={`mt-2 text-[10px] font-mono font-semibold ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`}>
                    Prefix: sk-or-...
                  </div>
                </div>
              </div>
            </div>

            {/* Bagian B & C: Pengaturan Independen & Mode Kerja Bersama (Auto-Failover) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-indigo-50/60 border-indigo-200' : 'bg-indigo-500/10 border-indigo-500/30'}`}>
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span className={`text-[13px] font-bold ${isLight ? 'text-indigo-950' : 'text-indigo-300'}`}>
                    B. Cara Pengaturan &amp; Penyimpanan Independen
                  </span>
                </div>
                <ul className={`space-y-1.5 text-xs list-disc pl-4 leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <li>
                    Buka menu <strong>SuperAdmin → AI &amp; Smart Tools</strong> lalu pilih provider melalui dropdown <strong>&quot;Pilih Provider AI Utama&quot;</strong>.
                  </li>
                  <li>
                    Setiap provider memiliki slot penyimpanan kunci terpisah di browser (<code className="font-mono text-[11px]">apiKeysByProvider</code>) dan ikut tersinkronisasi di snapshot cloud Supabase (<code className="font-mono text-[11px]">jacs_erp_snapshots</code>).
                  </li>
                  <li>
                    Mengisi atau mengubah kunci pada provider baru <strong>tidak akan menghapus</strong> kunci provider lain yang sudah tersimpan sebelumnya.
                  </li>
                </ul>
              </div>

              <div className={`p-4 rounded-xl border space-y-2 ${isLight ? 'bg-emerald-50/60 border-emerald-200' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className={`text-[13px] font-bold ${isLight ? 'text-emerald-950' : 'text-emerald-300'}`}>
                    C. Cara Kerja &quot;Mode Kerja Bersama (Auto-Failover)&quot;
                  </span>
                </div>
                <ul className={`space-y-1.5 text-xs list-disc pl-4 leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  <li>
                    Toko dapat mengisi lebih dari 1 provider AI (contoh: <strong>Google Gemini</strong> sebagai Engine Utama, serta <strong>Groq</strong> atau <strong>OpenAI</strong> sebagai Cadangan), lalu mencentang <strong>Mode Kerja Bersama (Auto-Failover)</strong>.
                  </li>
                  <li>
                    Jika Engine Utama mengalami batas kuota (<span className="font-mono text-[11px] font-bold">HTTP 429</span>) atau gangguan jaringan, sistem otomatis mengalihkan permintaan <strong>JacS Assistant</strong>, <strong>AI Executive Advisor</strong>, dan <strong>AI Smart Mapper</strong> ke provider cadangan yang tersedia tanpa menghentikan operasional kasir maupun manajer.
                  </li>
                </ul>
              </div>
            </div>

            {/* Bagian D: Langkah Verifikasi & Keamanan */}
            <div className={`p-4 rounded-xl border ${isLight ? 'bg-amber-50/70 border-amber-300' : 'bg-amber-500/10 border-amber-500/30'}`}>
              <div className="flex items-center gap-2 mb-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                <span className={`text-[13px] font-bold ${isLight ? 'text-amber-950' : 'text-amber-300'}`}>
                  D. Langkah Verifikasi &amp; Keamanan API Key Toko
                </span>
              </div>
              <ol className={`space-y-1.5 text-xs list-decimal pl-5 leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                <li>
                  Setelah menempelkan API Key pada provider terpilih, <strong>selalu klik tombol &quot;Tes Koneksi [Provider]&quot;</strong> terlebih dahulu hingga muncul notifikasi hijau berhasil sebelum menekan <strong>&quot;Simpan Konfigurasi&quot;</strong>.
                </li>
                <li>
                  Pantau badge status pada header kartu (contoh: <code className="font-mono text-[11px] font-bold text-emerald-500">UTAMA: GEMINI • 2 CADANGAN SIAP</code>) untuk memastikan engine utama dan cadangan Auto-Failover siap pakai.
                </li>
                <li>
                  <strong>Jaga kerahasiaan kredensial:</strong> Jangan pernah membagikan API Key toko kepada pihak luar, grup publik, atau kasir reguler. Gunakan fitur ikon mata (Show/Hide) hanya saat verifikasi internal oleh SuperAdmin/Owner.
                </li>
              </ol>
            </div>
          </div>
        </AccordionItem>
      </div>

      {/* Footer / Copyright SOP V4.0 */}
      <div className={`text-center py-6 border-t ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
        <div className="flex flex-wrap items-center justify-center gap-2 mb-2">
          <ShieldCheck className="w-4 h-4 text-cyan-500 shrink-0" />
          <span className="text-[11px] uppercase tracking-widest font-mono font-bold text-slate-500 dark:text-slate-400">
            JACS RETAILOS ERP SOP V4.1 — JACS ENTERPRISE PRODUCTION READY
          </span>
        </div>
        <p className="text-[11px] font-normal tracking-wide text-slate-500 max-w-xl mx-auto leading-relaxed">
          Dokumen standar operasional ini bersifat resmi dan konfidensial, diperuntukkan bagi SuperAdmin, Manajemen Operasional, dan Tim Implementasi Produksi Multi-Industri.
        </p>
      </div>
        </div>
      )}

      {/* PRINT PREVIEW MODAL */}
      {showPrintPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-300 flex flex-col max-h-[92vh] overflow-hidden">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
              <div>
                <span className="text-[10px] font-mono text-cyan-400 font-bold uppercase">Pratinjau Cetak Dokumen A4</span>
                <h3 className="text-base font-bold">Pratinjau Cetak SOP &amp; Petunjuk Teknis</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExecutePrintNow}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer shadow-md"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Sekarang / Simpan PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFile}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer border border-slate-700"
                >
                  <span>Unduh File (.txt)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintPreview(false)}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold rounded-xl transition cursor-pointer border border-slate-700"
                >
                  Tutup Pratinjau
                </button>
              </div>
            </div>

            {/* Modal Paper Preview Body (A4 White Paper Style) */}
            <div className="flex-1 overflow-y-auto p-8 sm:p-12 bg-slate-100">
              <div className="max-w-3xl mx-auto bg-white text-slate-900 p-8 sm:p-12 shadow-xl rounded-xl border border-slate-200 font-sans space-y-6">
                {/* Kop Surat Resmi */}
                <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black uppercase text-slate-900">{storeName}</h2>
                    <p className="text-xs text-slate-600">Dokumen Resmi Standard Operating Procedure (SOP) &amp; Panduan Teknis ({storeName})</p>
                  </div>
                  <div className="text-right text-[11px] text-slate-600 font-mono">
                    Tanggal: {new Date().toLocaleDateString('id-ID')}<br/>
                    Entitas Aktif: {storeName}
                  </div>
                </div>

                <div className="space-y-4 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap font-mono">
                  {getSopSummaryText()}
                </div>

                {/* Signature Block */}
                <div className="pt-8 mt-8 border-t border-slate-200 flex justify-between items-end page-break-inside-avoid">
                  <div className="text-center w-48">
                    <p className="text-xs font-medium text-slate-700 mb-12">Disetujui Oleh (Pemilik Toko),</p>
                    <div className="border-b border-slate-900 mb-1"></div>
                    <p className="text-xs font-bold text-slate-900">Owner / Direktur Utama</p>
                  </div>
                  <div className="text-center w-48">
                    <p className="text-xs font-medium text-slate-700 mb-12">Diserahkan Oleh (Implementator),</p>
                    <div className="border-b border-slate-900 mb-1"></div>
                    <p className="text-xs font-bold text-slate-900">Super Admin / Manajer</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
