import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  BookOpen,
  Cloud,
  FileSpreadsheet,
  HardHat,
  CheckSquare,
  Square,
  Copy,
  Printer,
  Check,
  ShieldCheck,
  Server,
  Laptop,
  Terminal,
  Database,
  ExternalLink,
  Sparkles,
  X,
} from 'lucide-react';

interface DeploymentHandoverGuideTabProps {
  isDark?: boolean;
}

export const DeploymentHandoverGuideTab: React.FC<DeploymentHandoverGuideTabProps> = ({
  isDark = false,
}) => {
  const { businessProfile, showToast } = useApp();
  const [copied, setCopied] = useState<boolean>(false);
  const [showPrintPreview, setShowPrintPreview] = useState<boolean>(false);
  const [checklist, setChecklist] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: false,
    4: false,
    5: false,
  });

  const storeName = (
    businessProfile?.name ||
    businessProfile?.businessName ||
    'KHANSA SWALAYAN'
  ).trim();

  const toggleCheck = (id: number) => {
    setChecklist((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const fullNarrativeText = `
BUKU PANDUAN DEPLOYMENT & SERAH TERIMA (HANDOVER) — JACS RETAILOS ERP ENTERPRISE
Toko / Cabang: ${storeName}
Pengembang: Jacs Enterprise

BAGIAN A — MODE 1: CLOUD PRODUCTION (VERCEL + SUPABASE POSTGRESQL)
1. Buka URL produksi aplikasi di browser Google Chrome atau Microsoft Edge pada PC/Laptop kasir atau server toko.
2. Pasang aplikasi sebagai PWA Desktop: Klik menu titik tiga di pojok kanan atas browser -> Save and Share / Apps -> Pilih "Install RetailOS ERP as Desktop Shortcut" agar aplikasi berjalan di jendela mandiri (standalone app).
3. Konfigurasi Profil Browser Tetap: Dilarang menggunakan mode Incognito / Private Browsing atau membersihkan cache otomatis (Clear Cache) saat mode SHIFT_BATCH_ONLY atau Cloud Sync aktif agar data sesi tersimpan aman di localStorage.
4. Pengaturan Koneksi Cloud: Masuk ke panel SuperAdmin / Pengaturan Cloud, lalu masukkan Supabase Project URL dan Anon Key yang valid untuk mengaktifkan sinkronisasi real-time dua arah.

BAGIAN B — MODE 2: GOOGLE APPS SHEET (GAS + GOOGLE SHEETS BACKEND)
1. Salin template Google Sheets master dengan 13 kolom baku (ID, KODE_BARANG, KATEGORI, NAMA_PRODUK, VARIANT, SATUAN, STOK, HARGA_BELI, HARGA_JUAL, BRAND, MANUFACTURE, SUPLIER, STATUS).
2. Masuk ke Extensions -> Apps Script, lalu tempel skrip backend Code.gs yang disediakan Jacs Enterprise.
3. Lakukan Deploy -> New Deployment -> Web App (Execute as: Me, Who has access: Anyone).
4. Salin URL Web App GAS yang dihasilkan dan tempelkan ke menu konfigurasi backend Google Apps Script di aplikasi.

BAGIAN C — MODE 3: MODE LOKAL PC/LAPTOP (LOCAL-FIRST / OFFLINE STANDALONE)
1. Menjalankan aplikasi secara lokal di Laptop/PC kasir (baik melalui build statis Vite/Node.js maupun mode SHIFT_BATCH_ONLY saat jaringan internet terputus).
2. Prosedur Backup Berkala: Selalu lakukan Ekspor Data JSON/CSV dari menu Manajemen Data sebelum tutup toko setiap hari untuk arsip cadangan.
3. Pemulihan (Restore): Jika berpindah ke PC/Laptop baru, impor file cadangan JSON terakhir melalui modul Migrasi Data untuk memulihkan seluruh inventaris dan pelanggan seketika.

BAGIAN D — CHECKLIST SERAH TERIMA (HANDOVER SIGN-OFF)
1. [ ${checklist[1] ? 'X' : ' '} ] Ganti PIN / Password Default Super Admin & Supervisor.
2. [ ${checklist[2] ? 'X' : ' '} ] Impor Master Data Produk & Atur Nama Cabang Sesuai Profil Toko.
3. [ ${checklist[3] ? 'X' : ' '} ] Input Saldo Awal Stock Opname Fisik Gudang & Laci Kasir.
4. [ ${checklist[4] ? 'X' : ' '} ] Uji Coba Printer Thermal 80mm & Simulasi Transaksi POS / Void.
5. [ ${checklist[5] ? 'X' : ' '} ] Matikan Mode Demo Sandbox (?demo=1) Sebelum Operasional Resmi Toko.
  `.trim();

  const handleCopyNarrative = async () => {
    try {
      await navigator.clipboard.writeText(fullNarrativeText);
      setCopied(true);
      showToast('Narasi panduan Deployment & Handover berhasil disalin ke clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      showToast('Gagal menyalin narasi. Periksa izin browser.', 'warning');
    }
  };

  const handleOpenPrintPreview = () => {
    setShowPrintPreview(true);
  };

  const handleExecutePrintNow = () => {
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (printWindow) {
      const contentHtml = document.getElementById('printable-preview-handover')?.innerHTML || '';
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Dokumen Handover Serah Terima - JacS RetailOS ERP</title>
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
              <h1>JACS RETAILOS ERP ENTERPRISE</h1>
              <p>Dokumen Resmi Serah Terima Sistem &amp; Panduan Deployment (${storeName})</p>
            </div>
            <div style="text-align: right; font-size: 10px; color: #475569;">
              Tanggal: ${new Date().toLocaleDateString('id-ID')}<br/>
              Pengembang Tunggal: Jacs Enterprise
            </div>
          </div>
          <div>${contentHtml}</div>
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
    const blob = new Blob([fullNarrativeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `JacS_RetailOS_Handover_Guide_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File panduan berhasil diunduh sebagai cadangan (.txt).', 'success');
  };

  const completedCount = Object.values(checklist).filter(Boolean).length;

  return (
    <div className="space-y-6 font-sans">
      {/* Header & Action Toolbar */}
      <div
        className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDark
            ? 'bg-slate-900/70 border-cyan-500/40 text-white backdrop-blur-xl shadow-[0_0_20px_rgba(6,182,212,0.12)]'
            : 'bg-white border-cyan-500/70 text-slate-900 shadow-sm'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-600 dark:text-cyan-400">
            <HardHat className="w-4 h-4" />
            <span>EXECUTIVE HANDOVER &amp; DEPLOYMENT MANUAL</span>
          </div>
          <h2 className="text-lg font-bold tracking-tight">
            Panduan Instalasi &amp; Serah Terima Sistem (Owner / Super Admin)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
            Dokumen acuan resmi untuk konfigurasi Cloud Production (Vercel &amp; Supabase), Google Apps Script, mode offline lokal, dan checklist serah terima operasional toko ke pemilik baru.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleCopyNarrative}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              copied
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : isDark
                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Berhasil Disalin' : 'Salin Narasi Lengkap'}</span>
          </button>
          <button
            type="button"
            onClick={handleOpenPrintPreview}
            className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-md"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF Serah Terima</span>
          </button>
        </div>
      </div>

      <div id="printable-deployment-guide" className="space-y-6">
        {/* 4 SECTIONS GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* BAGIAN A — MODE 1: CLOUD PRODUCTION */}
          <section
            className={`p-5 rounded-2xl border space-y-3.5 ${
              isDark ? 'bg-slate-900/60 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-500/30">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Mode 1 (Rekomendasi Utama)
                </span>
                <h3 className="text-sm font-bold tracking-tight">
                  Cloud Production (Vercel + Supabase PostgreSQL)
                </h3>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                <span><strong>Akses URL Produksi:</strong> Buka tautan produksi resmi aplikasi melalui browser Google Chrome atau Microsoft Edge di PC kasir atau laptop manajer.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                <span><strong>Instalasi PWA Desktop:</strong> Klik ikon menu titik tiga di pojok kanan atas browser &rarr; Pilih <em>Save and Share</em> atau <em>Apps</em> &rarr; Klik <strong>Install RetailOS ERP as Desktop Shortcut</strong> agar aplikasi berjalan sebagai aplikasi native terpisah tanpa bilah alamat browser.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                <span><strong>Profil Browser Tetap:</strong> Jangan pernah menggunakan mode Incognito / Private Browsing atau membersihkan cache otomatis (Clear Cache) saat menggunakan mode <code>SHIFT_BATCH_ONLY</code> atau Cloud Sync agar token sesi dan antrean FIFO lokal aman.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">4</span>
                <span><strong>Koneksi Supabase:</strong> Masuk ke panel SuperAdmin, masukkan Supabase Project URL dan Anon Key pada pengaturan Dual-Backend untuk mengaktifkan database relasional PostgreSQL berbasis cloud.</span>
              </li>
            </ul>
          </section>

          {/* BAGIAN B — MODE 2: GOOGLE APPS SCRIPT */}
          <section
            className={`p-5 rounded-2xl border space-y-3.5 ${
              isDark ? 'bg-slate-900/60 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Mode 2 (Alternatif Google Sheets)
                </span>
                <h3 className="text-sm font-bold tracking-tight">
                  Google Apps Script (GAS + Google Sheets Backend)
                </h3>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                <span><strong>Template Google Sheets:</strong> Salin spreadsheet master dengan 13 kolom baku wajib (ID, KODE_BARANG, KATEGORI, NAMA_PRODUK, VARIANT, SATUAN, STOK, HARGA_BELI, HARGA_JUAL, BRAND, MANUFACTURE, SUPLIER, STATUS).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                <span><strong>Pasang Skrip Code.gs:</strong> Buka menu <em>Extensions &rarr; Apps Script</em> di Google Sheets, hapus kode lama, lalu tempel skrip backend <code>Code.gs</code> yang disediakan oleh Jacs Enterprise.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                <span><strong>Deployment Web App:</strong> Klik <em>Deploy &rarr; New Deployment</em> (Select type: Web App). Atur <em>Execute as: Me</em> dan <em>Who has access: Anyone</em> (Siapa saja). Salin URL Web App yang dihasilkan.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">4</span>
                <span><strong>Tautkan ke Aplikasi:</strong> Tempelkan URL Web App Google Apps Script ke kolom konfigurasi GAS di menu Pengaturan / Dual-Backend aplikasi.</span>
              </li>
            </ul>
          </section>

          {/* BAGIAN C — MODE 3: MODE LOKAL PC/LAPTOP */}
          <section
            className={`p-5 rounded-2xl border space-y-3.5 ${
              isDark ? 'bg-slate-900/60 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30">
                <Laptop className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Mode 3 (Local-First / Offline Standalone)
                </span>
                <h3 className="text-sm font-bold tracking-tight">
                  Mode Lokal PC/Laptop Kasir &amp; Backup Berkelanjutan
                </h3>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                <span><strong>Operasional Tanpa Internet:</strong> Jalankan aplikasi secara lokal di Laptop/PC kasir (menggunakan server lokal atau mode <code>SHIFT_BATCH_ONLY</code>). Seluruh transaksi disimpan aman di antrean FIFO lokal.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                <span><strong>Prosedur Backup Berkala:</strong> Wajib melakukan ekspor data (Backup JSON / CSV) dari menu Master Data / Migrasi sebelum tutup toko setiap hari untuk arsip pemulihan darurat.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                <span><strong>Pemulihan (Restore) ke PC Baru:</strong> Apabila mengganti PC kasir baru, buka modul Migrasi Data / Backup lalu unggah file cadangan JSON terakhir untuk memulihkan seluruh struktur produk, pelanggan, dan riwayat seketika.</span>
              </li>
            </ul>
          </section>

          {/* BAGIAN D — CHECKLIST SERAH TERIMA (HANDOVER SIGN-OFF) */}
          <section
            className={`p-5 rounded-2xl border space-y-3.5 ${
              isDark ? 'bg-slate-900/60 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center border border-purple-500/30">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                    Sign-Off Dokumen Serah Terima
                  </span>
                  <h3 className="text-sm font-bold tracking-tight">
                    Checklist Serah Terima Toko ({completedCount}/5 Selesai)
                  </h3>
                </div>
              </div>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-300">
                {Math.round((completedCount / 5) * 100)}% Selesai
              </span>
            </div>

            <div className="space-y-2 text-xs">
              {[
                { id: 1, title: 'Ganti PIN / Password Default Super Admin & Supervisor' },
                { id: 2, title: 'Impor Master Data Produk & Atur Nama Cabang sesuai Profil Toko' },
                { id: 3, title: 'Input Saldo Awal Stock Opname Fisik Gudang & Laci Kasir' },
                { id: 4, title: 'Uji Coba Printer Thermal 80mm & Simulasi Transaksi POS / Void' },
                { id: 5, title: 'Matikan Mode Demo Sandbox (?demo=1) Sebelum Operasional Resmi Toko' },
              ].map((item) => {
                const checked = checklist[item.id];
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleCheck(item.id)}
                    className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition cursor-pointer select-none ${
                      checked
                        ? 'bg-purple-500/15 border-purple-500/40 text-purple-200 line-through opacity-85'
                        : isDark
                        ? 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-200'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-800'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-purple-400 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className="font-medium">
                      {item.id}. {item.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* PRINT PREVIEW MODAL */}
      {showPrintPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-300 flex flex-col max-h-[92vh] overflow-hidden">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
              <div>
                <span className="text-[10px] font-mono text-cyan-400 font-bold uppercase">Pratinjau Cetak Dokumen A4</span>
                <h3 className="text-base font-bold">Pratinjau Cetak Handover &amp; Deployment Guide</h3>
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
              <div id="printable-preview-handover" className="max-w-3xl mx-auto bg-white text-slate-900 p-8 sm:p-12 shadow-xl rounded-xl border border-slate-200 font-sans space-y-6">
                {/* Kop Surat Resmi */}
                <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-black uppercase text-slate-900">JACS RETAILOS ERP ENTERPRISE</h2>
                    <p className="text-xs text-slate-600">Dokumen Resmi Serah Terima Sistem &amp; Panduan Deployment ({storeName})</p>
                  </div>
                  <div className="text-right text-[11px] text-slate-600 font-mono">
                    Tanggal: {new Date().toLocaleDateString('id-ID')}<br/>
                    Pengembang Tunggal: Jacs Enterprise
                  </div>
                </div>

                <div className="space-y-4 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap font-mono">
                  {fullNarrativeText}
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
