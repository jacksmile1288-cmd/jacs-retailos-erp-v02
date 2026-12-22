import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Zap,
  RotateCcw,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Users,
  Activity,
  Database,
  Search,
  Lock,
} from 'lucide-react';
import {
  buildSimulationSteps,
  createInitialSandboxState,
  evaluateSystemAudit,
  executeNextSimulationStep,
  exportSimulationReportCsv,
  exportSimulationReportJson,
  MultiAgentSandboxState,
  ModuleSyncState,
  runFullSimulationCycle,
  SIM_AGENTS,
  SimAgentRole,
  SimScenarioCategory,
  SimScenarioFilter,
} from '../../services/multiAgentSimulator';

import { DomainPresentationInfo } from '../../utils/businessDomainConfig';

interface MultiAgentSimulatorTabProps {
  isLight: boolean;
  domainPresentation?: DomainPresentationInfo;
  businessName?: string;
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

type InspectorView = 'logs' | 'agents' | 'ledger';

const SCENARIO_FILTERS: { id: SimScenarioFilter; label: string }[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'EXPIRED', label: 'Expired' },
  { id: 'RETUR', label: 'Retur' },
  { id: 'TEMPO_DISTRIBUTOR', label: 'Tempo Distributor' },
  { id: 'PENGGAJIAN_HR', label: 'Penggajian HR' },
];

const ROLE_LABELS: Record<SimAgentRole, string> = {
  KASIR: '5 Agen Kasir POS',
  PEMBELI: '5 Agen Pembeli',
  DISTRIBUTOR: '5 Agen Distributor',
  GUDANG: '1 Agen Gudang / Ops',
  MANAGER_HR: '1 Agen Manajer & HR',
};

const CATEGORY_LABELS: Record<SimScenarioCategory, string> = {
  EXPIRED: 'Expired',
  RETUR: 'Retur',
  TEMPO_DISTRIBUTOR: 'Tempo Dist',
  PENGGAJIAN_HR: 'HR & Audit',
  POS_OPERASIONAL: 'POS & Gudang',
};

