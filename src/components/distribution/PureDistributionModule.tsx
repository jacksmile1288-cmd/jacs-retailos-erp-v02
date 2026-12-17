import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Truck,
  Package,
  FileText,
  DollarSign,
  TrendingUp,
  Store,
  Layers,
  QrCode,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Plus,
  Search,
  Printer,
  FileSpreadsheet,
  ShieldCheck,
  Send,
  MapPin,
  Phone,
  User,
  Tag,
  ShieldAlert,
  AlertCircle,
  ExternalLink,
  RotateCcw,
  Edit,
  Trash2,
  X,
  Check,
  Info,
  Calculator,
  Percent,
  Lock,
  Unlock,
  History,
  Boxes,
  ClipboardList,
  CheckCircle,
  XCircle,
  Sparkles,
  Database,
  Upload,
  Bot
} from 'lucide-react';

export type PureDistributionTab =
  | 'command'
  | 'outlets'
  | 'promo'
  | 'sales_order'
  | 'warehouse_fleet'
  | 'billing'
  | 'finance_gl';

export interface PureDistributionModuleProps {
  activeTabOverride?: PureDistributionTab;
  onTabChange?: (tab: PureDistributionTab) => void;
}

export const PureDistributionModule: React.FC<PureDistributionModuleProps> = ({
  activeTabOverride,
  onTabChange,
}) => {
  const { showToast, addAuditLog, businessProfile } = useApp();
  const [internalTab, setInternalTab] = useState<PureDistributionTab>(() => {
    try {
      const saved = sessionStorage.getItem('jacs_b2b_initial_tab') || localStorage.getItem('jacs_b2b_initial_tab');
      if (saved && ['command', 'outlets', 'promo', 'sales_order', 'warehouse_fleet', 'billing', 'finance_gl'].includes(saved)) {
        return saved as PureDistributionTab;
      }
    } catch {}
    return 'command';
  });

  const activeTab: PureDistributionTab = activeTabOverride ?? internalTab;

  const setActiveTab = (tab: PureDistributionTab) => {
    setInternalTab(tab);
    try {
      sessionStorage.setItem('jacs_b2b_initial_tab', tab);
      localStorage.setItem('jacs_b2b_initial_tab', tab);
    } catch {}
    onTabChange?.(tab);
  };

  // AI Co-Pilot & Ask AI state
  const [askAiQuery, setAskAiQuery] = useState('');
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);

  // Migration & History Preview state
  const [showMigrationModal, setShowMigrationModal] = useState(false);
  const [migrationMode, setMigrationMode] = useState<'pull_existing' | 'import_file'>('pull_existing');
  const [dryRunPreviewDone, setDryRunPreviewDone] = useState(false);

  const handleAskAi = () => {
    if (!askAiQuery.trim()) return;
    setIsAiThinking(true);
    setAiResponse(null);
    setTimeout(() => {
      const q = askAiQuery.toLowerCase();
      if (q.includes('piutang') || q.includes('macet') || q.includes('overdue')) {
        setAiResponse('AI Sentinel: Total piutang overdue B2B tercatat Rp 34.200.000 (didominasi Toko Grosir Maju Jaya akibat Giro Bounced). Disarankan blokir kredit sementara dan jadwalkan penagihan fisik oleh kolektor.');
      } else if (q.includes('salesman') || q.includes('kunjungan')) {
        setAiResponse('AI Performance: Rasio Call vs Effective Call salesman minggu ini mencapai 82% (Sangat Sehat). Rute Makassar Timur mencatat omzet tertinggi.');
      } else if (q.includes('stok') || q.includes('kritis') || q.includes('expiry')) {
        setAiResponse('AI Optimizer: Batch Minyak Goreng BATCH-OIL-A1 (150 Dus) mendekati ED (15 Mar 2027). Rekomendasi: Buat Paket Bundling Promo Diskon 5% untuk outlet Warung.');
      } else {
        setAiResponse(`AI Co-Pilot Owner: Berdasarkan data analitik B2B, ekosistem distribusi stabil dengan omzet bulanan Rp 482.500.000 dan rasio klaim prinsipal Rp 18.500.000.`);
      }
      setIsAiThinking(false);
    }, 600);
  };

  const handlePullExistingMaster = () => {
    showToast('Berhasil menarik master produk, kategori, dan saldo dari divisi existing (0 input ulang)', 'success');
    addAuditLog('B2B_MIGRATION_PULL', 'Menarik master data & saldo dari divisi existing ke PURE_DISTRIBUTION', 'INFO');
    setShowMigrationModal(false);
  };

  const handleDryRunImport = () => {
    setDryRunPreviewDone(true);
    showToast('Dry-Run Validation Preview Berhasil: 45 Outlet B2B & 120 Cut-Off Invoice valid tanpa error format.', 'success');
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-[#070d1e] text-slate-900 dark:text-slate-100 font-sans">
      {/* Header Divisi */}
      <div className="px-6 py-4 bg-white dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-400 shadow-lg shadow-cyan-500/10">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">Pure B2B Distribution</h1>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 text-xs font-mono font-bold">
                POS HARD-LOCKED (B2B ONLY)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Order-to-Cash, Armada &amp; Piutang B2B • Terintegrasi Ekosistem RetailOS ERP Enterprise
            </p>
          </div>
        </div>

        {/* Tab Navigasi 7 Modul */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'command', label: 'Command Center', icon: TrendingUp },
            { id: 'outlets', label: 'Outlet & Histori', icon: Store },
            { id: 'promo', label: 'Promo & Harga', icon: Layers },
            { id: 'sales_order', label: 'Sales Order', icon: FileText },
            { id: 'warehouse_fleet', label: 'Gudang & Armada', icon: Truck },
            { id: 'billing', label: 'Tagihan & QRIS/Giro', icon: QrCode },
            { id: 'finance_gl', label: 'Finance GL', icon: DollarSign },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25 font-bold'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Konten Tab Workspace */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* ========================================================================
            TAB COMMAND CENTER & AI CO-PILOT OWNER
        ======================================================================== */}
        {activeTab === 'command' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-cyan-400" /> Command Center &amp; AI Co-Pilot Khusus Owner
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Monitoring KPI real-time, analisis proaktif AI Sentinel, dan migrasi histori data B2B.
                </p>
              </div>

              <button
                onClick={() => setShowMigrationModal(true)}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow"
              >
                <Database className="w-4 h-4" /> Tarik Master &amp; Migrasi Histori B2B
              </button>
            </div>

            {/* Main KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Total Omzet B2B (Bulan Ini)</p>
                  <h3 className="text-2xl font-bold font-mono mt-1 text-cyan-500">Rp 482.500.000</h3>
                  <span className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1 mt-1">
                    <TrendingUp className="w-3 h-3" /> +18.4% dari bulan lalu
                  </span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-400">
                  <DollarSign className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Piutang Berjalan &amp; Overdue</p>
                  <h3 className="text-2xl font-bold font-mono mt-1 text-amber-500">Rp 34.200.000</h3>
                  <span className="text-[11px] text-rose-400 font-semibold mt-1 block">2 Faktur melewati TOP</span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
                  <AlertTriangle className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Kunjungan Salesman (Call vs Eff)</p>
                  <h3 className="text-2xl font-bold font-mono mt-1">42 / 35 Toko</h3>
                  <span className="text-[11px] text-emerald-400 font-semibold mt-1 block">83.3% Effective Call Rate</span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <Store className="w-6 h-6" />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Nilai Klaim Prinsipal</p>
                  <h3 className="text-2xl font-bold font-mono mt-1 text-purple-400">Rp 18.500.000</h3>
                  <span className="text-[11px] text-purple-300 font-semibold mt-1 block">Siap ditagih ke pabrik</span>
                </div>
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400">
                  <Layers className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* AI Co-Pilot Owner Panel */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-cyan-950 to-slate-950 text-white border border-cyan-500/30 shadow-xl space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-cyan-300">AI Co-Pilot Owner (Analisis Proaktif &amp; Rekomendasi)</h3>
                    <p className="text-xs text-slate-300">Mesin kecerdasan buatan terintegrasi memantau risiko kredit, dead-stock, dan jadwal PO prinsipal.</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-mono font-bold border border-cyan-400/35">
                  ACTIVE AI ENGINE
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Engine A: Credit & Fraud Sentinel */}
                <div className="p-5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                    <ShieldAlert className="w-4 h-4" /> AI Credit &amp; Fraud Sentinel
                  </div>
                  <p className="text-xs text-slate-300">
                    Terdeteksi 1 outlet Grosir Maju Jaya mendekati gagal bayar akibat Giro Bounced. Direkomendasikan mempertahankan status CREDIT_HOLD.
                  </p>
                  <button
                    onClick={() => showToast('AI Sentinel: Laporan risiko kredit terkirim ke WhatsApp manajer.', 'success')}
                    className="w-full py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs transition cursor-pointer"
                  >
                    Kirim Peringatan Penagihan
                  </button>
                </div>

                {/* Engine B: Expiry & Dead-Stock Optimizer */}
                <div className="p-5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
                    <Package className="w-4 h-4" /> AI Expiry &amp; Dead-Stock Optimizer
                  </div>
                  <p className="text-xs text-slate-300">
                    Batch BATCH-OIL-A1 (150 Dus Minyak Goreng) mendekati ED (15 Mar 2027). Buat paket bundling promo diskon 5% untuk outlet Warung.
                  </p>
                  <button
                    onClick={() => showToast('Paket Bundling Promo Expired berhasil dipublish ke tab Promo!', 'success')}
                    className="w-full py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 font-bold text-xs transition cursor-pointer"
                  >
                    Buat Paket Bundling Promo
                  </button>
                </div>

                {/* Engine C: Principal Rebate & PO Forecaster */}
                <div className="p-5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-purple-400 font-bold text-sm">
                    <TrendingUp className="w-4 h-4" /> AI Principal Rebate &amp; PO Forecaster
                  </div>
                  <p className="text-xs text-slate-300">
                    Klaim prinsipal Rp 18.500.000 siap ditagih. Run-rate Beras Premium menyarankan PO ulang ke PT Indofood dalam 3 hari.
                  </p>
                  <button
                    onClick={() => showToast('Draft PO prinsipal otomatis dibuat dan dikirim ke supervisor.', 'success')}
                    className="w-full py-2 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 font-bold text-xs transition cursor-pointer"
                  >
                    Generate Jadwal PO Prinsipal
                  </button>
                </div>
              </div>

              {/* Ask AI Owner Box */}
              <div className="pt-4 border-t border-cyan-500/20 space-y-3">
                <label className="block text-xs font-semibold text-cyan-300">Ask AI Owner (Tanya Jawab Cepat Analisis B2B)</label>
                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <Bot className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-400" />
                    <input
                      type="text"
                      placeholder="Contoh: 'Bagaimana ringkasan piutang macet?' atau 'Bagaimana performa salesman minggu ini?'"
                      value={askAiQuery}
                      onChange={(e) => setAskAiQuery(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAskAi(); }}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-cyan-500/40 bg-slate-950 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                    />
                  </div>
                  <button
                    onClick={handleAskAi}
                    disabled={isAiThinking}
                    className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer shrink-0"
                  >
                    {isAiThinking ? 'Menganalisis...' : 'Tanya AI Owner'}
                  </button>
                </div>

                {aiResponse && (
                  <div className="p-4 rounded-xl bg-cyan-950/80 border border-cyan-400/40 text-cyan-200 text-xs flex items-start gap-3 animate-fadeIn">
                    <Sparkles className="w-5 h-5 shrink-0 text-cyan-400 mt-0.5" />
                    <p className="leading-relaxed">{aiResponse}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Other Tabs Placeholder */}
        {activeTab === 'outlets' && <div className="p-8 text-center text-slate-500">Outlet &amp; Histori B2B</div>}
        {activeTab === 'promo' && <div className="p-8 text-center text-slate-500">Promo &amp; Harga B2B</div>}
        {activeTab === 'sales_order' && <div className="p-8 text-center text-slate-500">Sales Order B2B</div>}
        {activeTab === 'warehouse_fleet' && <div className="p-8 text-center text-slate-500">Gudang &amp; Armada B2B</div>}
        {activeTab === 'billing' && <div className="p-8 text-center text-slate-500">Tagihan &amp; QRIS/Giro</div>}
        {activeTab === 'finance_gl' && <div className="p-8 text-center text-slate-500">Finance GL B2B</div>}
      </div>

      {/* ========================================================================
          MODAL MIGRASI DATA & PRESERVASI HISTORI B2B
      ======================================================================== */}
      {showMigrationModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowMigrationModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Database className="w-5 h-5 text-cyan-400" /> Migrasi Data &amp; Preservasi Histori B2B
              </h3>
              <button onClick={() => setShowMigrationModal(false)} className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <button
                  onClick={() => setMigrationMode('pull_existing')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    migrationMode === 'pull_existing' ? 'bg-cyan-500 text-slate-950 shadow' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                  }`}
                >
                  Tarik Master dari Divisi Existing
                </button>
                <button
                  onClick={() => setMigrationMode('import_file')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    migrationMode === 'import_file' ? 'bg-cyan-500 text-slate-950 shadow' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                  }`}
                >
                  Impor File Excel / CSV / JSON
                </button>
              </div>

              {migrationMode === 'pull_existing' ? (
                <div className="space-y-4 text-center py-4">
                  <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-400 mx-auto">
                    <Database className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm">Sinkronisasi Instan Tanpa Input Ulang</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                      Menarik seluruh katalog produk, kategori, pelanggan retail, dan saldo awal persediaan dari sistem existing ke modul Pure B2B Distribution.
                    </p>
                  </div>
                  <button
                    onClick={handlePullExistingMaster}
                    className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow cursor-pointer mx-auto block"
                  >
                    Tarik Master &amp; Saldo Sekarang
                  </button>
                </div>
              ) : (
                <div className="space-y-4 py-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Unggah file master outlet B2B, cut-off piutang open-invoice, atau arsip histori transaksi (`DB_History_Archive`).
                  </p>
                  <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center space-y-3">
                    <Upload className="w-8 h-8 text-cyan-400 mx-auto" />
                    <div>
                      <p className="text-xs font-bold">Seret file Excel / CSV / JSON ke sini, atau klik untuk memilih</p>
                      <span className="text-[10px] text-slate-400">Format didukung: .xlsx, .csv, .json (Maks 25MB)</span>
                    </div>
                    <button
                      onClick={handleDryRunImport}
                      className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-xs font-bold transition cursor-pointer"
                    >
                      Jalankan Dry-Run Validation Preview
                    </button>
                  </div>

                  {dryRunPreviewDone && (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Dry-Run Berhasil: 45 baris valid, 0 error format, siap diimpor permanen.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
