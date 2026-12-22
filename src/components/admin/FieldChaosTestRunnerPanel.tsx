import React, { useState, useRef } from 'react';
import {
  Play,
  Upload,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  FileJson,
  Download,
  Code2,
  AlertTriangle,
  Boxes,
  Wallet,
  BookOpen,
  Users,
  PackageX,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  DEFAULT_FIELD_CHAOS_SUITE,
  FieldChaosRunReport,
  FieldChaosSuite,
  runFieldChaosTestSuite,
} from '../../utils/fieldChaosEngine';

import { DomainPresentationInfo } from '../../utils/businessDomainConfig';

interface FieldChaosTestRunnerPanelProps {
  isLight: boolean;
  domainPresentation?: DomainPresentationInfo;
  businessName?: string;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const formatAssertionValue = (val: number | boolean | string): string => {
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') {
    if (Math.abs(val) >= 1000) {
      return `${val < 0 ? '-' : ''}Rp ${Math.abs(val).toLocaleString('id-ID')} (${val})`;
    }
    return String(val);
  }
  return String(val);
};

export const FieldChaosTestRunnerPanel: React.FC<FieldChaosTestRunnerPanelProps> = ({
  isLight,
  domainPresentation,
  businessName,
  onNotify,
}) => {
  const [jsonText, setJsonText] = useState<string>(() =>
    JSON.stringify(DEFAULT_FIELD_CHAOS_SUITE, null, 2)
  );
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState<boolean>(false);
  const [report, setReport] = useState<FieldChaosRunReport | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const executeSuiteObject = (suiteObj: FieldChaosSuite, sourceLabel: string) => {
    if (!suiteObj || !Array.isArray(suiteObj.scenarios) || suiteObj.scenarios.length === 0) {
      setJsonError('Struktur JSON harus memiliki array "scenarios" minimal 1 skenario uji.');
      onNotify?.('Format JSON test suite tidak valid.', 'error');
      return;
    }
    setJsonError(null);
    // Strictly isolated in-memory simulation — ZERO mutations to React/AppContext/localStorage/DB
    const runResult = runFieldChaosTestSuite({
      ...suiteObj,
      execution_mode: 'ISOLATED_IN_MEMORY_SANDBOX',
    });
    setReport(runResult);
    onNotify?.(
      `${sourceLabel}: ${runResult.passedCount}/${runResult.totalScenarios} skenario PASS (Sandbox Memori Terisolasi).`,
      runResult.allPassed ? 'success' : 'warning'
    );
  };

  const handleRunDefaultSuite = () => {
    const defaultFormatted = JSON.stringify(DEFAULT_FIELD_CHAOS_SUITE, null, 2);
    setJsonText(defaultFormatted);
    setUploadedFileName(null);
    executeSuiteObject(DEFAULT_FIELD_CHAOS_SUITE, 'Suite Uji Field Chaos v1');
  };

  const handleRunEditorJson = () => {
    try {
      const parsed = JSON.parse(jsonText) as FieldChaosSuite;
      executeSuiteObject(parsed, parsed.test_suite || 'Custom JSON Chaos Suite');
    } catch (err: any) {
      const msg = `JSON tidak valid: ${err?.message || 'Periksa tanda kutip dan kurung kurawal.'}`;
      setJsonError(msg);
      onNotify?.(msg, 'error');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) {
      setJsonError('Hanya file berformat .json yang diizinkan.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setJsonText(text);
      setUploadedFileName(file.name);
      setShowEditor(true);
      try {
        const parsed = JSON.parse(text) as FieldChaosSuite;
        executeSuiteObject(parsed, `File ${file.name}`);
      } catch (err: any) {
        setJsonError(`Gagal mem-parse ${file.name}: ${err?.message || 'JSON rusak'}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadReport = () => {
    if (!report) return;
    try {
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report.suiteName}_report_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {}
  };

  return (
    <div
      className={`rounded-2xl border p-6 space-y-5 transition-all ${
        isLight
          ? 'bg-white border-cyan-500/70 shadow-[0_0_20px_rgba(6,182,212,0.14)] text-slate-900'
          : 'bg-[#161b22] border-cyan-500/35 shadow-[0_0_22px_rgba(6,182,212,0.08)] text-white'
      }`}
    >
      {/* Header & Isolation Guarantee */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-cyan-500/20">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-400 border border-cyan-500/35">
              <FileJson className="w-3.5 h-3.5" />
              AUTOMATED JSON CHAOS &amp; LOGIC TEST RUNNER
            </span>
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
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/35">
              <ShieldCheck className="w-3.5 h-3.5" />
              ISOLATED IN-MEMORY SANDBOX • ZERO IMPACT PRODUKSI &amp; DEMO
            </span>
          </div>
          <h3 className={`text-lg font-black tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
            Simulator Uji Logika &amp; Field Chaos Lintas-Modul (POS • Purchasing • Gudang • Finance • HR)
          </h3>
          <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-gray-400'}`}>
            Mengeksekusi skenario uji ekstrem (barang kedaluwarsa, retur beda shift, blokir PO distributor overdue, QC short delivery + Nota Debit, kasir sakit lembur, dan selisih kas laci ke potongan payroll) sepenuhnya di <strong>memori sementara terisolasi</strong> tanpa menyentuh database aktif, Mode Demo, atau Kunci Gerbang Login.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRunDefaultSuite}
            className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer transition active:scale-95 shadow-lg shadow-cyan-500/25"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Jalankan Suite Uji Field Chaos v1 (6 Skenario)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border cursor-pointer transition ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700'
                : 'bg-[#0d1117] hover:bg-gray-800 border-gray-700 text-gray-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            <span>Upload .json</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setShowEditor((prev) => !prev)}
            className={`px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border cursor-pointer transition ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700'
                : 'bg-[#0d1117] hover:bg-gray-800 border-gray-700 text-gray-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5 text-amber-400" />
            <span>Editor JSON</span>
            {showEditor ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* JSON Editor & Custom Suite Input */}
      {showEditor && (
        <div
          className={`rounded-xl border p-4 space-y-3 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-gray-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <FileJson className="w-4 h-4 text-cyan-400" />
              <span>Payload Skenario JSON {uploadedFileName ? `(${uploadedFileName})` : '(Default Field Chaos v1)'}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setJsonText(JSON.stringify(DEFAULT_FIELD_CHAOS_SUITE, null, 2));
                  setUploadedFileName(null);
                  setJsonError(null);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1 cursor-pointer ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    : 'bg-[#161b22] border-gray-700 text-gray-300 hover:bg-gray-800'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                Reset Default v1
              </button>
              <button
                type="button"
                onClick={handleRunEditorJson}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition"
              >
                <Play className="w-3 h-3 fill-current" />
                Jalankan JSON Editor
              </button>
            </div>
          </div>

          <textarea
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              setJsonError(null);
            }}
            spellCheck={false}
            rows={14}
            className={`w-full rounded-xl border p-3 font-mono text-[11px] leading-relaxed outline-none resize-y ${
              isLight
                ? 'bg-white border-slate-300 text-slate-800 focus:border-cyan-500'
                : 'bg-[#090d13] border-gray-700 text-cyan-100 focus:border-cyan-500'
            }`}
          />

          {jsonError && (
            <div className="p-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{jsonError}</span>
            </div>
          )}
        </div>
      )}

      {/* Results Area */}
      {!report ? (
        <div
          className={`rounded-xl border border-dashed p-6 text-center space-y-2 ${
            isLight ? 'bg-slate-50 border-slate-300 text-slate-600' : 'bg-[#0d1117]/70 border-gray-700 text-gray-400'
          }`}
        >
          <p className="text-xs font-semibold">
            Belum ada hasil pengujian pada sesi ini. Klik tombol <strong>&quot;Jalankan Suite Uji Field Chaos v1 (6 Skenario)&quot;</strong> di atas untuk memverifikasi seluruh aturan bisnis lintas-modul secara otomatis.
          </p>
          <p className="text-[11px] opacity-80">
            Skenario terintegrasi: SCN-01-EXPIRY · SCN-02-RETUR · SCN-03-OVERDUE-DIST · SCN-04-SHORT-DELIVERY · SCN-05-SICK-SHIFT · SCN-06-CASH-SHORTAGE
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div
              className={`p-3.5 rounded-xl border ${
                report.allPassed
                  ? isLight
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-emerald-500/10 border-emerald-500/40'
                  : isLight
                  ? 'bg-rose-50 border-rose-300'
                  : 'bg-rose-500/10 border-rose-500/40'
              }`}
            >
              <div className="text-[10px] font-mono uppercase tracking-wider opacity-70">Status Suite</div>
              <div
                className={`text-base font-black mt-0.5 flex items-center gap-1.5 ${
                  report.allPassed ? 'text-emerald-500' : 'text-rose-500'
                }`}
              >
                {report.allPassed ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                <span>{report.allPassed ? 'ALL PASS' : 'ADA FAIL'}</span>
              </div>
              <div className="text-[10px] font-mono opacity-70 truncate mt-0.5">{report.suiteName}</div>
            </div>

            <div
              className={`p-3.5 rounded-xl border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-gray-800'
              }`}
            >
              <div className="text-[10px] font-mono uppercase tracking-wider opacity-70">Skenario PASS</div>
              <div className="text-lg font-mono font-black text-emerald-500 mt-0.5">
                {report.passedCount} / {report.totalScenarios}
              </div>
              <div className="text-[10px] opacity-70">Durasi: {report.totalDurationMs} ms</div>
            </div>

            <div
              className={`p-3.5 rounded-xl border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-gray-800'
              }`}
            >
              <div className="text-[10px] font-mono uppercase tracking-wider opacity-70">Skenario FAIL</div>
              <div
                className={`text-lg font-mono font-black mt-0.5 ${
                  report.failedCount > 0 ? 'text-rose-500' : 'text-slate-400'
                }`}
              >
                {report.failedCount}
              </div>
              <div className="text-[10px] opacity-70">Validasi Ketat Expected vs Actual</div>
            </div>

            <div
              className={`p-3.5 rounded-xl border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-gray-800'
              }`}
            >
              <div className="text-[10px] font-mono uppercase tracking-wider opacity-70">Isolasi Database</div>
              <div className="text-xs font-bold text-cyan-500 mt-1 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>0 Mutasi Produksi</span>
              </div>
              <div className="text-[10px] opacity-70 mt-0.5">Mode Demo &amp; PIN Lock Aman</div>
            </div>

            <div
              className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-gray-800'
              }`}
            >
              <div className="text-[10px] font-mono uppercase tracking-wider opacity-70">Ekspor Hasil</div>
              <button
                type="button"
                onClick={handleDownloadReport}
                className={`mt-1.5 w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                    : 'bg-[#161b22] hover:bg-gray-800 border-gray-700 text-cyan-300'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Report .json</span>
              </button>
            </div>
          </div>

          {/* Per-Scenario PASS / FAIL Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {report.results.map((scn) => (
              <div
                key={scn.id}
                className={`rounded-xl border p-4 space-y-3 transition-all ${
                  scn.passed
                    ? isLight
                      ? 'bg-white border-emerald-300 shadow-sm'
                      : 'bg-[#0d1117] border-emerald-500/35'
                    : isLight
                    ? 'bg-rose-50/50 border-rose-300 shadow-sm'
                    : 'bg-rose-950/20 border-rose-500/45'
                }`}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                        {scn.id}
                      </span>
                      <span className="text-[10px] font-mono opacity-60">{scn.durationMs} ms</span>
                    </div>
                    <h4 className={`text-sm font-bold mt-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {scn.name}
                    </h4>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-black flex items-center gap-1 shrink-0 border ${
                      scn.passed
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                    }`}
                  >
                    {scn.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {scn.passed ? 'PASS' : 'FAIL'}
                  </span>
                </div>

                {scn.error && (
                  <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-400 text-[11px]">
                    {scn.error}
                  </div>
                )}

                {/* Expected vs Actual Table */}
                <div className="overflow-x-auto rounded-lg border border-gray-700/30">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className={isLight ? 'bg-slate-100 text-slate-600' : 'bg-[#161b22] text-gray-400'}>
                        <th className="py-1.5 px-2.5 font-semibold">Assertion</th>
                        <th className="py-1.5 px-2.5 font-semibold">Expected</th>
                        <th className="py-1.5 px-2.5 font-semibold">Actual</th>
                        <th className="py-1.5 px-2 text-center font-semibold">Hasil</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700/25">
                      {scn.assertions.map((a) => (
                        <tr key={a.key}>
                          <td className="py-1.5 px-2.5">
                            <div className="font-semibold">{a.label}</div>
                            <div className="text-[10px] font-mono opacity-55">{a.key}</div>
                          </td>
                          <td className="py-1.5 px-2.5 font-mono text-cyan-500">
                            {formatAssertionValue(a.expected)}
                          </td>
                          <td
                            className={`py-1.5 px-2.5 font-mono font-bold ${
                              a.passed ? 'text-emerald-500' : 'text-rose-500'
                            }`}
                          >
                            {formatAssertionValue(a.actual)}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                a.passed
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {a.passed ? 'PASS' : 'FAIL'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Sandbox State Telemetry Summary */}
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-lg text-[11px] border ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#161b22]/80 border-gray-800'
                  }`}
                >
                  <div className="flex items-start gap-1.5">
                    <Boxes className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="opacity-60 block text-[10px]">Stok Aktif</span>
                      <span className="font-mono font-semibold">{scn.snapshot.activeStockSummary}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <PackageX className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="opacity-60 block text-[10px]">Karantina / Retur</span>
                      <span className="font-mono font-semibold">{scn.snapshot.quarantineStockSummary}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="opacity-60 block text-[10px]">Kas Laci / Shift</span>
                      <span className="font-mono font-semibold">{scn.snapshot.drawerCashSummary}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="opacity-60 block text-[10px]">Jurnal Finance / Piutang</span>
                      <span className="font-mono font-semibold">{scn.snapshot.financeJournalSummary}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5 sm:col-span-2">
                    <Users className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="opacity-60 block text-[10px]">HR Payroll (Lembur / Potongan)</span>
                      <span className="font-mono font-semibold">{scn.snapshot.payrollSummary}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
