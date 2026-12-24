import React, { useState, useMemo } from 'react';
import {
  DollarSign,
  BookOpen,
  Search,
  Plus,
  Download,
  CheckCircle2,
  Clock,
  TrendingUp,
  Landmark,
  FileText,
  Scale,
  X,
  Check,
  ShieldCheck,
  Calculator,
  Calendar,
  Printer,
  MessageCircle,
  Lock,
  Unlock,
  RotateCcw,
  Trash2,
  ShieldAlert,
  ChevronDown,
  FileSpreadsheet,
  Play,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  usePureB2b,
  formatIDR,
  B2bCoaAccount,
  JournalSourceType,
  B2bAccountingPeriod,
} from '../../context/PureB2bContext';
import {
  B2bDocumentPrintModal,
  B2bPrintableDocument,
  buildFinanceGlReportPrintDoc,
  buildSingleJournalPrintDoc,
  downloadB2bDocumentPdf,
  shareB2bDocumentWhatsApp,
} from './B2bDocumentPrintModal';
import {
  resolveRbacRole,
  canReverseB2bJournal,
  canManageClosingPeriod,
  isOwnerReadOnlyOperational,
} from '../../utils/rbacPermissions';
import {
  getFinanceSensitiveActionPolicy,
  useFinancialPrivacyMask,
} from '../../utils/privacyMask';

const ACCOUNTING_PERIODS: Array<{ id: B2bAccountingPeriod; label: string }> = [
  { id: 'DES_2026', label: 'Desember 2026' },
  { id: 'Q4_2026', label: 'Kuartal Q4 2026' },
  { id: 'YTD_2026', label: 'YTD 2026' },
];

export interface B2bFinanceGlTabProps {
  forcedSubTab?: 'journals' | 'coa' | 'statements' | 'rerun_gl';
  hideSubTabSwitcher?: boolean;
}

