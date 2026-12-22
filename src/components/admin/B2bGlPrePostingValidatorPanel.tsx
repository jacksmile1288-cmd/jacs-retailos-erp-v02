import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Play,
  ArrowRight,
  Database,
  RefreshCw,
  FileText,
  Building2,
  ExternalLink,
  Layers,
  FileCheck2,
} from 'lucide-react';
import {
  B2bGlQueueItem,
  getB2bGlStatusCounts,
  loadB2bGlQueue,
  reRunB2bGlQueueItem,
  saveB2bGlQueue,
  STANDARD_B2B_COA_ACCOUNTS,
  validateB2bEpodToInvoiceGl,
  GlValidationResult,
} from '../../utils/glValidator';
import { DomainPresentationInfo } from '../../utils/businessDomainConfig';
import { loadDeadLetterQueue } from '../../utils/eventDlq';
import { useApp } from '../../context/AppContext';

interface B2bGlPrePostingValidatorPanelProps {
  isLight: boolean;
  domainPresentation?: DomainPresentationInfo;
  onNotify?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  onJournalPosted?: (journal: any) => void;
}

interface ProbeResult {
  title: string;
  expectedStatus: string;
  actualStatus: string;
  pass: boolean;
  message: string;
}

export const B2bGlPrePostingValidatorPanel: React.FC<B2bGlPrePostingValidatorPanelProps> = ({
  isLight,
  domainPresentation,
  onNotify,
  onJournalPosted,
}) => {
  const { currentUser, activeUser, isSuperAdminAuthenticated, addAuditLog, showToast } = useApp();
  const [queueItems, setQueueItems] = useState<B2bGlQueueItem[]>(() => loadB2bGlQueue());
  const [dlqCount, setDlqCount] = useState<number>(() =>
    loadDeadLetterQueue().filter((d) => d.status === 'DLQ').length
  );
  const [coaOverridesByDraft, setCoaOverridesByDraft] = useState<
    Record<string, { debitAccountCode: string; creditAccountCode: string }>
  >({});
  const [isProcessingId, setIsProcessingId] = useState<string | null>(null);
  const [probeResults, setProbeResults] = useState<ProbeResult[] | null>(null);
  const [isProbing, setIsProbing] = useState<boolean>(false);

  const actorName = useMemo(() => {
    return currentUser?.name || activeUser?.name || (isSuperAdminAuthenticated ? 'SUPERADMIN' : 'ADMIN');
  }, [currentUser, activeUser, isSuperAdminAuthenticated]);

  const refreshQueue = useCallback(() => {
    setQueueItems(loadB2bGlQueue());
    setDlqCount(loadDeadLetterQueue().filter((d) => d.status === 'DLQ').length);
  }, []);

  useEffect(() => {
    const handleUpdated = () => refreshQueue();
    window.addEventListener('jacs_b2b_gl_queue_updated', handleUpdated);
    window.addEventListener('jacs_integration_dlq_updated', handleUpdated);
    window.addEventListener('storage', handleUpdated);
    return () => {
      window.removeEventListener('jacs_b2b_gl_queue_updated', handleUpdated);
      window.removeEventListener('jacs_integration_dlq_updated', handleUpdated);
      window.removeEventListener('storage', handleUpdated);
    };
  }, [refreshQueue]);

  const statusCounts = useMemo(() => {
    const blocked = queueItems.filter((q) => q.status === 'BLOCKED_COA_MAPPING').length;
    const pending = queueItems.filter((q) => q.status === 'PENDING_GL_REVIEW').length;
    const posted = queueItems.filter((q) => q.status === 'POSTED').length;
    return {
      blocked,
      pending,
      posted,
      actionRequired: blocked + pending,
    };
  }, [queueItems]);

  const handleExecuteRerun = (item: B2bGlQueueItem) => {
    setIsProcessingId(item.id);
    try {
      const result = reRunB2bGlQueueItem({
        itemId: item.id,
        accountOverrides: coaOverridesByDraft,
        actorName,
        onJournalPosted: (j) => {
          if (onJournalPosted) {
            onJournalPosted(j);
          }
        },
      });

      refreshQueue();

      if (result.skippedDuplicate) {
        addAuditLog?.(
          'B2B_GL_RERUN_DUPLICATE_SKIP',
          `[${result.traceId || item.traceId || '-'}] Re-Run GL dilewati (duplikat idempotency) untuk ${item.doNumber} / ${item.invoiceNo}.`,
          'INFO'
        );
        showToast?.(result.message, 'info');
        onNotify?.(result.message, 'info');
      } else if (result.success) {
        addAuditLog?.(
          'B2B_GL_RERUN_SUCCESS',
          `[${result.traceId || item.traceId || '-'}] Re-Run GL berhasil diposting untuk ${item.doNumber} / ${item.invoiceNo} oleh ${actorName}.`,
          'INFO'
        );
        const msg = result.message || `Re-Run GL berhasil diposting ke Buku Besar.`;
        showToast?.(msg, 'success');
        onNotify?.(msg, 'success');
      } else {
        addAuditLog?.(
          'B2B_GL_RERUN_FAILED',
          `[${result.traceId || item.traceId || '-'}] Re-Run GL ditolak untuk ${item.doNumber} / ${item.invoiceNo}: ${result.message}`,
          'WARNING'
        );
        const msg = result.message || `Re-Run GL gagal divalidasi.`;
        showToast?.(msg, 'error');
        onNotify?.(msg, 'error');
      }
    } finally {
      setIsProcessingId(null);
    }
  };

  const handleRunSimulatorProbe = () => {
    setIsProbing(true);
    try {
      const results: ProbeResult[] = [];

      // Test 1: Skenario COA Lengkap & Sah
      const test1 = validateB2bEpodToInvoiceGl({
        doNumber: 'DO-TEST-001',
        invoiceNo: 'INV-TEST-001',
        isDummySeed: false,
        periodStatus: 'OPEN',
        journals: [
          {
            id: 'j-t1',
            date: '2026-12-21',
            reference: 'INV-TEST-001',
            description: 'Uji Jurnal Lengkap',
            lines: [
              { accountCode: '1201', accountName: 'Piutang Usaha B2B', debit: 1500000, credit: 0 },
              { accountCode: '4101', accountName: 'Pendapatan Penjualan B2B', debit: 0, credit: 1500000 },
            ],
          },
        ],
        accountDirectory: {
          '1201': { isHeader: false, isLeaf: true, isActive: true },
          '4101': { isHeader: false, isLeaf: true, isActive: true },
        },
      });
      results.push({
        title: 'Probe 1: Validasi Jurnal Sah (1201 Piutang vs 4101 Pendapatan)',
        expectedStatus: 'POSTED',
        actualStatus: test1.status,
        pass: test1.status === 'POSTED' && test1.valid,
        message: test1.valid
          ? 'Lolos validasi pra-posting (status POSTED). Zero fallback dummy terjamin.'
          : test1.issues.map((i) => i.message).join('; '),
      });

      // Test 2: Skenario Akun Header Non-Leaf (Dilarang diposting)
      const test2 = validateB2bEpodToInvoiceGl({
        doNumber: 'DO-TEST-002',
        invoiceNo: 'INV-TEST-002',
        isDummySeed: false,
        periodStatus: 'OPEN',
        journals: [
          {
            id: 'j-t2',
            date: '2026-12-21',
            reference: 'INV-TEST-002',
            description: 'Uji Akun Header',
            lines: [
              { accountCode: '1000', accountName: 'AKTIVA LANCAR (HEADER)', debit: 500000, credit: 0 },
              { accountCode: '4101', accountName: 'Pendapatan B2B', debit: 0, credit: 500000 },
            ],
          },
        ],
        accountDirectory: {
          '1000': { isHeader: true, isLeaf: false, isActive: true },
          '4101': { isHeader: false, isLeaf: true, isActive: true },
        },
      });
      results.push({
        title: 'Probe 2: Blokir Akun Header Non-Leaf (1000 AKTIVA LANCAR)',
        expectedStatus: 'BLOCKED_COA_MAPPING',
        actualStatus: test2.status,
        pass: test2.status === 'BLOCKED_COA_MAPPING' && !test2.valid,
        message: test2.issues.some((i) => i.code === 'COA_HEADER_NOT_POSTABLE')
          ? 'Berhasil diblokir: COA_HEADER_NOT_POSTABLE terdeteksi ketat.'
          : 'Gagal mendeteksi akun header!',
      });

      // Test 3: Skenario Pemetaan Kosong (Missing Account Code)
      const test3 = validateB2bEpodToInvoiceGl({
        doNumber: 'DO-TEST-003',
        invoiceNo: 'INV-TEST-003',
        isDummySeed: false,
        periodStatus: 'OPEN',
        journals: [
          {
            id: 'j-t3',
            date: '2026-12-21',
            reference: 'INV-TEST-003',
            description: 'Uji Pemetaan Kosong',
            lines: [
              { accountCode: '', accountName: '', debit: 750000, credit: 0 },
              { accountCode: '4101', accountName: 'Pendapatan', debit: 0, credit: 750000 },
            ],
          },
        ],
      });
      results.push({
        title: 'Probe 3: Blokir Pemetaan Akun Kosong (COA_MAPPING_MISSING)',
        expectedStatus: 'BLOCKED_COA_MAPPING',
        actualStatus: test3.status,
        pass: test3.status === 'BLOCKED_COA_MAPPING' && !test3.valid,
        message: test3.issues.some((i) => i.code === 'COA_MAPPING_MISSING')
          ? 'Berhasil diblokir: COA_MAPPING_MISSING terdeteksi ketat (tanpa silent fallback demo).'
          : 'Gagal mendeteksi akun kosong!',
      });

      // Test 4: Skenario Flag Dummy Seed Ditolak
      const test4 = validateB2bEpodToInvoiceGl({
        doNumber: 'DO-TEST-004',
        invoiceNo: 'INV-TEST-004',
        isDummySeed: true,
        periodStatus: 'OPEN',
        journals: [
          {
            id: 'j-t4',
            date: '2026-12-21',
            reference: 'INV-TEST-004',
            description: 'Uji Dummy Seed',
            lines: [
              { accountCode: '1101', accountName: 'Kas', debit: 100000, credit: 0 },
              { accountCode: '4101', accountName: 'Pendapatan', debit: 0, credit: 100000 },
            ],
          },
        ],
      });
      results.push({
        title: 'Probe 4: Proteksi Zero Dummy Seed (COA_DUMMY_FORBIDDEN)',
        expectedStatus: 'BLOCKED_COA_MAPPING',
        actualStatus: test4.status,
        pass: test4.status === 'BLOCKED_COA_MAPPING' && !test4.valid,
        message: test4.issues.some((i) => i.code === 'COA_DUMMY_FORBIDDEN')
          ? 'Berhasil diblokir: COA_DUMMY_FORBIDDEN aktif, data demo ditolak dari buku besar riil.'
          : 'Gagal mendeteksi flag isDummySeed!',
      });

      setProbeResults(results);
      const allPassed = results.every((r) => r.pass);
      onNotify?.(
        `Simulator Pre-Posting GL: ${results.filter((r) => r.pass).length}/${results.length} skenario PASS (Mode Akuntansi Murni).`,
        allPassed ? 'success' : 'warning'
      );
    } finally {
      setIsProbing(false);
    }
  };

  const actionableItems = useMemo(
    () => queueItems.filter((q) => q.status === 'BLOCKED_COA_MAPPING' || q.status === 'PENDING_GL_REVIEW'),
    [queueItems]
  );

  return (
    <div
      className={`rounded-2xl border p-5 space-y-4 transition-all duration-200 ${
        isLight
          ? 'bg-white border-cyan-500/70 shadow-[0_0_16px_rgba(6,182,212,0.18)] hover:border-cyan-500 text-slate-900'
          : 'bg-[#161b22] border-cyan-500/35 shadow-[0_0_16px_rgba(6,182,212,0.08)] hover:border-cyan-400/60 text-white'
      }`}
    >
      {/* HEADER UTAMA VALIDATOR */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-gray-800/40">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 via-sky-500/15 to-indigo-500/20 border border-cyan-500/40 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold tracking-tight">
                Validator Pre-Posting GL B2B &amp; Alur Re-Run
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                B2B_EPOD_TO_INVOICE_GL
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                ZERO FALLBACK DUMMY
              </span>
              {domainPresentation && (
                <span
                  title={domainPresentation.technicalMechanism}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider border ${
                    isLight ? domainPresentation.badgeClassName : domainPresentation.darkBadgeClassName
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${domainPresentation.dotClassName}`} />
                  <span>{domainPresentation.badgeLabel}</span>
                </span>
              )}
            </div>
            <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-slate-600' : 'text-gray-400'}`}>
              Memastikan seluruh transaksi e-POD / faktur B2B divalidasi ketat sebelum diposting ke Buku Besar. Jika pemetaan COA tidak valid atau hilang, transaksi ditahan dengan status <code className="font-mono text-rose-400 font-bold">BLOCKED_COA_MAPPING</code> tanpa pernah menyuntikkan fallback ke akun atau saldo dummy demo.
            </p>
          </div>
        </div>

        {/* METRIK STATUS VALIDATOR */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-mono font-bold ${
              statusCounts.blocked > 0
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-400 animate-pulse'
                : isLight
                ? 'bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-[#0d1117] border-gray-800 text-gray-300'
            }`}
          >
            BLOCKED: <span className="font-black">{statusCounts.blocked}</span>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-mono font-bold ${
              statusCounts.pending > 0
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                : isLight
                ? 'bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-[#0d1117] border-gray-800 text-gray-300'
            }`}
          >
            PENDING: <span className="font-black">{statusCounts.pending}</span>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-mono font-bold ${
              isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
            }`}
          >
            POSTED: <span className="font-black">{statusCounts.posted}</span>
          </div>
          <button
            type="button"
            onClick={refreshQueue}
            className={`p-2 rounded-xl border text-xs cursor-pointer transition ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-300'
            }`}
            title="Refresh antrean validasi GL"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 PILAR INTEGRITAS AKUNTANSI MURNI */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {[
          {
            code: 'COA_DUMMY_FORBIDDEN',
            label: 'Anti Data Dummy',
            desc: 'Dilarang keras menyuntikkan akun/saldo demo ke ledger riil',
          },
          {
            code: 'COA_HEADER_NOT_POSTABLE',
            label: 'Strict Leaf Accounts',
            desc: 'Hanya akun operasional leaf yang diizinkan debit/kredit',
          },
          {
            code: 'COA_MAPPING_MISSING',
            label: 'Zero Silent Fallback',
            desc: 'Blokir eksplisit jika mapping COA hilang (bukan fallback demo)',
          },
          {
            code: 'PERIOD_CLOSED_GUARD',
            label: 'Periode Akuntansi Sah',
            desc: 'Menolak posting pada periode akuntansi berstatus CLOSED',
          },
        ].map((rule) => (
          <div
            key={rule.code}
            className={`p-2.5 rounded-xl border text-xs space-y-1 ${
              isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#0d1117]/80 border-gray-800/80'
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono font-bold text-[10px] text-cyan-400">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
              <span>{rule.code}</span>
            </div>
            <div className={`font-semibold text-[11px] ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
              {rule.label}
            </div>
            <p className={`text-[10px] leading-tight ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
              {rule.desc}
            </p>
          </div>
        ))}
      </div>

      {/* DAFTAR DOKUMEN TERTANAH / ANTREAN RE-RUN */}
      {actionableItems.length === 0 ? (
        <div
          className={`p-6 text-center rounded-2xl border space-y-3 ${
            isLight
              ? 'bg-emerald-50/60 border-emerald-300 text-slate-800'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
              Antrean Re-Run GL Bersih (0 Masalah COA)
            </h4>
            <p className={`text-xs mt-1 max-w-xl mx-auto ${isLight ? 'text-slate-600' : 'text-emerald-300/80'}`}>
              Tidak ada jurnal e-POD atau faktur B2B yang tertahan validasi. Seluruh transaksi tervalidasi penuh dan diposting ke Buku Besar secara murni tanpa data dummy.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleRunSimulatorProbe}
              disabled={isProbing}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center gap-2 mx-auto cursor-pointer transition shadow-xs disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${isProbing ? 'animate-spin' : ''}`} />
              <span>{isProbing ? 'Menjalankan Uji...' : 'Jalankan Uji Mandiri Simulator Pre-Posting GL'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Terdapat {actionableItems.length} transaksi e-POD tertahan validasi COA</span>
            </span>
            <span className="text-[11px] text-gray-400">
              Pilih akun Debet &amp; Kredit yang sah, lalu klik Re-Run GL untuk memposting.
            </span>
          </div>

          <div className="space-y-3">
            {actionableItems.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-xl border space-y-3 text-xs ${
                  item.status === 'BLOCKED_COA_MAPPING'
                    ? isLight
                      ? 'bg-rose-50/70 border-rose-300 text-slate-900'
                      : 'bg-rose-500/10 border-rose-500/35 text-white'
                    : isLight
                    ? 'bg-amber-50/70 border-amber-300 text-slate-900'
                    : 'bg-amber-500/10 border-amber-500/35 text-white'
                }`}
              >
                {/* BARIS INFO DOKUMEN */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-mono font-bold text-sm">
                      <span>{item.doNumber}</span>
                      <span className="text-gray-400">•</span>
                      <span>{item.invoiceNo}</span>
                      {item.outletName && (
                        <span className="text-xs font-sans font-medium text-cyan-400">
                          ({item.outletName})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-gray-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>
                        Nilai Faktur:{' '}
                        <strong className="text-emerald-400 font-mono">
                          Rp {Math.round(item.amount || 0).toLocaleString('id-ID')}
                        </strong>
                      </span>
                      <span>| Idempotency: <code className="font-mono text-[10px]">{item.idempotencyKey || '-'}</code></span>
                      {item.traceId && (
                        <span>| Trace: <code className="font-mono text-[10px] text-cyan-400">{item.traceId}</code></span>
                      )}
                      {typeof item.attempts === 'number' && item.attempts > 0 && (
                        <span>| Retry: <code className="font-mono text-[10px]">{item.attempts}/3</code></span>
                      )}
                      {dlqCount > 0 && (
                        <span className="font-mono text-[10px] text-rose-400">| DLQ Aktif: {dlqCount}</span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold border ${
                      item.status === 'BLOCKED_COA_MAPPING'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                {/* DAFTAR ISU PENYEBAB PEMBLOKIRAN */}
                {Array.isArray(item.issues) && item.issues.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 space-y-1">
                    <div className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Alasan Penolakan Pra-Posting (Zero Fallback Guard):</span>
                    </div>
                    {item.issues.map((iss, idx) => (
                      <div key={idx} className="font-mono text-[11px] pl-5">
                        • [{iss.code}] {iss.message}
                      </div>
                    ))}
                  </div>
                )}

                {/* FORM REMAPPING AKUN UNTUK RE-RUN */}
                {Array.isArray(item.draftJournals) && item.draftJournals.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-bold text-gray-300">
                      Pemetaan Ulang Akun COA (Wajib Akun Leaf Operasional):
                    </div>
                    {item.draftJournals.map((draft) => {
                      const currentMap = coaOverridesByDraft[draft.id] || {
                        debitAccountCode: draft.debitAccountCode,
                        creditAccountCode: draft.creditAccountCode,
                      };
                      return (
                        <div
                          key={draft.id}
                          className={`p-3 rounded-lg border grid grid-cols-1 md:grid-cols-4 gap-2.5 items-center ${
                            isLight ? 'bg-white border-slate-200' : 'bg-[#0d1117] border-gray-800'
                          }`}
                        >
                          <div className="md:col-span-2">
                            <div className="font-mono font-bold text-cyan-400">
                              {draft.journalNo} (Rp {Math.round(draft.amount || 0).toLocaleString('id-ID')})
                            </div>
                            <div className="text-[11px] text-gray-400 truncate">{draft.description}</div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono text-gray-400 mb-0.5">
                              Akun Debet (Dr)
                            </label>
                            <select
                              value={currentMap.debitAccountCode}
                              onChange={(e) =>
                                setCoaOverridesByDraft((prev) => ({
                                  ...prev,
                                  [draft.id]: {
                                    ...currentMap,
                                    debitAccountCode: e.target.value,
                                  },
                                }))
                              }
                              className={`w-full px-2 py-1.5 rounded-lg border font-mono text-[11px] ${
                                isLight
                                  ? 'bg-slate-50 border-slate-300 text-slate-800'
                                  : 'bg-[#161b22] border-gray-700 text-white'
                              }`}
                            >
                              <option value="">-- Pilih Akun Debet --</option>
                              {STANDARD_B2B_COA_ACCOUNTS.map((a) => (
                                <option key={a.code} value={a.code}>
                                  Dr {a.code} — {a.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono text-gray-400 mb-0.5">
                              Akun Kredit (Cr)
                            </label>
                            <select
                              value={currentMap.creditAccountCode}
                              onChange={(e) =>
                                setCoaOverridesByDraft((prev) => ({
                                  ...prev,
                                  [draft.id]: {
                                    ...currentMap,
                                    creditAccountCode: e.target.value,
                                  },
                                }))
                              }
                              className={`w-full px-2 py-1.5 rounded-lg border font-mono text-[11px] ${
                                isLight
                                  ? 'bg-slate-50 border-slate-300 text-slate-800'
                                  : 'bg-[#161b22] border-gray-700 text-white'
                              }`}
                            >
                              <option value="">-- Pilih Akun Kredit --</option>
                              {STANDARD_B2B_COA_ACCOUNTS.map((a) => (
                                <option key={a.code} value={a.code}>
                                  Cr {a.code} — {a.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TOMBOL EKSEKUSI RE-RUN */}
                <div className="flex items-center justify-between pt-2 border-t border-gray-800/40">
                  <div className="text-[10px] text-gray-400 font-mono">
                    Diperbarui: {new Date(item.updatedAt || Date.now()).toLocaleString('id-ID')}
                  </div>
                  <button
                    type="button"
                    disabled={isProcessingId === item.id}
                    onClick={() => handleExecuteRerun(item)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 cursor-pointer transition shadow-xs disabled:opacity-50"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${isProcessingId === item.id ? 'animate-spin' : ''}`} />
                    <span>{isProcessingId === item.id ? 'Memproses...' : 'Jalankan Re-Run GL & Posting'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HASIL SIMULATOR PROBE JIKA DIJALANKAN */}
      {probeResults && (
        <div
          className={`p-4 rounded-xl border space-y-2.5 text-xs animate-fadeIn ${
            isLight ? 'bg-slate-50 border-cyan-300' : 'bg-[#0d1117] border-cyan-500/35'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="font-bold text-cyan-400 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-500" />
              <span>Hasil Uji Simulator Validasi Pre-Posting GL (4 Skenario In-Memory):</span>
            </div>
            <button
              type="button"
              onClick={() => setProbeResults(null)}
              className="text-[11px] text-gray-400 hover:underline"
            >
              Tutup
            </button>
          </div>
          <div className="space-y-1.5">
            {probeResults.map((pr, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-lg border flex items-start justify-between gap-3 ${
                  pr.pass
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                <div>
                  <div className="font-bold flex items-center gap-1.5">
                    {pr.pass ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span>{pr.title}</span>
                  </div>
                  <p className="text-[11px] mt-0.5 opacity-90">{pr.message}</p>
                </div>
                <div className="text-right font-mono text-[10px] shrink-0">
                  <div className="opacity-75">Status: {pr.actualStatus}</div>
                  <div className="font-bold">{pr.pass ? 'PASS' : 'FAIL'}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