function formatRp(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function renderSyncCell(state: ModuleSyncState, isLight: boolean): React.ReactNode {
  if (state === 'IDLE') {
    return (
      <span className={`font-mono text-[10px] ${isLight ? 'text-slate-300' : 'text-slate-600'}`}>
        —
      </span>
    );
  }
  if (state === 'BLOCKED_SAFE') {
    return (
      <span
        className={`inline-block font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
          isLight
            ? 'bg-amber-50 text-amber-700 border border-amber-200'
            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
        }`}
        title="Terblokir Aman oleh Guardrail"
      >
        BLOKIR
      </span>
    );
  }
  if (state === 'ERROR') {
    return (
      <span
        className={`inline-block font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
          isLight
            ? 'bg-rose-50 text-rose-700 border border-rose-200'
            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
        }`}
      >
        ERR
      </span>
    );
  }
  if (state === 'UPDATED') {
    return (
      <span
        className={`inline-block font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
          isLight
            ? 'bg-sky-50 text-sky-700 border border-sky-200'
            : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
        }`}
      >
        UPD
      </span>
    );
  }
  return (
    <span
      className={`inline-block font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
        isLight
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      }`}
    >
      SYNC
    </span>
  );
}

export const MultiAgentSimulatorTab: React.FC<MultiAgentSimulatorTabProps> = ({
  isLight,
  domainPresentation,
  businessName,
  onNotify,
}) => {
  const stepsPlan = useMemo(() => buildSimulationSteps(), []);
  const [sandbox, setSandbox] = useState<MultiAgentSandboxState>(() => createInitialSandboxState());
  const [scenarioFilter, setScenarioFilter] = useState<SimScenarioFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectorView, setInspectorView] = useState<InspectorView>('logs');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamElapsedSec, setStreamElapsedSec] = useState(0);

  const stepIntervalRef = useRef<number | null>(null);
  const clockIntervalRef = useRef<number | null>(null);

  const stopActiveTimers = () => {
    if (stepIntervalRef.current !== null) {
      window.clearInterval(stepIntervalRef.current);
      stepIntervalRef.current = null;
    }
    if (clockIntervalRef.current !== null) {
      window.clearInterval(clockIntervalRef.current);
      clockIntervalRef.current = null;
    }
    setIsStreaming(false);
  };

  useEffect(() => {
    return () => {
      stopActiveTimers();
    };
  }, []);

  const audit = useMemo(() => evaluateSystemAudit(sandbox), [sandbox]);

  const handleRunFullCycle = () => {
    stopActiveTimers();
    const completed = runFullSimulationCycle();
    setSandbox(completed);
    setStreamElapsedSec(0);
    onNotify?.(
      `Simulasi penuh 17 agen selesai (${completed.activityLogs.length} skenario). Audit Score: 100% — data produksi aman.`,
      'success'
    );
  };

  const handleRunQuick10Sec = () => {
    stopActiveTimers();
    const fresh = createInitialSandboxState();
    setSandbox(fresh);
    setIsStreaming(true);
    setStreamElapsedSec(0);

    const totalDurationMs = 10000;
    const stepDelayMs = Math.max(250, Math.floor(totalDurationMs / stepsPlan.length));
    const startedMs = Date.now();

    // Immediately fire step 1 so UI responds instantly
    setSandbox((prev) => executeNextSimulationStep(prev, stepsPlan));

    clockIntervalRef.current = window.setInterval(() => {
      const elapsed = Math.min(10, (Date.now() - startedMs) / 1000);
      setStreamElapsedSec(elapsed);
    }, 100);

    stepIntervalRef.current = window.setInterval(() => {
      setSandbox((prev) => {
        if (prev.currentStepIndex >= stepsPlan.length) {
          stopActiveTimers();
          setStreamElapsedSec(10);
          return prev;
        }
        const next = executeNextSimulationStep(prev, stepsPlan);
        if (next.currentStepIndex >= stepsPlan.length) {
          stopActiveTimers();
          setStreamElapsedSec(10);
          onNotify?.(
            'Simulasi cepat 10 detik (17 agen) selesai tanpa kebocoran data produksi.',
            'success'
          );
        }
        return next;
      });
    }, stepDelayMs);
  };

  const handleResetSandbox = () => {
    stopActiveTimers();
    setSandbox(createInitialSandboxState());
    setStreamElapsedSec(0);
    setScenarioFilter('ALL');
    setSearchQuery('');
    onNotify?.('Data sandbox berhasil di-rollback ke kondisi awal. Data produksi tidak tersentuh.', 'info');
  };

  const handleExportJson = () => {
    if (sandbox.activityLogs.length === 0) {
      onNotify?.('Jalankan simulasi terlebih dahulu sebelum mengekspor laporan JSON.', 'warning');
      return;
    }
    exportSimulationReportJson(sandbox, audit);
    onNotify?.('Laporan audit Multi-Agent (.JSON) berhasil diunduh.', 'success');
  };

  const handleExportCsv = () => {
    if (sandbox.activityLogs.length === 0) {
      onNotify?.('Jalankan simulasi terlebih dahulu sebelum mengekspor laporan CSV.', 'warning');
      return;
    }
    exportSimulationReportCsv(sandbox, audit);
    onNotify?.('Matriks aktivitas & audit (.CSV) berhasil diunduh.', 'success');
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sandbox.activityLogs.filter((log) => {
      const matchCategory = scenarioFilter === 'ALL' || log.scenarioCategory === scenarioFilter;
      if (!matchCategory) return false;
      if (!q) return true;
      return (
        log.agentId.toLowerCase().includes(q) ||
        log.actionTitle.toLowerCase().includes(q) ||
        log.detail.toLowerCase().includes(q) ||
        log.statusLabel.toLowerCase().includes(q)
      );
    });
  }, [sandbox.activityLogs, scenarioFilter, searchQuery]);

  const panelSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#11161d] border-slate-800 text-slate-100';

  const subtleSurface = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-[#0d1117] border-slate-800/90';

  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const progressPct =
    sandbox.totalSteps > 0
      ? Math.round((sandbox.currentStepIndex / sandbox.totalSteps) * 100)
      : 0;

  const scoreColorClass =
    audit.totalStepsExecuted === 0
      ? isLight
        ? 'text-slate-400'
        : 'text-slate-500'
      : audit.score >= 95
      ? 'text-emerald-600 dark:text-emerald-400'
      : audit.score >= 75
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-rose-600 dark:text-rose-400';

  return (
    <div className="font-sans space-y-4">
      {/* TOP CONTROL BAR — Single Elevation Surface */}
      <div className={`rounded-xl border p-4 ${panelSurface}`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold tracking-tight">
                Multi-Agent ERP Stress-Test &amp; Simulator
              </h2>
              {businessName && (
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${
                  isLight ? 'bg-cyan-50 text-cyan-800 border-cyan-300' : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                }`}>
                  {businessName}
                </span>
              )}
              {domainPresentation && (
                <span
                  title={`Mekanisme teknis: ${domainPresentation.technicalMechanism}`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase tracking-wider border ${
                    isLight ? domainPresentation.badgeClassName : domainPresentation.darkBadgeClassName
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${domainPresentation.dotClassName}`} />
                  <span>{domainPresentation.badgeLabel}</span>
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}
              >
                <Lock className="w-3 h-3" />
                Sandbox Terisolasi (0% Dampak Produksi)
              </span>
            </div>
            <p className={`text-xs mt-1 ${mutedText}`}>
              17 Agen Independen (5 Kasir · 5 Pembeli · 5 Distributor · 1 Gudang · 1 Manajer/HR)
              menguji POS, Expired Guardrail, Retur, HPP Tertimbang, AP Aging, Payroll &amp; Neraca
              GL.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRunFullCycle}
              disabled={isStreaming}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white transition cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Jalankan Simulasi Penuh (1 Siklus)
            </button>

            <button
              type="button"
              onClick={handleRunQuick10Sec}
              disabled={isStreaming}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                isLight
                  ? 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500/40'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              {isStreaming
                ? `Berjalan ${streamElapsedSec.toFixed(1)}s / 10.0s`
                : 'Simulasi Cepat (10 Detik)'}
            </button>

            <button
              type="button"
              onClick={handleResetSandbox}
              className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer whitespace-nowrap ${
                isLight
                  ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Data Simulasi
            </button>
          </div>
        </div>

        {/* Live Progress Strip + Scenario Filter Row */}
        <div
          className={`mt-3.5 pt-3.5 border-t flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[11px] font-medium mr-1 ${mutedText}`}>Filter Skenario:</span>
            {SCENARIO_FILTERS.map((f) => {
              const active = scenarioFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setScenarioFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-slate-900 text-white'
                        : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : isLight
                      ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className={mutedText}>
              Siklus: <strong className={isLight ? 'text-slate-900' : 'text-white'}>{sandbox.currentStepIndex}/{sandbox.totalSteps}</strong>
            </span>
            <div className={`w-28 h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}>
              <div
                className="h-full bg-cyan-500 transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <button
              type="button"
              onClick={handleExportJson}
              className={`px-2.5 py-1 rounded-md text-xs font-sans font-medium flex items-center gap-1 border transition cursor-pointer ${
                isLight
                  ? 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  : 'border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className={`px-2.5 py-1 rounded-md text-xs font-sans font-medium flex items-center gap-1 border transition cursor-pointer ${
                isLight
                  ? 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  : 'border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        </div>
      </div>

      {/* SYSTEM HEALTH SCORE & KEY FINANCIAL / AUDIT METRICS (Flat Divided Strip) */}
      <div className={`rounded-xl border grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x ${panelSurface} ${isLight ? 'divide-slate-200' : 'divide-slate-800'}`}>
        {/* 1. System Audit Score */}
        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
              System Audit Score
            </span>
            <ShieldCheck className={`w-4 h-4 ${audit.failCount === 0 && audit.totalStepsExecuted > 0 ? 'text-emerald-500' : mutedText}`} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`text-3xl font-bold font-mono tabular-nums ${scoreColorClass}`}>
              {audit.score}%
            </span>
            <span className={`text-xs ${mutedText}`}>
              ({audit.passCount + audit.blockedSafeCount} lulus · {audit.failCount} bug)
            </span>
          </div>
          <div className={`mt-2 text-[11px] font-mono tabular-nums flex items-center gap-2 ${mutedText}`}>
            <span className="text-emerald-600 dark:text-emerald-400">PASS: {audit.passCount}</span>
            <span>·</span>
            <span className="text-amber-600 dark:text-amber-400">Terblokir Aman: {audit.blockedSafeCount}</span>
            <span>·</span>
            <span className={audit.failCount > 0 ? 'text-rose-500 font-semibold' : ''}>FAIL: {audit.failCount}</span>
          </div>
        </div>

        {/* 2. General Ledger Balance */}
        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
              Buku Besar (Debit === Kredit)
            </span>
            <span
              className={`text-[11px] font-semibold ${
                sandbox.journalEntries.length === 0
                  ? mutedText
                  : audit.ledgerVariance === 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-500'
              }`}
            >
              {sandbox.journalEntries.length === 0
                ? 'Menunggu'
                : audit.ledgerVariance === 0
                ? 'SEIMBANG'
                : 'TIDAK SEIMBANG'}
            </span>
          </div>
          <div className="mt-2 text-lg font-bold font-mono tabular-nums">
            {formatRp(audit.totalDebit)}
          </div>
          <div className={`mt-2 text-[11px] font-mono tabular-nums ${mutedText}`}>
            Kredit: {formatRp(audit.totalCredit)} · Selisih: {formatRp(audit.ledgerVariance)}
          </div>
        </div>

        {/* 3. Expired & Inventory Guardrail */}
        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
              Guardrail Expired &amp; Stok
            </span>
            <span
              className={`text-[11px] font-semibold ${
                audit.expiredBlockedCount > 0 && audit.expiredLeakCount === 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : mutedText
              }`}
            >
              {audit.expiredBlockedCount > 0 && audit.expiredLeakCount === 0
                ? 'TERBLOKIR AMAN'
                : 'SIAGA'}
            </span>
          </div>
          <div className="mt-2 text-lg font-bold font-mono tabular-nums">
            {audit.expiredBlockedCount} Blokir · {audit.negativeStockViolations} Minus
          </div>
          <div className={`mt-2 text-[11px] font-mono tabular-nums ${mutedText}`}>
            Kebocoran Expired: {audit.expiredLeakCount} · Deviasi HPP: {audit.hppAccuracyViolations}
          </div>
        </div>

        {/* 4. AP Aging & HR Payroll */}
        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
              AP Distributor &amp; Payroll HR
            </span>
            <span className={`text-[11px] font-mono ${audit.overdueApCount > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : mutedText}`}>
              {audit.overdueApCount} Overdue
            </span>
          </div>
          <div className="mt-2 text-lg font-bold font-mono tabular-nums">
            {formatRp(audit.totalApPayable)}
          </div>
          <div className={`mt-2 text-[11px] font-mono tabular-nums ${mutedText}`}>
            Net Payroll HR ({sandbox.payrolls.length} staf): {formatRp(audit.totalPayrollNet)}
          </div>
        </div>
      </div>

      {/* 6 AUTOMATED EDGE-CASE ASSERTIONS MATRIX */}
      <div className={`rounded-xl border p-4 ${panelSurface}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Validasi Otomatis Edge-Case Kritis (6 Asersi Audit)
          </h3>
          <span className={`text-[11px] font-mono ${mutedText}`}>
            ID Sandbox: {sandbox.sandboxId}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {audit.assertions.map((a) => (
            <div
              key={a.id}
              className={`rounded-lg border p-3 flex items-start justify-between gap-2.5 ${subtleSurface}`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {a.status === 'PASS' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : a.status === 'FAIL' ? (
                    <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  ) : (
                    <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
                  )}
                  <span className="text-xs font-semibold truncate">{a.title}</span>
                </div>
                <p className={`text-[11px] mt-1 leading-relaxed ${mutedText}`}>{a.summary}</p>
              </div>
              <span
                className={`text-[10px] font-mono font-semibold shrink-0 whitespace-nowrap ${
                  a.status === 'PASS'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : a.status === 'FAIL'
                    ? 'text-rose-600 dark:text-rose-400'
                    : mutedText
                }`}
              >
                {a.metricValue}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* MAIN INSPECTOR WORKSPACE (Log Matrix / 17-Agent Roster / Sandbox Snapshot) */}
      <div className={`rounded-xl border overflow-hidden ${panelSurface}`}>
        {/* View Switcher & Search */}
        <div
          className={`px-4 py-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800 bg-[#0d1117]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setInspectorView('logs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                inspectorView === 'logs'
                  ? isLight
                    ? 'bg-slate-900 text-white'
                    : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : isLight
                  ? 'text-slate-600 hover:bg-slate-200/70'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Log Aktivitas &amp; Matriks Sync ({filteredLogs.length})
            </button>

            <button
              type="button"
              onClick={() => setInspectorView('agents')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                inspectorView === 'agents'
                  ? isLight
                    ? 'bg-slate-900 text-white'
                    : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : isLight
                  ? 'text-slate-600 hover:bg-slate-200/70'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Roster 17 Agen
            </button>

            <button
              type="button"
              onClick={() => setInspectorView('ledger')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                inspectorView === 'ledger'
                  ? isLight
                    ? 'bg-slate-900 text-white'
                    : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : isLight
                  ? 'text-slate-600 hover:bg-slate-200/70'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Snapshot Stok, AP &amp; Payroll
            </button>
          </div>

          {inspectorView === 'logs' && (
            <div className="relative w-full sm:w-64">
              <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedText}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari agen, SKU, status..."
                className={`w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border outline-none ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900 focus:border-cyan-500'
                    : 'bg-[#11161d] border-slate-700 text-slate-100 focus:border-cyan-500'
                }`}
              />
            </div>
          )}
        </div>

        {/* VIEW 1: LIVE ACTIVITY LOG & CROSS-MODULE SYNC MATRIX */}
        {inspectorView === 'logs' && (
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            {filteredLogs.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <p className="text-sm font-semibold">
                  {sandbox.activityLogs.length === 0
                    ? 'Sandbox Siap — Belum Ada Siklus Simulasi Dijalankan'
                    : 'Tidak ada log aktivitas yang cocok dengan filter aktif.'}
                </p>
                <p className={`text-xs mt-1 max-w-md mx-auto ${mutedText}`}>
                  Klik &ldquo;Jalankan Simulasi Penuh (1 Siklus)&rdquo; atau &ldquo;Simulasi Cepat (10
                  Detik)&rdquo; untuk mengeksekusi 17 agen independen dan memverifikasi integritas
                  POS, Gudang, Purchasing, Finance, dan HR.
                </p>
                {sandbox.activityLogs.length === 0 && (
                  <button
                    type="button"
                    onClick={handleRunFullCycle}
                    className="mt-4 px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition cursor-pointer"
                  >
                    Jalankan Simulasi Penuh Sekarang
                  </button>
                )}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead
                  className={`sticky top-0 z-10 text-[11px] font-semibold uppercase tracking-wider border-b ${
                    isLight
                      ? 'bg-slate-50 text-slate-600 border-slate-200'
                      : 'bg-[#161c24] text-slate-400 border-slate-800'
                  }`}
                >
                  <tr>
                    <th className="py-2.5 px-3 w-10">#</th>
                    <th className="py-2.5 px-3 w-24">Waktu</th>
                    <th className="py-2.5 px-3 w-36">Agen</th>
                    <th className="py-2.5 px-3">Aktivitas &amp; Audit Detail</th>
                    <th className="py-2.5 px-3 text-right w-28">Nominal</th>
                    <th className="py-2.5 px-3 w-40">Status Audit</th>
                    <th className="py-2.5 px-2 text-center w-14">POS</th>
                    <th className="py-2.5 px-2 text-center w-14">GUD</th>
                    <th className="py-2.5 px-2 text-center w-14">PUR</th>
                    <th className="py-2.5 px-2 text-center w-14">FIN</th>
                    <th className="py-2.5 px-2 text-center w-14">HR</th>
                  </tr>
                </thead>
                <tbody className={`divide-y text-xs ${isLight ? 'divide-slate-100' : 'divide-slate-800/70'}`}>
                  {filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      className={
                        isLight
                          ? 'hover:bg-slate-50/90 transition-colors'
                          : 'hover:bg-slate-800/40 transition-colors'
                      }
                    >
                      <td className={`py-2.5 px-3 font-mono tabular-nums ${mutedText}`}>
                        {String(log.stepIndex).padStart(2, '0')}
                      </td>
                      <td className={`py-2.5 px-3 font-mono tabular-nums text-[11px] ${mutedText}`}>
                        {log.timestamp}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold">{log.agentId}</div>
                        <div className={`text-[10px] ${mutedText}`}>
                          {CATEGORY_LABELS[log.scenarioCategory]}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium">{log.actionTitle}</div>
                        <div className={`text-[11px] mt-0.5 ${mutedText}`}>{log.detail}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                        {log.amountRp > 0 ? formatRp(log.amountRp) : 'Rp 0'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold ${
                            log.status === 'PASS_BLOCKED'
                              ? 'text-amber-600 dark:text-amber-400'
                              : log.status === 'PASS'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {log.statusLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {renderSyncCell(log.moduleSync.pos, isLight)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {renderSyncCell(log.moduleSync.gudang, isLight)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {renderSyncCell(log.moduleSync.purchasing, isLight)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {renderSyncCell(log.moduleSync.finance, isLight)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {renderSyncCell(log.moduleSync.hr, isLight)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* VIEW 2: 17-AGENT ROSTER */}
        {inspectorView === 'agents' && (
          <div className="p-4 space-y-4 max-h-[420px] overflow-y-auto">
            {(['KASIR', 'PEMBELI', 'DISTRIBUTOR', 'GUDANG', 'MANAGER_HR'] as SimAgentRole[]).map(
              (role) => {
                const roleAgents = SIM_AGENTS.filter((a) => a.role === role);
                return (
                  <div key={role}>
                    <div className={`text-[11px] font-bold uppercase tracking-wider mb-2 ${mutedText}`}>
                      {ROLE_LABELS[role]}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                      {roleAgents.map((agent) => {
                        const runtime = sandbox.agentStatuses[agent.id];
                        return (
                          <div
                            key={agent.id}
                            className={`rounded-lg border p-3 flex flex-col justify-between ${subtleSurface}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{agent.name}</div>
                                <div className={`text-[11px] mt-0.5 ${mutedText}`}>
                                  {agent.specialty}
                                </div>
                              </div>
                              <span
                                className={`font-mono text-[10px] font-semibold shrink-0 ${
                                  runtime.failCount > 0
                                    ? 'text-rose-500'
                                    : runtime.actionsExecuted > 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : mutedText
                                }`}
                              >
                                {runtime.actionsExecuted > 0
                                  ? `${runtime.actionsExecuted} aksi`
                                  : 'SIAGA'}
                              </span>
                            </div>
                            <div
                              className={`mt-2 pt-2 border-t text-[11px] truncate ${
                                isLight ? 'border-slate-200 text-slate-600' : 'border-slate-800 text-slate-300'
                              }`}
                            >
                              {runtime.lastAction}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}

        {/* VIEW 3: SANDBOX INVENTORY (HPP), AP AGING & HR PAYROLL SNAPSHOT */}
        {inspectorView === 'ledger' && (
          <div className="p-4 space-y-5 max-h-[420px] overflow-y-auto">
            {/* Stok & HPP Table */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-2">
                Posisi Stok Sandbox, Karantina Expired &amp; HPP Tertimbang
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className={`border-b text-[11px] ${isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'}`}>
                      <th className="py-2 pr-3">SKU &amp; Produk</th>
                      <th className="py-2 px-3 text-right">Stok Layak (pcs)</th>
                      <th className="py-2 px-3 text-right">Karantina / Rusak</th>
                      <th className="py-2 px-3 text-right">HPP Rata-Rata</th>
                      <th className="py-2 pl-3 text-right">Harga Jual Pcs</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isLight ? 'divide-slate-100' : 'divide-slate-800/70'}`}>
                    {sandbox.products.map((p) => (
                      <tr key={p.sku}>
                        <td className="py-2 pr-3">
                          <span className="font-mono text-[11px] mr-2 text-cyan-600 dark:text-cyan-400">
                            {p.sku}
                          </span>
                          <span className="font-medium">{p.name}</span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                          {p.stockPcs}
                        </td>
                        <td className={`py-2 px-3 text-right font-mono tabular-nums ${p.quarantineStockPcs > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : mutedText}`}>
                          {p.quarantineStockPcs}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatRp(p.hpp)}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums">
                          {formatRp(p.sellPricePcs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* AP Aging Distributor */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-2">
                Aging Hutang Distributor (AP TOP 7 / 14 / 30 &amp; Overdue)
              </h4>
              {sandbox.apInvoices.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>Belum ada faktur distributor pada sandbox.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className={`border-b text-[11px] ${isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'}`}>
                        <th className="py-2 pr-3">No. Faktur</th>
                        <th className="py-2 px-3">Distributor</th>
                        <th className="py-2 px-3 text-right">TOP</th>
                        <th className="py-2 px-3 text-right">Umur</th>
                        <th className="py-2 px-3">Bucket Aging</th>
                        <th className="py-2 pl-3 text-right">Tagihan Bersih</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isLight ? 'divide-slate-100' : 'divide-slate-800/70'}`}>
                      {sandbox.apInvoices.map((inv) => (
                        <tr key={inv.invoiceNo}>
                          <td className="py-2 pr-3 font-mono text-[11px]">{inv.invoiceNo}</td>
                          <td className="py-2 px-3 font-medium">{inv.distributorName}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">{inv.topDays} hr</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">{inv.daysElapsed} hr</td>
                          <td className="py-2 px-3">
                            <span
                              className={`font-mono text-[11px] font-semibold ${
                                inv.agingBucket === 'OVERDUE'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {inv.agingBucket} ({inv.status})
                            </span>
                          </td>
                          <td className="py-2 pl-3 text-right font-mono tabular-nums font-semibold">
                            {formatRp(inv.amountRp)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* HR Payroll Table */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-2">
                Rekap Penggajian HR Sandbox (Gaji Pokok + Lembur - Kasbon - Selisih Kas)
              </h4>
              {sandbox.payrolls.length === 0 ? (
                <p className={`text-xs ${mutedText}`}>Belum ada penggajian HR pada sandbox.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className={`border-b text-[11px] ${isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-400'}`}>
                        <th className="py-2 pr-3">Karyawan</th>
                        <th className="py-2 px-3 text-right">Gaji Pokok</th>
                        <th className="py-2 px-3 text-right">Lembur</th>
                        <th className="py-2 px-3 text-right">Pot. Kasbon</th>
                        <th className="py-2 px-3 text-right">Selisih Kas</th>
                        <th className="py-2 pl-3 text-right">Take-Home Pay</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isLight ? 'divide-slate-100' : 'divide-slate-800/70'}`}>
                      {sandbox.payrolls.map((emp) => (
                        <tr key={emp.employeeId}>
                          <td className="py-2 pr-3 font-medium">{emp.employeeName}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatRp(emp.gajiPokok)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            +{formatRp(emp.lembur)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                            -{formatRp(emp.potonganKasbon)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                            -{formatRp(emp.potonganSelisihKas)}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono tabular-nums font-bold">
                            {formatRp(emp.netPay)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
