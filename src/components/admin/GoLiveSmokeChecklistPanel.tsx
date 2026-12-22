import React, { useState } from 'react';
import { CheckCircle2, XCircle, Play, ShieldCheck, RefreshCw, AlertTriangle } from 'lucide-react';
import {
  SmokeSuiteReport,
  runGoLiveIntegrationSmokeSuite,
} from '../../utils/integrationSmokeSuite';
import { loadDeadLetterQueue, clearDeadLetterQueue } from '../../utils/eventDlq';

interface GoLiveSmokeChecklistPanelProps {
  isLight: boolean;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const GoLiveSmokeChecklistPanel: React.FC<GoLiveSmokeChecklistPanelProps> = ({
  isLight,
  onNotify,
}) => {
  const [report, setReport] = useState<SmokeSuiteReport | null>(null);
  const [running, setRunning] = useState(false);
  const [dlqItems, setDlqItems] = useState(() => loadDeadLetterQueue());

  const handleRun = async () => {
    setRunning(true);
    try {
      const result = await runGoLiveIntegrationSmokeSuite();
      setReport(result);
      setDlqItems(loadDeadLetterQueue());
      onNotify?.(
        `Smoke Test Go-Live selesai: ${result.passedScenarios}/${result.totalScenarios} skenario PASS (${result.overallStatus}).`,
        result.overallStatus === 'PASS' ? 'success' : 'warning'
      );
    } finally {
      setRunning(false);
    }
  };

  const handleClearDlq = () => {
    clearDeadLetterQueue();
    setDlqItems([]);
    onNotify?.('Antrean DLQ lokal berhasil dibersihkan.', 'info');
  };

  return (
    <div
      className={`p-5 rounded-2xl border space-y-4 ${
        isLight
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-[#161b22] border-gray-800 text-white'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold flex flex-wrap items-center gap-2">
              <span>Checklist Smoke Test Go-Live (Integrasi End-to-End)</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-sky-500/15 text-sky-400 border border-sky-500/30">
                SANDBOX ONLY
              </span>
            </h3>
            <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-600' : 'text-gray-400'}`}>
              Verifikasi Clean Slate, RBAC × TerminalProfile, e-POD/GL/Re-Run/Idempotency/Reversal,
              Offline Retry/409/DLQ, dan Validasi Env/Redaksi tanpa memutasi ledger produksi.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {dlqItems.length > 0 && (
            <button
              type="button"
              onClick={handleClearDlq}
              className="px-3 py-2 rounded-xl text-[11px] font-semibold border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 flex items-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>DLQ: {dlqItems.length} (Bersihkan)</span>
            </button>
          )}
          <button
            type="button"
            disabled={running}
            onClick={handleRun}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {running ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{running ? 'Menjalankan...' : 'Jalankan Smoke Suite'}</span>
          </button>
        </div>
      </div>

      {report && (
        <div className="space-y-2.5 pt-2 border-t border-gray-800/40">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono">
              Hasil:{' '}
              <strong
                className={
                  report.overallStatus === 'PASS' ? 'text-emerald-400' : 'text-rose-400'
                }
              >
                {report.overallStatus} ({report.passedScenarios}/{report.totalScenarios} Skenario)
              </strong>
            </span>
            <span className={`font-mono text-[10px] ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
              Dieksekusi: {new Date(report.executedAt).toLocaleString('id-ID')}
            </span>
          </div>

          <div className="space-y-2">
            {report.scenarios.map((sc) => (
              <div
                key={sc.id}
                className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                  sc.status === 'PASS'
                    ? isLight
                      ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                    : isLight
                    ? 'bg-rose-50/70 border-rose-300 text-rose-950'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold flex items-center gap-2">
                    {sc.status === 'PASS' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span>
                      ({sc.id.toLowerCase()}) {sc.title}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] shrink-0">
                    {sc.status} • {sc.traceId}
                  </div>
                </div>
                <div className="pl-6 space-y-0.5 text-[11px] opacity-90">
                  {sc.assertions.map((a, idx) => (
                    <div key={idx} className="font-mono">
                      [{a.pass ? 'PASS' : 'FAIL'}] {a.name} — {a.detail}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