export const B2bFinanceGlTab: React.FC<B2bFinanceGlTabProps> = ({
  forcedSubTab,
  hideSubTabSwitcher = false,
}) => {
  const { showToast, currentUser, isSuperAdminAuthenticated } = useApp();
  const activeRbacRole = resolveRbacRole(currentUser, isSuperAdminAuthenticated);
  const canReverseJournal = canReverseB2bJournal(activeRbacRole);
  const canToggleClosing = canManageClosingPeriod(activeRbacRole);
  const isOwnerReadOnly = isOwnerReadOnlyOperational(activeRbacRole);
  const financePolicy = getFinanceSensitiveActionPolicy(activeRbacRole);
  const { isMasked, maskIdr } = useFinancialPrivacyMask();
  const maskedIdr = (value: number) => maskIdr(value, formatIDR);
  const {
    state,
    liveCoaAccounts,
    financialSummary,
    createManualJournal,
    postDraftJournal,
    reversePostedJournal,
    deleteDraftJournal,
    toggleClosingPeriod,
    glQueueItems,
    reRunBlockedGlItem,
  } = usePureB2b();

  // Sub-tabs & filters
  const [internalSubTab, setInternalSubTab] = useState<'journals' | 'coa' | 'statements' | 'rerun_gl'>(
    forcedSubTab ?? 'journals'
  );
  const [overrideToRerun, setOverrideToRerun] = useState<boolean>(() => {
    try {
      if (sessionStorage.getItem('jacs_b2b_gl_focus_tab') === 'rerun_gl') {
        sessionStorage.removeItem('jacs_b2b_gl_focus_tab');
        return true;
      }
    } catch {}
    return false;
  });

  React.useEffect(() => {
    const onOpenRerun = () => {
      if (!financePolicy.canRunGlReRun) {
        showToast('Akses Ditolak: Re-Run GL khusus MANAGER / FINANCE.', 'warning');
        return;
      }
      try {
        sessionStorage.removeItem('jacs_b2b_gl_focus_tab');
      } catch {}
      setOverrideToRerun(true);
    };
    const onOpenManual = () => {
      if (!financePolicy.canCreateManualJournal) {
        showToast('Akses Ditolak: Buat Jurnal Manual khusus MANAGER / FINANCE.', 'warning');
        return;
      }
      setOverrideToRerun(false);
      setShowManualModal(true);
    };
    const onOpenExport = () => {
      if (!financePolicy.canExportGl) {
        showToast('Akses Ditolak: Ekspor Laporan GL di luar hak akses.', 'warning');
        return;
      }
      if (isMasked) {
        showToast('Privacy Mask ON: buka PIN 6 digit sebelum ekspor laporan.', 'warning');
        return;
      }
      setShowExportMenu(true);
    };
    const onFocusClosing = () => {
      document.getElementById('b2b-closing-period-panel')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    };
    window.addEventListener('jacs_open_b2b_rerun_gl', onOpenRerun);
    window.addEventListener('jacs_open_manual_journal', onOpenManual);
    window.addEventListener('jacs_open_gl_export', onOpenExport);
    window.addEventListener('jacs_focus_closing_period', onFocusClosing);
    return () => {
      window.removeEventListener('jacs_open_b2b_rerun_gl', onOpenRerun);
      window.removeEventListener('jacs_open_manual_journal', onOpenManual);
      window.removeEventListener('jacs_open_gl_export', onOpenExport);
      window.removeEventListener('jacs_focus_closing_period', onFocusClosing);
    };
  }, [financePolicy.canRunGlReRun, financePolicy.canCreateManualJournal, financePolicy.canExportGl, isMasked, showToast]);

  const [coaOverridesByDraft, setCoaOverridesByDraft] = useState<
    Record<string, { debitAccountCode: string; creditAccountCode: string }>
  >({});

  const activeSubTab = overrideToRerun ? 'rerun_gl' : (forcedSubTab ?? internalSubTab);
  const setActiveSubTab = (tab: 'journals' | 'coa' | 'statements' | 'rerun_gl') => {
    if (tab === 'rerun_gl') {
      setOverrideToRerun(true);
    } else {
      setOverrideToRerun(false);
    }
    setInternalSubTab(tab);
  };

  const blockedGlCount = useMemo(
    () => (glQueueItems || []).filter((q) => q.status === 'BLOCKED_COA_MAPPING').length,
    [glQueueItems]
  );
  const pendingReviewGlCount = useMemo(
    () => (glQueueItems || []).filter((q) => q.status === 'PENDING_GL_REVIEW').length,
    [glQueueItems]
  );
  const totalGlActionRequired = blockedGlCount + pendingReviewGlCount;
  const [periodFilter, setPeriodFilter] = useState<'ALL' | B2bAccountingPeriod>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | JournalSourceType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Account Ledger Drawer/Modal, Export Dropdown & Universal Print Preview Modal
  const [selectedLedgerCoa, setSelectedLedgerCoa] = useState<B2bCoaAccount | null>(null);
  const [printDoc, setPrintDoc] = useState<B2bPrintableDocument | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Manual Journal Modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [journalForm, setJournalForm] = useState<{
    date: string;
    period: B2bAccountingPeriod;
    referenceNo: string;
    description: string;
    debitAccountCode: string;
    creditAccountCode: string;
    amount: number;
    postImmediately: boolean;
  }>({
    date: '17 Des 2026',
    period: 'DES_2026',
    referenceNo: '',
    description: '',
    debitAccountCode: '6101',
    creditAccountCode: '1102',
    amount: 2500000,
    postImmediately: true,
  });

  const getCoaName = (code: string) => {
    const found = liveCoaAccounts.find((a) => a.code === code);
    return found ? `${found.code} — ${found.name}` : code;
  };

  // Filtered Journals
  const filteredJournals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.journals.filter((j) => {
      if (periodFilter !== 'ALL' && j.period !== periodFilter) return false;
      if (sourceFilter !== 'ALL' && j.sourceType !== sourceFilter) return false;
      if (!q) return true;
      return (
        j.journalNo.toLowerCase().includes(q) ||
        j.referenceNo.toLowerCase().includes(q) ||
        j.description.toLowerCase().includes(q) ||
        j.debitAccountCode.includes(q) ||
        j.creditAccountCode.includes(q) ||
        getCoaName(j.debitAccountCode).toLowerCase().includes(q) ||
        getCoaName(j.creditAccountCode).toLowerCase().includes(q)
      );
    });
  }, [state.journals, periodFilter, sourceFilter, searchQuery, liveCoaAccounts]);

  // Filtered COA
  const filteredCoa = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return liveCoaAccounts.filter((a) => {
      if (!q) return true;
      return (
        a.code.includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [liveCoaAccounts, searchQuery]);

  // Ledger lines for clicked COA account
  const ledgerLines = useMemo(() => {
    if (!selectedLedgerCoa) return [];
    return state.journals.filter(
      (j) =>
        j.debitAccountCode === selectedLedgerCoa.code ||
        j.creditAccountCode === selectedLedgerCoa.code
    );
  }, [selectedLedgerCoa, state.journals]);

  const handleSubmitManualJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!financePolicy.canCreateManualJournal) {
      showToast(
        isOwnerReadOnly
          ? 'Mode Audit Read-Only (OWNER): Posting jurnal manual hanya dapat dilakukan oleh Finance / Manager.'
          : `Akses Ditolak: Peran ${activeRbacRole} tidak memiliki izin Buat Jurnal Manual.`,
        'error'
      );
      return;
    }
    if (!journalForm.description.trim()) {
      showToast('Keterangan jurnal manual wajib diisi.', 'warning');
      return;
    }
    if (journalForm.debitAccountCode === journalForm.creditAccountCode) {
      showToast('Akun Debit dan Akun Kredit tidak boleh sama.', 'error');
      return;
    }
    createManualJournal(journalForm);
    setShowManualModal(false);
    setJournalForm((prev) => ({ ...prev, referenceNo: '', description: '' }));
  };

  const currentPeriodLabel =
    periodFilter === 'ALL'
      ? 'Semua Periode (Des 2026 / YTD)'
      : ACCOUNTING_PERIODS.find((p) => p.id === periodFilter)?.label || periodFilter;

  const buildOfficialGlReport = () =>
    buildFinanceGlReportPrintDoc(
      filteredJournals,
      liveCoaAccounts,
      financialSummary,
      currentPeriodLabel
    );

  const handleExportCsv = () => {
    if (!financePolicy.canExportGl) {
      showToast(`Akses Ditolak: Peran ${activeRbacRole} tidak memiliki hak Ekspor Laporan GL.`, 'warning');
      return;
    }
    if (isMasked) {
      showToast('Privacy Mask ON: buka PIN 6 digit sebelum mengekspor data finansial.', 'warning');
      return;
    }
    const rows = [
      ['No Jurnal', 'Tanggal', 'Periode', 'Referensi', 'Sumber', 'Keterangan', 'Akun Debit', 'Akun Kredit', 'Nominal', 'Status'],
      ...filteredJournals.map((j) => [
        j.journalNo,
        j.date,
        j.period,
        j.referenceNo,
        j.sourceType,
        `"${j.description.replace(/"/g, '""')}"`,
        `"${getCoaName(j.debitAccountCode)}"`,
        `"${getCoaName(j.creditAccountCode)}"`,
        String(j.amount),
        j.status,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PureB2B_FinanceGL_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExportMenu(false);
    showToast(`Laporan Buku Besar GL (${filteredJournals.length} jurnal) berhasil diekspor ke CSV.`, 'success');
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* 1. HEADER AKSI */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h3 className="font-bold text-base flex items-center gap-2 text-slate-900 dark:text-white">
            <BookOpen className="w-5 h-5 text-cyan-500" />
            Finance General Ledger (Auto-GL), COA, Laba Rugi &amp; Neraca Real-Time
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Dilengkapi kontrol Periode Tutup Buku, imutabilitas Jurnal Posted (wajib Jurnal Pembalik/Reversal), dan cetak/PDF Laporan Resmi.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {financePolicy.canRunGlReRun ? (
            <button
              type="button"
              onClick={() => setOverrideToRerun((prev) => !prev)}
              className={`px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border transition cursor-pointer ${
                activeSubTab === 'rerun_gl'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                  : totalGlActionRequired > 0
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border-amber-500/40'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              {activeSubTab === 'rerun_gl' ? (
                <>
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali ke Buku Besar</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Re-Run GL ({totalGlActionRequired})</span>
                </>
              )}
            </button>
          ) : financePolicy.isReadOnlyAudit ? (
            <button
              type="button"
              disabled
              className="px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 cursor-not-allowed"
              title="Re-Run GL terkunci pada Mode Audit Read-Only (OWNER)"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Re-Run GL</span>
            </button>
          ) : null}

          {/* Ekspor Laporan GL Dropdown (terikat RBAC & Privacy Mask) */}
          {financePolicy.canExportGl && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (isMasked) {
                    showToast('Privacy Mask ON: buka PIN 6 digit di navbar sebelum ekspor laporan GL.', 'warning');
                    return;
                  }
                  setShowExportMenu((prev) => !prev);
                }}
                className={`px-4 py-2.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition ${
                  isMasked
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 cursor-pointer'
                }`}
                title={isMasked ? 'Privacy Mask ON — buka PIN 6 digit untuk ekspor' : 'Ekspor Laporan GL'}
              >
                {isMasked ? <Lock className="w-4 h-4 text-amber-500" /> : <Download className="w-4 h-4 text-cyan-500" />}
                <span>Ekspor Laporan GL</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {showExportMenu && !isMasked && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-2 z-40 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintDoc(buildOfficialGlReport());
                      setShowExportMenu(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-cyan-500/10 text-left font-bold flex items-center gap-2.5 text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-cyan-500 shrink-0" />
                    <div>
                      <div>Cetak / Print Preview Resmi</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        P&amp;L + Neraca + Ringkasan COA + Jurnal (A4)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      downloadB2bDocumentPdf(buildOfficialGlReport(), 'A4');
                      setShowExportMenu(false);
                      showToast('PDF Laporan Keuangan Resmi (P&L + Neraca + COA) berhasil diunduh.', 'success');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-indigo-500/10 text-left font-bold flex items-center gap-2.5 text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div>
                      <div>Download PDF Laporan Resmi</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        Berkop Entitas Toko Aktif &amp; Stempel Balance
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-emerald-500/10 text-left font-bold flex items-center gap-2.5 text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div>
                      <div>Ekspor Data Jurnal (CSV)</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        Format Excel / Spreadsheet ({filteredJournals.length} jurnal)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      shareB2bDocumentWhatsApp(buildOfficialGlReport(), showToast);
                      setShowExportMenu(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl hover:bg-emerald-500/10 text-left font-bold flex items-center gap-2.5 text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div>
                      <div>Kirim Ringkasan GL via WhatsApp</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        Kirim Omzet, Kas, AR &amp; Laba Bersih
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {financePolicy.canCreateManualJournal ? (
            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Buat Jurnal Manual</span>
            </button>
          ) : financePolicy.isReadOnlyAudit ? (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-700 dark:text-amber-300 font-bold text-xs flex items-center gap-1.5">
              <Lock className="w-4 h-4" />
              <span>Audit Read-Only (OWNER)</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* 4 KPI KEUANGAN REAL-TIME */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Pendapatan B2B (Omzet)</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-cyan-600 dark:text-cyan-400">
              {maskedIdr(financialSummary.netRevenue)}
            </h3>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">
              Gross Margin {isMasked ? '••%' : `${financialSummary.grossMarginPct.toFixed(1)}%`}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-500">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Saldo Kas &amp; Bank Resmi</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
              {maskedIdr(financialSummary.cashAndBanks)}
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-1 block">
              Kas + BCA + Mandiri + BNI
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
            <Landmark className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Piutang Dagang (AR + PDC)</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
              {maskedIdr(financialSummary.totalArAndGiro)}
            </h3>
            <span className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold mt-1 block">
              Klaim Prinsipal: {maskedIdr(financialSummary.principalClaim)}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Laba Bersih Berjalan</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-indigo-600 dark:text-indigo-400">
              {maskedIdr(financialSummary.netProfit)}
            </h3>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">
              Net Margin {isMasked ? '••%' : `${financialSummary.netMarginPct.toFixed(1)}%`} • {financialSummary.isBalanced ? 'Neraca Seimbang' : 'Cek Balance'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-500">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* PANEL KONTROL PERIODE TUTUP BUKU (CLOSING PERIOD) & IMUTABILITAS JURNAL */}
      <div
        id="b2b-closing-period-panel"
        className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-start gap-2.5 max-w-xl">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Kontrol Audit Akuntansi &amp; Periode Tutup Buku (Closing Period)
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Jurnal berstatus <strong>POSTED</strong> bersifat permanen (tidak dapat dihapus) dan koreksi wajib menggunakan{' '}
              <strong>Jurnal Pembalik (Reversal Entry)</strong>. Periode yang ditutup buku otomatis memblokir posting baru.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {ACCOUNTING_PERIODS.map((per) => {
            const isClosed = state.closedPeriods.includes(per.id);
            return (
              <button
                key={per.id}
                type="button"
                disabled={!canToggleClosing}
                onClick={() => toggleClosingPeriod(per.id)}
                className={`px-3 py-2 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition ${
                  !canToggleClosing
                    ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                    : isClosed
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25 cursor-pointer'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer'
                }`}
                title={
                  !canToggleClosing
                    ? 'Lock / Unlock Closing Period khusus otoritas MANAGER'
                    : isClosed
                    ? `Klik untuk membuka kembali periode ${per.label}`
                    : `Klik untuk mengunci / Tutup Buku periode ${per.label}`
                }
              >
                {isClosed ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{per.label}:</span>
                <span className="font-mono uppercase">{isClosed ? 'TUTUP BUKU' : 'OPEN'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB SWITCH & FILTER BAR */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        {!hideSubTabSwitcher && (
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveSubTab('journals')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer shrink-0 ${
                activeSubTab === 'journals'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Jurnal Umum Otomatis ({state.journals.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('coa')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer shrink-0 ${
                activeSubTab === 'coa'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Chart of Accounts &amp; Buku Besar ({liveCoaAccounts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('statements')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer shrink-0 ${
                activeSubTab === 'statements'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Laba Rugi (P&amp;L) &amp; Neraca
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('rerun_gl')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                activeSubTab === 'rerun_gl'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Re-Run GL &amp; COA ({totalGlActionRequired})</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 flex-1 min-w-[260px] justify-end flex-wrap">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari No. Jurnal, Referensi SO/DO/INV/Giro, atau Akun COA..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {activeSubTab === 'journals' && (
            <>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="ALL">Semua Periode</option>
                <option value="DES_2026">Desember 2026</option>
                <option value="Q4_2026">Kuartal Q4 2026</option>
                <option value="YTD_2026">YTD 2026</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="ALL">Semua Sumber</option>
                <option value="INV">Faktur (INV)</option>
                <option value="DO">Surat Jalan (DO)</option>
                <option value="GIRO">Giro (PDC)</option>
                <option value="QRIS">QRIS B2B</option>
                <option value="PO_GRN">PO &amp; GRN</option>
                <option value="AP_PAY">Pembayaran AP</option>
                <option value="RETURN_CN">Retur &amp; CN</option>
                <option value="REBATE">Rebate Prinsipal</option>
                <option value="MANUAL">Jurnal Manual</option>
              </select>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: JURNAL UMUM OTOMATIS (AUTO-GL) */}
      {activeSubTab === 'journals' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Tanggal &amp; No. Jurnal</th>
                  <th className="py-3.5 px-3">Referensi &amp; Keterangan</th>
                  <th className="py-3.5 px-3">Akun Debit (Dr)</th>
                  <th className="py-3.5 px-3">Akun Kredit (Cr)</th>
                  <th className="py-3.5 px-3 text-right">Nominal</th>
                  <th className="py-3.5 px-3 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                    Kontrol &amp; Cetak
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredJournals.map((j) => {
                  const isPeriodClosed = state.closedPeriods.includes(j.period);
                  return (
                    <tr key={j.id} className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                          {j.journalNo}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3" /> {j.date}
                          {isPeriodClosed && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 font-mono text-[9.5px] font-bold inline-flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" /> CLOSED
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 max-w-[270px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-mono text-[10px] font-bold">
                            {j.sourceType}
                          </span>
                          <span className="font-mono font-bold text-[11px]">{j.referenceNo}</span>
                          {j.reversalOfJournalNo && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[9.5px] font-bold">
                              REVERSAL
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-slate-700 dark:text-slate-300 mt-0.5">
                          {j.description}
                        </div>
                        {j.reversedByJournalNo && (
                          <div className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-bold mt-0.5">
                            Sudah dibalik oleh {j.reversedByJournalNo}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {getCoaName(j.debitAccountCode)}
                      </td>

                      <td className="py-3.5 px-3 text-[11.5px] font-semibold text-rose-600 dark:text-rose-400">
                        {getCoaName(j.creditAccountCode)}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                        {maskedIdr(j.amount)}
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        {j.status === 'POSTED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
                            <CheckCircle2 className="w-3 h-3" /> Posted
                          </span>
                        ) : isOwnerReadOnly ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
                            <Clock className="w-3 h-3" /> Draft (Read-Only)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => postDraftJournal(j.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10.5px] cursor-pointer"
                          >
                            <Check className="w-3 h-3" /> Post Draft
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrintDoc(buildSingleJournalPrintDoc(j, liveCoaAccounts))}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            title="Cetak Voucher Jurnal"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              downloadB2bDocumentPdf(buildSingleJournalPrintDoc(j, liveCoaAccounts), 'A4');
                              showToast(`PDF Voucher ${j.journalNo} berhasil diunduh.`, 'success');
                            }}
                            className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-600 dark:text-indigo-300 hover:text-white transition cursor-pointer"
                            title="Download PDF Voucher Jurnal"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              shareB2bDocumentWhatsApp(buildSingleJournalPrintDoc(j, liveCoaAccounts), showToast)
                            }
                            className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-300 hover:text-slate-950 transition cursor-pointer"
                            title="Kirim Voucher Jurnal via WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>

                          {j.status === 'POSTED' ? (
                            <>
                              {!j.reversedByJournalNo && !j.reversalOfJournalNo && (
                                <button
                                  type="button"
                                  disabled={!canReverseJournal}
                                  onClick={() => reversePostedJournal(j.id)}
                                  className={`px-2 py-1.5 rounded-lg border text-[10.5px] font-bold inline-flex items-center gap-1 transition ${
                                    canReverseJournal
                                      ? 'bg-amber-500/15 hover:bg-amber-500 text-amber-700 dark:text-amber-300 hover:text-slate-950 border-amber-500/35 cursor-pointer'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                                  }`}
                                  title={
                                    canReverseJournal
                                      ? 'Buat Jurnal Pembalik (Reversal Entry)'
                                      : 'Reversal Jurnal Posted khusus otoritas MANAGER'
                                  }
                                >
                                  {canReverseJournal ? (
                                    <RotateCcw className="w-3 h-3" />
                                  ) : (
                                    <Lock className="w-3 h-3" />
                                  )}
                                  <span>{canReverseJournal ? 'Reversal' : 'Reversal (MANAGER)'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => deleteDraftJournal(j.id)}
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                                title="Jurnal Posted Terkunci — Tidak dapat dihapus (Wajib Reversal)"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : !isOwnerReadOnly ? (
                            <button
                              type="button"
                              onClick={() => deleteDraftJournal(j.id)}
                              className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-600 dark:text-rose-400 hover:text-white transition cursor-pointer"
                              title="Hapus Jurnal Draft"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CHART OF ACCOUNTS (COA) & BUKU BESAR */}
      {activeSubTab === 'coa' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold">
              Daftar Akun Inti Distribusi B2B — Klik baris akun untuk melihat Buku Besar (Mutasi)
            </span>
            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
              Live Sync Double-Entry
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Kode COA</th>
                  <th className="py-3 px-3">Nama Akun &amp; Sub-Keterangan</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3 text-center">Saldo Normal</th>
                  <th className="py-3 px-4 text-right">Saldo Berjalan (Live)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredCoa.map((acc) => (
                  <tr
                    key={acc.code}
                    onClick={() => setSelectedLedgerCoa(acc)}
                    className="hover:bg-cyan-50/50 dark:hover:bg-slate-800/50 transition cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-cyan-600 dark:text-cyan-400">
                      {acc.code}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">{acc.name}</div>
                      {acc.subLabel && (
                        <div className="text-[10.5px] text-slate-500">{acc.subLabel}</div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10.5px] font-bold">
                        {acc.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-[11px]">
                      {acc.normalBalance}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {maskedIdr(acc.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RINGKASAN LABA RUGI (P&L) & NERACA REAL-TIME */}
      {activeSubTab === 'statements' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Cetak &amp; Distribusi Laporan Resmi (Laba Rugi + Neraca + Ringkasan COA)
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={!financePolicy.canExportGl || isMasked}
                onClick={() => setPrintDoc(buildOfficialGlReport())}
                className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 ${
                  !financePolicy.canExportGl || isMasked
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
                }`}
              >
                <Printer className="w-3.5 h-3.5" /> Cetak / Print Preview
              </button>
              <button
                type="button"
                disabled={!financePolicy.canExportGl || isMasked}
                onClick={() => {
                  downloadB2bDocumentPdf(buildOfficialGlReport(), 'A4');
                  showToast('PDF Laporan Keuangan Resmi (P&L + Neraca + COA) berhasil diunduh.', 'success');
                }}
                className={`px-3.5 py-2 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition ${
                  !financePolicy.canExportGl || isMasked
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                    : 'bg-indigo-500/15 hover:bg-indigo-500 text-indigo-700 dark:text-indigo-300 hover:text-white border-indigo-500/35 cursor-pointer'
                }`}
              >
                <Download className="w-3.5 h-3.5" /> Download PDF Resmi
              </button>
              <button
                type="button"
                disabled={!financePolicy.canExportGl || isMasked}
                onClick={() => shareB2bDocumentWhatsApp(buildOfficialGlReport(), showToast)}
                className={`px-3.5 py-2 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition ${
                  !financePolicy.canExportGl || isMasked
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                    : 'bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 border-emerald-500/35 cursor-pointer'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" /> Kirim WA
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Laba Rugi (P&L) */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h4 className="font-bold text-sm flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-cyan-500" /> Laporan Laba Rugi (P&amp;L) B2B
                </h4>
                <p className="text-[11px] text-slate-500">Kalkulasi real-time dari buku besar transaksi</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono text-[11px] font-bold">
                Net Margin {isMasked ? '••%' : `${financialSummary.netMarginPct.toFixed(1)}%`}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-slate-600 dark:text-slate-300">Pendapatan Penjualan B2B Bruto (4101)</span>
                <span className="font-mono font-bold">{maskedIdr(financialSummary.grossRevenue)}</span>
              </div>
              <div className="flex justify-between py-1 text-rose-500">
                <span>Potongan Trade Promo &amp; Retur (4102)</span>
                <span className="font-mono font-bold">-{maskedIdr(financialSummary.promoAndReturn)}</span>
              </div>
              <div className="flex justify-between py-2 border-y border-slate-200 dark:border-slate-800 font-bold text-cyan-700 dark:text-cyan-300">
                <span>Pendapatan Bersih B2B</span>
                <span className="font-mono">{maskedIdr(financialSummary.netRevenue)}</span>
              </div>

              <div className="flex justify-between py-1 text-rose-500">
                <span>Harga Pokok Penjualan / HPP FEFO (5101)</span>
                <span className="font-mono font-bold">-{maskedIdr(financialSummary.cogs)}</span>
              </div>
              <div className="flex justify-between py-2 border-y border-slate-200 dark:border-slate-800 font-bold">
                <span>Laba Kotor (Gross Profit • {isMasked ? '••%' : `${financialSummary.grossMarginPct.toFixed(1)}%`})</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  {maskedIdr(financialSummary.grossProfit)}
                </span>
              </div>

              <div className="flex justify-between py-1 text-slate-600 dark:text-slate-400">
                <span>Beban Armada, BBM &amp; Pengiriman (6101)</span>
                <span className="font-mono">-{maskedIdr(financialSummary.fleetExpense)}</span>
              </div>
              <div className="flex justify-between py-1 text-slate-600 dark:text-slate-400">
                <span>Beban Gudang, Salesman &amp; Operasional (6102)</span>
                <span className="font-mono">-{maskedIdr(financialSummary.opsExpense)}</span>
              </div>

              <div className="flex justify-between p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 font-extrabold text-sm text-emerald-800 dark:text-emerald-300 mt-2">
                <span>LABA BERSIH BERJALAN</span>
                <span className="font-mono">{maskedIdr(financialSummary.netProfit)}</span>
              </div>
            </div>
          </div>

          {/* Neraca (Balance Sheet) */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h4 className="font-bold text-sm flex items-center gap-2">
                  <Scale className="w-4 h-4 text-cyan-500" /> Posisi Neraca (Balance Sheet) B2B
                </h4>
                <p className="text-[11px] text-slate-500">Total Aset vs Total Liabilitas + Ekuitas</p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-bold flex items-center gap-1 ${
                  financialSummary.isBalanced
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-500'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {financialSummary.isBalanced ? 'SEIMBANG 100%' : 'SELISIH'}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="text-[11px] font-bold uppercase text-cyan-600 dark:text-cyan-400">
                ASET (ASSETS)
              </div>
              <div className="flex justify-between">
                <span>Kas &amp; 3 Rekening Bank Resmi Distributor</span>
                <span className="font-mono font-bold">{maskedIdr(financialSummary.cashAndBanks)}</span>
              </div>
              <div className="flex justify-between">
                <span>Piutang Dagang (AR) &amp; Giro Mundur (PDC)</span>
                <span className="font-mono font-bold">{maskedIdr(financialSummary.totalArAndGiro)}</span>
              </div>
              <div className="flex justify-between">
                <span>Piutang Klaim Prinsipal &amp; Rebate</span>
                <span className="font-mono font-bold">{maskedIdr(financialSummary.principalClaim)}</span>
              </div>
              <div className="flex justify-between">
                <span>Persediaan Barang Dagang Multi-Gudang</span>
                <span className="font-mono font-bold">{maskedIdr(financialSummary.totalInventory)}</span>
              </div>
              <div className="flex justify-between">
                <span>PPN Masukan (1401)</span>
                <span className="font-mono font-bold">{maskedIdr(financialSummary.ppnMasukan)}</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 font-extrabold text-cyan-800 dark:text-cyan-300">
                <span>TOTAL ASET</span>
                <span className="font-mono">{maskedIdr(financialSummary.totalAssets)}</span>
              </div>

              <div className="text-[11px] font-bold uppercase text-indigo-600 dark:text-indigo-400 pt-2">
                LIABILITAS &amp; EKUITAS
              </div>
              <div className="flex justify-between">
                <span>Total Liabilitas (AP, PPN &amp; Deposit CN)</span>
                <span className="font-mono font-bold">{maskedIdr(financialSummary.totalLiabilities)}</span>
              </div>
              <div className="flex justify-between">
                <span>Modal Disetor &amp; Laba Ditahan</span>
                <span className="font-mono font-bold">{maskedIdr(financialSummary.baseEquity)}</span>
              </div>
              <div className="flex justify-between">
                <span>Laba Bersih Periode Berjalan</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {maskedIdr(financialSummary.netProfit)}
                </span>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 font-extrabold text-indigo-800 dark:text-indigo-300">
                <span>TOTAL LIABILITAS + EKUITAS</span>
                <span className="font-mono">{maskedIdr(financialSummary.totalLiabAndEquity)}</span>
              </div>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* TAB 4: RE-RUN GL & VALIDASI MAPPING COA B2B (ZERO DUMMY DATA) */}
      {activeSubTab === 'rerun_gl' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h4 className="font-bold text-sm flex items-center gap-2 text-slate-900 dark:text-white">
                  <RotateCcw className="w-4 h-4 text-amber-500" />
                  Antrean Validasi COA &amp; Re-Run GL B2B
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Menampilkan jurnal e-POD / faktur B2B berstatus <code>BLOCKED_COA_MAPPING</code> atau <code>PENDING_GL_REVIEW</code> dari transaksi riil tanpa data dummy.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30 font-bold">
                  BLOCKED_COA_MAPPING: {blockedGlCount}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold">
                  PENDING_GL_REVIEW: {pendingReviewGlCount}
                </span>
              </div>
            </div>

            {glQueueItems.filter((q) => q.status !== 'POSTED').length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-emerald-500/40 bg-emerald-500/5 space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Antrean Re-Run GL Bersih (0 Masalah COA)
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Saat ini terdapat 0 transaksi B2B dengan status BLOCKED_COA_MAPPING maupun PENDING_GL_REVIEW.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {glQueueItems
                  .filter((q) => q.status !== 'POSTED')
                  .map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-amber-500/35 bg-amber-500/5 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-slate-900 dark:text-white">
                            {item.doNumber} • {item.invoiceNo}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.outletName || 'Outlet B2B'} • Nilai: {maskedIdr(item.amount)}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold border ${
                            item.status === 'BLOCKED_COA_MAPPING'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/35'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      {item.issues.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 space-y-1">
                          {item.issues.map((iss, idx) => (
                            <div key={idx} className="font-mono text-[11px]">
                              [{iss.code}] {iss.message}
                            </div>
                          ))}
                        </div>
                      )}

                      {Array.isArray(item.draftJournals) && item.draftJournals.length > 0 && (
                        <div className="space-y-2">
                          {item.draftJournals.map((d) => {
                            const currentMap = coaOverridesByDraft[d.id] || {
                              debitAccountCode: d.debitAccountCode,
                              creditAccountCode: d.creditAccountCode,
                            };
                            return (
                              <div
                                key={d.id}
                                className="p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-2 items-center"
                              >
                                <div className="md:col-span-2">
                                  <div className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                                    {d.journalNo} ({formatIDR(d.amount)})
                                  </div>
                                  <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                                    {d.description}
                                  </div>
                                </div>
                                <select
                                  value={currentMap.debitAccountCode}
                                  onChange={(e) =>
                                    setCoaOverridesByDraft((prev) => ({
                                      ...prev,
                                      [d.id]: {
                                        ...currentMap,
                                        debitAccountCode: e.target.value,
                                      },
                                    }))
                                  }
                                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
                                >
                                  {liveCoaAccounts.map((a) => (
                                    <option key={a.code} value={a.code}>
                                      Dr {a.code} — {a.name}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={currentMap.creditAccountCode}
                                  onChange={(e) =>
                                    setCoaOverridesByDraft((prev) => ({
                                      ...prev,
                                      [d.id]: {
                                        ...currentMap,
                                        creditAccountCode: e.target.value,
                                      },
                                    }))
                                  }
                                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
                                >
                                  {liveCoaAccounts.map((a) => (
                                    <option key={a.code} value={a.code}>
                                      Cr {a.code} — {a.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={!financePolicy.canRunGlReRun}
                          onClick={() => reRunBlockedGlItem(item.id, coaOverridesByDraft)}
                          className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition ${
                            !financePolicy.canRunGlReRun
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shadow'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Jalankan Re-Run GL &amp; Posting</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL BUKU BESAR (MUTASI AKUN COA) */}
      {selectedLedgerCoa && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedLedgerCoa(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-cyan-300 font-bold">
                  COA {selectedLedgerCoa.code} ({selectedLedgerCoa.category})
                </div>
                <h3 className="font-bold text-base">{selectedLedgerCoa.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLedgerCoa(null)}
                className="p-1.5 rounded-xl bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex justify-between items-center">
                <span className="font-bold">Saldo Akhir Berjalan ({selectedLedgerCoa.normalBalance})</span>
                <span className="font-mono text-base font-extrabold text-cyan-700 dark:text-cyan-300">
                  {maskedIdr(selectedLedgerCoa.balance)}
                </span>
              </div>

              {ledgerLines.length === 0 ? (
                <div className="p-6 text-center text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
                  Belum ada mutasi jurnal baru pada akun ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {ledgerLines.map((j) => {
                    const isDebit = j.debitAccountCode === selectedLedgerCoa.code;
                    return (
                      <div
                        key={j.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                            {j.journalNo} • {j.date} ({j.referenceNo})
                          </div>
                          <div className="text-slate-700 dark:text-slate-300 mt-0.5">{j.description}</div>
                        </div>
                        <div className="text-right font-mono font-bold whitespace-nowrap">
                          <span className={isDebit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
                            {isDebit ? 'Dr ' : 'Cr '}
                            {maskedIdr(j.amount)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL + BUAT JURNAL MANUAL */}
      {showManualModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowManualModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-cyan-400" /> Buat Jurnal Manual Double-Entry
              </h3>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitManualJournal} className="p-6 space-y-3.5 text-xs">
              {state.closedPeriods.includes(journalForm.period) && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-300 font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    Periode {journalForm.period} sedang TUTUP BUKU! Buka periode terlebih dahulu atau pilih periode yang terbuka.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Tanggal Jurnal
                  </label>
                  <input
                    type="text"
                    value={journalForm.date}
                    onChange={(e) => setJournalForm({ ...journalForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Periode Buku
                  </label>
                  <select
                    value={journalForm.period}
                    onChange={(e) =>
                      setJournalForm({ ...journalForm, period: e.target.value as B2bAccountingPeriod })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  >
                    {ACCOUNTING_PERIODS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} {state.closedPeriods.includes(p.id) ? '(CLOSED)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    No. Referensi Bukti
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: BKK-2026-091"
                    value={journalForm.referenceNo}
                    onChange={(e) => setJournalForm({ ...journalForm, referenceNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Akun Debit (Dr)
                </label>
                <select
                  value={journalForm.debitAccountCode}
                  onChange={(e) => setJournalForm({ ...journalForm, debitAccountCode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                >
                  {liveCoaAccounts.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.name} ({a.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Akun Kredit (Cr)
                </label>
                <select
                  value={journalForm.creditAccountCode}
                  onChange={(e) => setJournalForm({ ...journalForm, creditAccountCode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                >
                  {liveCoaAccounts.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.name} ({a.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={50000}
                  value={journalForm.amount}
                  onChange={(e) => setJournalForm({ ...journalForm, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Keterangan Transaksi
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Pembayaran BBM & Tol Armada Pengiriman Mingguan"
                  value={journalForm.description}
                  onChange={(e) => setJournalForm({ ...journalForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={journalForm.postImmediately}
                  onChange={(e) =>
                    setJournalForm({ ...journalForm, postImmediately: e.target.checked })
                  }
                />
                <span>Langsung POST ke Buku Besar, Laba Rugi &amp; Neraca</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold shadow cursor-pointer"
                >
                  Simpan Jurnal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UNIVERSAL PRINT PREVIEW & PDF ENGINE MODAL */}
      <B2bDocumentPrintModal
        doc={printDoc}
        onClose={() => setPrintDoc(null)}
        onNotify={showToast}
      />
    </div>
  );
};
