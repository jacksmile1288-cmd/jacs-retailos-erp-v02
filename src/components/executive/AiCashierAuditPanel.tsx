import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Loader2,
  Printer,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Search,
  Check,
  Wallet,
  FileText,
  Clock,
  X,
} from 'lucide-react';
import {
  AiFraudInvestigationReport,
  AnomalyCategory,
  AnomalySeverity,
  AuditFindingResolution,
  AuditPeriodFilter,
  CashierAnomalyFinding,
  exportCashierAuditCsv,
  loadAuditResolutions,
  markFindingAsAudited,
  PERIOD_FILTER_OPTIONS,
  printCashierAuditPdf,
  runAiFraudInvestigation,
  scanCashierAnomalies,
  sendCashVarianceToHrPayroll,
} from '../../services/aiCashierAuditService';
import { getAiActiveStatusBadgeLabel } from '../../services/geminiByokService';

interface AiCashierAuditPanelProps {
  isLight: boolean;
}

function formatRp(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function formatTimestamp(raw?: string): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AiCashierAuditPanel: React.FC<AiCashierAuditPanelProps> = ({ isLight }) => {
  const {
    transactions,
    voidItemLogs,
    salesReturns,
    shiftsHistory,
    products,
    promotions,
    employees,
    businessProfile,
    activeUser,
    showToast,
    addAuditLog,
  } = useApp();

  const [period, setPeriod] = useState<AuditPeriodFilter>('ALL_SHIFTS');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AnomalyCategory>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | AnomalySeverity>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [resolutions, setResolutions] = useState<Record<string, AuditFindingResolution>>(() =>
    loadAuditResolutions()
  );
  const [activeNoteFindingId, setActiveNoteFindingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const [isAuditingAi, setIsAuditingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<AiFraudInvestigationReport | null>(null);
  const [aiStatusBadge, setAiStatusBadge] = useState(() => getAiActiveStatusBadgeLabel());

  useEffect(() => {
    const refreshBadge = () => setAiStatusBadge(getAiActiveStatusBadgeLabel());
    window.addEventListener('jacs_gemini_key_updated', refreshBadge);
    return () => window.removeEventListener('jacs_gemini_key_updated', refreshBadge);
  }, []);

  const storeName = businessProfile?.name?.trim() || 'JacS RetailOS Store';
  const auditorName = activeUser?.name || 'Manager / Internal Auditor';

  const scan = useMemo(
    () =>
      scanCashierAnomalies({
        period,
        transactions: transactions || [],
        voidItemLogs: voidItemLogs || [],
        salesReturns: salesReturns || [],
        shiftsHistory: shiftsHistory || [],
        products: products || [],
        promotions: promotions || [],
      }),
    [period, transactions, voidItemLogs, salesReturns, shiftsHistory, products, promotions]
  );

  const filteredFindings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scan.findings.filter((f) => {
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        f.cashierName.toLowerCase().includes(q) ||
        f.terminalName.toLowerCase().includes(q) ||
        f.title.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.referenceId.toLowerCase().includes(q)
      );
    });
  }, [scan.findings, categoryFilter, severityFilter, searchQuery]);

  const effectiveScore = aiReport?.integrityScore ?? scan.baselineIntegrityScore;
  const effectiveRisk = aiReport?.riskLevel ?? scan.baselineRiskLevel;

  const handleRunAiAudit = async () => {
    setIsAuditingAi(true);
    setAiError(null);
    try {
      const report = await runAiFraudInvestigation({
        scan,
        storeName,
      });
      setAiReport(report);
      addAuditLog(
        'AUDIT',
        `AI Audit Anomali Kasir (${period}): Skor ${report.integrityScore}% (${report.riskLevel}) via ${report.providerDisplayName}`
      );
      showToast(
        `Investigasi AI selesai via ${report.providerDisplayName}${
          report.usedFailover ? ' (Auto-Failover)' : ''
        } — Skor Integritas: ${report.integrityScore}%.`,
        'success'
      );
    } catch (err: any) {
      const msg = err?.message || 'Gagal menjalankan investigasi AI.';
      setAiError(msg);
      showToast(msg, 'error');
    } finally {
      setIsAuditingAi(false);
    }
  };

  const handleSaveAuditResolution = (finding: CashierAnomalyFinding) => {
    const updated = markFindingAsAudited({
      findingId: finding.id,
      managerNote: noteDraft,
      auditedBy: auditorName,
    });
    setResolutions(updated);
    setActiveNoteFindingId(null);
    setNoteDraft('');
    addAuditLog(
      'AUDIT',
      `Temuan Anti-Fraud ditandai selesai [${finding.referenceId}]: ${
        noteDraft.trim() || 'Terverifikasi Manajer'
      }`
    );
    showToast(`Temuan ${finding.referenceId} ditandai Sudah Diaudit / Selesai.`, 'success');
  };

  const handleSendToHrPayroll = (finding: CashierAnomalyFinding) => {
    try {
      const { adjustment, resolutions: nextRes } = sendCashVarianceToHrPayroll({
        finding,
        employees: employees || [],
        managerNote: activeNoteFindingId === finding.id ? noteDraft : undefined,
        auditedBy: auditorName,
      });
      setResolutions(nextRes);
      if (activeNoteFindingId === finding.id) {
        setActiveNoteFindingId(null);
        setNoteDraft('');
      }
      addAuditLog(
        'UPDATE',
        `Kirim potongan selisih kas ${formatRp(adjustment.amount)} ke HR Payroll (${
          adjustment.employeeName
        } · Ref ${finding.referenceId})`
      );
      showToast(
        `Selisih kas ${formatRp(adjustment.amount)} berhasil dikirim ke Potongan HR Payroll (${
          adjustment.employeeName
        }).`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Gagal meneruskan selisih kas ke HR Payroll.', 'error');
    }
  };

  const handleExportPdf = () => {
    printCashierAuditPdf({
      scan,
      aiReport,
      resolutions,
      businessProfile,
    });
    showToast('Menyiapkan Laporan Audit Anti-Fraud (PDF) dengan kop identitas resmi...', 'info');
  };

  const handleExportCsv = () => {
    exportCashierAuditCsv({
      scan,
      aiReport,
      resolutions,
      businessProfile,
    });
    showToast('Laporan Audit Anomali Kasir (.CSV) berhasil diunduh.', 'success');
  };

  const panelSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#11161d] border-slate-800 text-slate-100';

  const subtleSurface = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-[#0d1117] border-slate-800';

  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const riskBadgeClass =
    effectiveRisk === 'KRITIS'
      ? isLight
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
      : effectiveRisk === 'WASPADA'
      ? isLight
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
      : isLight
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';

  const severityBadgeClass = (sev: AnomalySeverity) => {
    if (sev === 'KRITIS') {
      return isLight
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : 'bg-rose-500/15 text-rose-300 border-rose-500/35';
    }
    if (sev === 'WASPADA') {
      return isLight
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-amber-500/15 text-amber-300 border-amber-500/35';
    }
    return isLight
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  };

  const rootCauseLabel = (c: AiFraudInvestigationReport['rootCauseHypothesis']) => {
    if (c === 'FRAUD_INDICATION') return 'Indikasi Kecurangan (Fraud)';
    if (c === 'HUMAN_ERROR') return 'Human Error / Kesalahan Input';
    if (c === 'MIXED') return 'Campuran (Human Error & Risiko Fraud)';
    return 'Operasional Bersih / Normal';
  };

  return (
    <div className="font-sans space-y-4">
      {/* TOP CONTROL BAR */}
      <div className={`rounded-xl border p-4 ${panelSurface}`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
              <h2 className="text-base font-bold tracking-tight">
                AI Audit Anomali Kasir &amp; Anti-Fraud
              </h2>
              <span className={`text-[11px] font-mono ${mutedText}`}>
                · {aiStatusBadge.label}
              </span>
            </div>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Pemindaian lintas-modul (POS → Finance → HR Payroll) untuk deteksi void mencurigakan,
              selisih kas shift, diskon di bawah HPP, dan pola transaksi tidak lazim.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRunAiAudit}
              disabled={isAuditingAi}
              className="px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white transition cursor-pointer whitespace-nowrap"
            >
              {isAuditingAi ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Menginvestigasi AI...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Jalankan Audit AI Sekarang
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer whitespace-nowrap ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              Ekspor PDF
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer whitespace-nowrap ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Ekspor CSV
            </button>
          </div>
        </div>

        {/* Period Filter Row */}
        <div
          className={`mt-3.5 pt-3.5 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[11px] font-semibold mr-1 ${mutedText}`}>Periode Audit:</span>
            {PERIOD_FILTER_OPTIONS.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer border ${
                    active
                      ? isLight
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                      : isLight
                      ? 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className={`text-[11px] font-mono tabular-nums ${mutedText}`}>
            Cakupan: {scan.transactionsScanned} POS · {scan.shiftsScanned} Shift ·{' '}
            {scan.voidsScanned} Void · {scan.returnsScanned} Retur
          </div>
        </div>
      </div>

      {/* HEADER KPI STRIP (4 DIVIDED METRICS) */}
      <div
        className={`rounded-xl border grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x ${panelSurface} ${
          isLight ? 'divide-slate-200' : 'divide-slate-800'
        }`}
      >
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
              Skor Integritas Kasir
            </span>
            <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${riskBadgeClass}`}>
              {effectiveRisk}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                effectiveScore >= 90
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : effectiveScore >= 70
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {effectiveScore}%
            </span>
            <span className={`text-[11px] ${mutedText}`}>
              {aiReport ? 'Terverifikasi AI' : 'Estimasi Real-Time'}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
              Total Potensi Selisih
            </span>
            <Wallet className={`w-4 h-4 ${scan.totalPotentialLossRp > 0 ? 'text-rose-500' : mutedText}`} />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {formatRp(scan.totalPotentialLossRp)}
          </div>
          <div className={`mt-1 text-[11px] ${mutedText}`}>
            {scan.significantVarianceCount} selisih shift signifikan
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
              Void Mencurigakan
            </span>
            <AlertTriangle className={`w-4 h-4 ${scan.suspiciousVoidCount > 0 ? 'text-amber-500' : mutedText}`} />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {scan.suspiciousVoidCount}{' '}
            <span className={`text-xs font-sans font-normal ${mutedText}`}>temuan</span>
          </div>
          <div className={`mt-1 text-[11px] ${mutedText}`}>
            Void berulang, batal tunai &amp; retur
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
              Diskon Di Bawah HPP
            </span>
            <ShieldCheck className={`w-4 h-4 ${scan.belowHppDiscountCount > 0 ? 'text-rose-500' : 'text-emerald-500'}`} />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {scan.belowHppDiscountCount}{' '}
            <span className={`text-xs font-sans font-normal ${mutedText}`}>kasus</span>
          </div>
          <div className={`mt-1 text-[11px] ${mutedText}`}>
            +{scan.unusualPatternCount} pola transaksi tidak lazim
          </div>
        </div>
      </div>

      {/* MAIN 2-COLUMN WORKSPACE: FINDINGS MATRIX (LEFT 8/12) + AI NARRATIVE PANEL (RIGHT 4/12) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT (8/12): DETAILED ANOMALY FINDINGS MATRIX */}
        <div className={`xl:col-span-8 rounded-xl border overflow-hidden ${panelSurface}`}>
          <div
            className={`px-4 py-3 border-b space-y-2.5 ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800 bg-[#0d1117]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Matriks Temuan Anomali &amp; Aksi Lintas Modul ({filteredFindings.length})
              </h3>
              <div className="flex items-center gap-1">
                {(['ALL', 'KRITIS', 'WASPADA', 'NORMAL'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer border ${
                      severityFilter === sev
                        ? isLight
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                        : isLight
                        ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {sev === 'ALL' ? 'Semua Level' : sev}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'ALL', label: 'Semua' },
                    { id: 'VOID_SUSPICIOUS', label: 'Void & Retur' },
                    { id: 'CASH_VARIANCE', label: 'Selisih Kas' },
                    { id: 'DISCOUNT_BELOW_HPP', label: 'Diskon < HPP' },
                    { id: 'UNUSUAL_PATTERN', label: 'Pola Tidak Lazim' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      categoryFilter === cat.id
                        ? isLight
                          ? 'bg-slate-900 text-white'
                          : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                        : isLight
                        ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-52">
                <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedText}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kasir, nota, shift..."
                  className={`w-full pl-8 pr-2.5 py-1 rounded-md text-xs border outline-none ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 focus:border-cyan-500'
                      : 'bg-[#11161d] border-slate-700 text-slate-100 focus:border-cyan-500'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800/80">
            {filteredFindings.length === 0 ? (
              <div className="py-12 px-6 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="text-sm font-semibold">
                  {scan.findings.length === 0
                    ? 'Tidak Ada Anomali Terdeteksi pada Periode Ini'
                    : 'Tidak ada temuan yang cocok dengan filter aktif.'}
                </p>
                <p className={`text-xs max-w-md mx-auto ${mutedText}`}>
                  Seluruh transaksi POS, rekap tutup shift kasir, void, retur, dan margin HPP berada
                  dalam batas aman. Anda tetap dapat menekan &ldquo;Jalankan Audit AI Sekarang&rdquo;
                  untuk menerbitkan sertifikat ringkasan audit bersih.
                </p>
              </div>
            ) : (
              filteredFindings.map((finding) => {
                const res = resolutions[finding.id];
                const isAudited = res?.status === 'AUDITED';
                const isEditingThis = activeNoteFindingId === finding.id;
                const canSendToPayroll =
                  (finding.category === 'CASH_VARIANCE' || finding.payrollDeductibleRp > 0) &&
                  (finding.payrollDeductibleRp > 0 || finding.potentialLossRp > 0) &&
                  !res?.payrollAdjustmentId;

                return (
                  <div
                    key={finding.id}
                    className={`p-4 space-y-2.5 transition-colors ${
                      isLight ? 'hover:bg-slate-50/70' : 'hover:bg-slate-800/25'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${severityBadgeClass(
                              finding.severity
                            )}`}
                          >
                            {finding.severity}
                          </span>
                          <span className={`text-[11px] font-semibold ${mutedText}`}>
                            {finding.categoryLabel}
                          </span>
                          <span className={`text-[11px] font-mono ${mutedText}`}>
                            · {formatTimestamp(finding.timestamp)}
                          </span>
                          <span className={`text-[11px] font-mono ${mutedText}`}>
                            · Ref: {finding.referenceId}
                          </span>
                        </div>
                        <div className="text-sm font-bold leading-snug">{finding.title}</div>
                        <p className={`text-xs leading-relaxed ${mutedText}`}>
                          {finding.description}
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <div className={`text-[10px] uppercase font-semibold ${mutedText}`}>
                          Potensi Selisih
                        </div>
                        <div
                          className={`text-sm font-bold font-mono tabular-nums ${
                            finding.potentialLossRp > 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : mutedText
                          }`}
                        >
                          {formatRp(finding.potentialLossRp)}
                        </div>
                        <div className={`text-[11px] mt-0.5 ${mutedText}`}>
                          {finding.cashierName} · {finding.terminalName}
                        </div>
                      </div>
                    </div>

                    {/* Resolution Note Banner if Audited */}
                    {isAudited && (
                      <div
                        className={`rounded-lg border px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                          isLight
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : 'bg-emerald-950/25 border-emerald-500/35 text-emerald-200'
                        }`}
                      >
                        <div className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <div>
                            <strong>Sudah Diaudit ({res.auditedBy}):</strong> {res.managerNote}
                          </div>
                        </div>
                        {res.payrollAdjustmentId && (
                          <span className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-300">
                            HR Payroll: -{formatRp(res.payrollDeductedAmount || 0)} (
                            {res.payrollAdjustmentId})
                          </span>
                        )}
                      </div>
                    )}

                    {/* Inline Manager Investigation Note Editor */}
                    {isEditingThis && (
                      <div className={`rounded-lg border p-2.5 space-y-2 ${subtleSurface}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold">
                            Catatan Investigasi Manajer (Ref {finding.referenceId})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveNoteFindingId(null);
                              setNoteDraft('');
                            }}
                            className={`p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer ${mutedText}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            placeholder="Contoh: Sudah dicek CCTV & berita acara kasir, disetujui potong gaji..."
                            className={`flex-1 px-3 py-1.5 rounded-md text-xs border outline-none ${
                              isLight
                                ? 'bg-white border-slate-300 text-slate-900 focus:border-cyan-500'
                                : 'bg-[#11161d] border-slate-700 text-slate-100 focus:border-cyan-500'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveAuditResolution(finding)}
                            className="px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer whitespace-nowrap"
                          >
                            Simpan &amp; Selesai
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {!isAudited && !isEditingThis && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveNoteFindingId(finding.id);
                            setNoteDraft('');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
                            isLight
                              ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                              : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          Tandai Sudah Diaudit / Selesai
                        </button>
                      )}

                      {canSendToPayroll && (
                        <button
                          type="button"
                          onClick={() => handleSendToHrPayroll(finding)}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 bg-amber-600 hover:bg-amber-500 text-white transition cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          Kirim Selisih Kas ke Potongan HR Payroll (
                          {formatRp(finding.payrollDeductibleRp || finding.potentialLossRp)})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT (4/12): AI NARRATIVE INVESTIGATION & SOP RECOMMENDATIONS */}
        <div className={`xl:col-span-4 rounded-xl border overflow-hidden ${panelSurface}`}>
          <div
            className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800 bg-[#0d1117]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-cyan-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Analisis Naratif &amp; Rekomendasi AI
              </h3>
            </div>
            {aiReport && (
              <span className={`text-[10px] font-mono ${mutedText}`}>
                {aiReport.latencyMs} ms
              </span>
            )}
          </div>

          <div className="p-4 max-h-[530px] overflow-y-auto space-y-3.5">
            {aiError && (
              <div
                className={`rounded-lg border p-3 text-xs flex items-start gap-2 ${
                  isLight
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Audit AI Gagal</div>
                  <p className="mt-0.5 leading-relaxed">{aiError}</p>
                </div>
              </div>
            )}

            {!aiReport ? (
              <div className="py-10 px-3 text-center space-y-2.5">
                {isAuditingAi ? (
                  <>
                    <Loader2 className="w-7 h-7 text-cyan-500 animate-spin mx-auto" />
                    <p className="text-sm font-semibold">
                      AI Forensic Auditor sedang menganalisis pola transaksi &amp; shift...
                    </p>
                    <p className={`text-xs ${mutedText}`}>
                      Engine: {aiStatusBadge.label}
                    </p>
                  </>
                ) : (
                  <>
                    <Sparkles className={`w-7 h-7 mx-auto ${mutedText}`} />
                    <p className="text-sm font-semibold">Siap Menjalankan Investigasi AI</p>
                    <p className={`text-xs leading-relaxed ${mutedText}`}>
                      Klik <strong>Jalankan Audit AI Sekarang</strong> untuk menganalisis akar
                      masalah (human error vs indikasi fraud), merangkum kasir terindikasi, dan
                      menyusun langkah korektif SOP secara otomatis.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <>
                {/* Provider & Root Cause Header */}
                <div className={`rounded-lg border p-3 space-y-1.5 ${subtleSurface}`}>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                      {aiReport.providerDisplayName} ({aiReport.modelUsed})
                      {aiReport.usedFailover ? ' · Auto-Failover' : ''}
                    </span>
                    <span className={`inline-flex items-center gap-1 ${mutedText}`}>
                      <Clock className="w-3 h-3" />
                      {formatTimestamp(aiReport.generatedAt)}
                    </span>
                  </div>
                  <div className="text-xs font-semibold">
                    Dugaan Akar Masalah: {rootCauseLabel(aiReport.rootCauseHypothesis)}
                  </div>
                </div>

                {/* Executive Investigation Narrative */}
                <div className="space-y-1.5">
                  <div className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                    Ringkasan Investigasi
                  </div>
                  <p className="text-xs leading-relaxed">{aiReport.executiveSummary}</p>
                </div>

                {/* Implicated Cashiers */}
                {aiReport.implicatedCashiers.length > 0 && (
                  <div className="space-y-2">
                    <div className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                      Kasir / Loket Perlu Perhatian
                    </div>
                    <div className="space-y-1.5">
                      {aiReport.implicatedCashiers.map((c, idx) => (
                        <div
                          key={`${c.cashierName}-${idx}`}
                          className={`rounded-lg border p-2.5 text-xs ${subtleSurface}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">
                              {c.cashierName}{' '}
                              <span className={`font-normal ${mutedText}`}>({c.terminalName})</span>
                            </span>
                            {c.estimatedLossRp > 0 && (
                              <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                                {formatRp(c.estimatedLossRp)}
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] mt-1 ${mutedText}`}>{c.riskSummary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Managerial SOP Recommendations */}
                {aiReport.managerialRecommendations.length > 0 && (
                  <div className="space-y-2">
                    <div className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                      Rekomendasi Tindakan Manajerial &amp; SOP
                    </div>
                    <div className="space-y-2">
                      {aiReport.managerialRecommendations.map((rec, idx) => (
                        <div
                          key={`${rec.actionTitle}-${idx}`}
                          className={`rounded-lg border p-2.5 text-xs ${subtleSurface}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">{rec.actionTitle}</span>
                            <span
                              className={`font-mono text-[10px] font-bold ${
                                rec.priority === 'TINGGI'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : rec.priority === 'SEDANG'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {rec.priority} · {rec.targetModule}
                            </span>
                          </div>
                          <p className={`text-[11px] mt-1 leading-relaxed ${mutedText}`}>
                            {rec.sopStep}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
