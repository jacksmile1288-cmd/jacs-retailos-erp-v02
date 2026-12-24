import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FlaskConical,
  Lock,
  PackageCheck,
  Play,
  Receipt,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Store,
  Truck,
  Warehouse,
} from 'lucide-react';

export const SANDBOX_WORKFLOW_STORAGE_KEY = 'jacs_sandbox_workflow_viewer_v1';

type SandboxChannel = 'POS' | 'B2B_NO_POS';
type ViewerSection = 'workflow' | 'schema';

interface SandboxViewerState {
  completedStep: number; // 0 = empty/idle, 1..5 = completed stage
  channel: SandboxChannel;
  apSettled: boolean;
  lastUpdatedAt: string | null;
}

const DEFAULT_SANDBOX_STATE: SandboxViewerState = {
  completedStep: 0,
  channel: 'POS',
  apSettled: false,
  lastUpdatedAt: null,
};

interface SandboxJournalLine {
  ref: string;
  stage: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
}

interface EntitySchemaRow {
  entity: string;
  keyField: string;
  producer: string;
  consumers: string;
  invariant: string;
}

interface GuardContractItem {
  id: string;
  name: string;
  scope: string;
  rule: string;
  statusLabel: string;
}

const ENTITY_SCHEMA_ROWS: EntitySchemaRow[] = [
  {
    entity: 'PurchaseOrder (PO)',
    keyField: 'po_number',
    producer: 'Purchasing',
    consumers: 'Warehouse (GRN), AP Queue',
    invariant: 'Non-ledger; hanya komitmen pembelian, belum menambah stok maupun jurnal GL.',
  },
  {
    entity: 'GoodsReceipt (GRN)',
    keyField: 'grn_number / po_id',
    producer: 'Warehouse',
    consumers: 'Stok (Mutasi IN), Finance (AP & GL)',
    invariant: 'Qty terima <= Qty sisa PO; menerbitkan mutasi stok masuk & pengakuan Persediaan/AP.',
  },
  {
    entity: 'StockMutation',
    keyField: 'id / sku / ref_id',
    producer: 'Warehouse / POS / B2B DO',
    consumers: 'Kartu Stok, Valuation, Low-Stock Alert',
    invariant: 'Setiap perubahan stok wajib memiliki referensi dokumen sumber dan nilai HPP satuan.',
  },
  {
    entity: 'Sale / B2B DO & ePOD',
    keyField: 'invoice_no / do_number',
    producer: 'POS Cashier / B2B Distribution',
    consumers: 'Stok (OUT), Piutang (AR), GL',
    invariant: 'B2B_NO_POS mengunci loket kasir (0 loket) dan hanya memakai SO -> DO -> ePOD -> Invoice.',
  },
  {
    entity: 'InvoiceDue (AP / AR)',
    keyField: 'invoice_number',
    producer: 'GRN / B2B Invoice',
    consumers: 'Finance Aging, Rekonsiliasi Kas/Bank',
    invariant: 'Wajib link ke dokumen asal; pelunasan mengurangi saldo Hutang/Piutang secara atomik.',
  },
  {
    entity: 'JournalEntry (GL)',
    keyField: 'id / reference',
    producer: 'Finance Ledger Service',
    consumers: 'Neraca, Laba Rugi, Arus Kas',
    invariant: 'Validasi debit === kredit via glValidator.ts dan dilindungi LEDGER_SERVICE_SEAL.',
  },
];

const GUARD_CONTRACTS: GuardContractItem[] = [
  {
    id: 'gl-validator',
    name: 'glValidator.ts',
    scope: 'Finance / GL',
    rule: 'Menolak posting jurnal apabila total Debit !== total Kredit atau terdapat baris bernilai tidak valid.',
    statusLabel: 'PROTECTED',
  },
  {
    id: 'ledger-seal',
    name: 'LEDGER_SERVICE_SEAL',
    scope: 'AppContext / Ledger',
    rule: 'Segel integritas layanan buku besar agar mutasi jurnal hanya lewat jalur resmi yang tervalidasi.',
    statusLabel: 'PROTECTED',
  },
  {
    id: 'skip-autosync',
    name: 'skipAutoSyncOnReset',
    scope: 'Reset / Cloud Sync',
    rule: 'Menahan auto-sync & mencegah re-seed diam-diam selama jendela eksekusi Clean Slate / Reset.',
    statusLabel: 'PROTECTED',
  },
  {
    id: 'rbac-permissions',
    name: 'rbacPermissions.ts',
    scope: 'Navbar / Modul / HR',
    rule: 'Otorisasi peran 4 tingkat, kunci tombol lintas-divisi navbar, akses chat, dan privacy masking HR.',
    statusLabel: 'PROTECTED',
  },
  {
    id: 'preset-namespace',
    name: 'jacs_preset_ns_v1_<PRESET>',
    scope: 'Isolasi Storage',
    rule: 'Memisahkan seluruh state persistence per preset bisnis agar data antar-mode tidak pernah tercampur.',
    statusLabel: 'PROTECTED',
  },
  {
    id: 'zero-seed-policy',
    name: 'Zero-Seed Empty-State',
    scope: 'Global UI & State',
    rule: 'Saat data riil kosong/reset, KPI, tabel, chat, stok kritis, supplier, katalog & loket tetap 0/Kosong.',
    statusLabel: 'ACTIVE',
  },
];

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function loadSandboxState(): SandboxViewerState {
  try {
    if (typeof window === 'undefined') return DEFAULT_SANDBOX_STATE;
    const raw = window.sessionStorage.getItem(SANDBOX_WORKFLOW_STORAGE_KEY);
    if (!raw) return DEFAULT_SANDBOX_STATE;
    const parsed = JSON.parse(raw) as Partial<SandboxViewerState>;
    const step = Number(parsed?.completedStep);
    return {
      completedStep: Number.isFinite(step) ? Math.max(0, Math.min(5, Math.floor(step))) : 0,
      channel: parsed?.channel === 'B2B_NO_POS' ? 'B2B_NO_POS' : 'POS',
      apSettled: Boolean(parsed?.apSettled),
      lastUpdatedAt: typeof parsed?.lastUpdatedAt === 'string' ? parsed.lastUpdatedAt : null,
    };
  } catch {
    return DEFAULT_SANDBOX_STATE;
  }
}

export function clearSandboxWorkflowViewerStorage(): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage.removeItem(SANDBOX_WORKFLOW_STORAGE_KEY);
    window.localStorage.removeItem(SANDBOX_WORKFLOW_STORAGE_KEY);
  } catch {}
}

export interface SandboxWorkflowSchemaViewerProps {
  isLight?: boolean;
  isEn?: boolean;
  onNotify?: (msg: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const SandboxWorkflowSchemaViewer: React.FC<SandboxWorkflowSchemaViewerProps> = ({
  isLight = false,
  isEn = false,
  onNotify,
}) => {
  const [section, setSection] = useState<ViewerSection>('workflow');
  const [sandboxState, setSandboxState] = useState<SandboxViewerState>(() => loadSandboxState());

  // Persist ONLY in isolated sessionStorage sandbox key (zero mutation to real ERP keys)
  useEffect(() => {
    try {
      if (sandboxState.completedStep === 0 && !sandboxState.apSettled && !sandboxState.lastUpdatedAt) {
        window.sessionStorage.removeItem(SANDBOX_WORKFLOW_STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(SANDBOX_WORKFLOW_STORAGE_KEY, JSON.stringify(sandboxState));
      }
    } catch {}
  }, [sandboxState]);

  // Auto-clean immediately whenever Reset Total Riil Kosong fires
  useEffect(() => {
    const handleCleanSlate = () => {
      clearSandboxWorkflowViewerStorage();
      setSandboxState(DEFAULT_SANDBOX_STATE);
    };
    window.addEventListener('jacs_clean_slate_executed', handleCleanSlate);
    return () => {
      window.removeEventListener('jacs_clean_slate_executed', handleCleanSlate);
    };
  }, []);

  const PO_QTY = 10;
  const UNIT_COST = 50000;
  const PO_TOTAL = PO_QTY * UNIT_COST; // 500.000
  const SELL_QTY = 4;
  const UNIT_PRICE = 75000;
  const SALE_TOTAL = SELL_QTY * UNIT_PRICE; // 300.000
  const COGS_TOTAL = SELL_QTY * UNIT_COST; // 200.000

  const stockOnHand = sandboxState.completedStep >= 4 ? PO_QTY - SELL_QTY : sandboxState.completedStep >= 2 ? PO_QTY : 0;
  const apOutstanding =
    sandboxState.completedStep >= 2 && !sandboxState.apSettled ? PO_TOTAL : 0;
  const arOutstanding =
    sandboxState.completedStep >= 4 && sandboxState.channel === 'B2B_NO_POS' ? SALE_TOTAL : 0;

  const journalPreviewLines = useMemo<SandboxJournalLine[]>(() => {
    if (sandboxState.completedStep < 5) return [];
    const lines: SandboxJournalLine[] = [
      {
        ref: 'SBX-GRN-0001',
        stage: 'GRN / AP',
        accountCode: '1-10401',
        accountName: 'Persediaan Barang Dagang',
        debit: PO_TOTAL,
        credit: 0,
      },
      {
        ref: 'SBX-GRN-0001',
        stage: 'GRN / AP',
        accountCode: '2-10101',
        accountName: 'Hutang Usaha (AP)',
        debit: 0,
        credit: PO_TOTAL,
      },
      {
        ref: sandboxState.channel === 'B2B_NO_POS' ? 'SBX-INV-0001' : 'SBX-POS-0001',
        stage: sandboxState.channel === 'B2B_NO_POS' ? 'B2B Invoice' : 'POS Retail',
        accountCode: sandboxState.channel === 'B2B_NO_POS' ? '1-10301' : '1-10001',
        accountName:
          sandboxState.channel === 'B2B_NO_POS' ? 'Piutang Usaha (AR)' : 'Kas Kasir POS',
        debit: SALE_TOTAL,
        credit: 0,
      },
      {
        ref: sandboxState.channel === 'B2B_NO_POS' ? 'SBX-INV-0001' : 'SBX-POS-0001',
        stage: sandboxState.channel === 'B2B_NO_POS' ? 'B2B Invoice' : 'POS Retail',
        accountCode: '4-10101',
        accountName:
          sandboxState.channel === 'B2B_NO_POS' ? 'Pendapatan Distribusi B2B' : 'Pendapatan Penjualan POS',
        debit: 0,
        credit: SALE_TOTAL,
      },
      {
        ref: sandboxState.channel === 'B2B_NO_POS' ? 'SBX-DO-0001' : 'SBX-POS-0001',
        stage: 'HPP / Stok',
        accountCode: '5-10101',
        accountName: 'Harga Pokok Penjualan (HPP)',
        debit: COGS_TOTAL,
        credit: 0,
      },
      {
        ref: sandboxState.channel === 'B2B_NO_POS' ? 'SBX-DO-0001' : 'SBX-POS-0001',
        stage: 'HPP / Stok',
        accountCode: '1-10401',
        accountName: 'Persediaan Barang Dagang',
        debit: 0,
        credit: COGS_TOTAL,
      },
    ];

    if (sandboxState.apSettled) {
      lines.push(
        {
          ref: 'SBX-PAY-0001',
          stage: 'Pelunasan AP',
          accountCode: '2-10101',
          accountName: 'Hutang Usaha (AP)',
          debit: PO_TOTAL,
          credit: 0,
        },
        {
          ref: 'SBX-PAY-0001',
          stage: 'Pelunasan AP',
          accountCode: '1-10002',
          accountName: 'Bank Operasional',
          debit: 0,
          credit: PO_TOTAL,
        }
      );
    }

    return lines;
  }, [sandboxState.completedStep, sandboxState.channel, sandboxState.apSettled, PO_TOTAL, SALE_TOTAL, COGS_TOTAL]);

  const totalDebit = journalPreviewLines.reduce((sum, l) => sum + l.debit, 0);
  const totalCredit = journalPreviewLines.reduce((sum, l) => sum + l.credit, 0);
  const isBalanced = journalPreviewLines.length > 0 && totalDebit === totalCredit;

  const stages = [
    {
      step: 1,
      code: 'PO',
      title: isEn ? 'Purchase Order' : 'Purchase Order (PO)',
      docRef: 'SBX-PO-0001',
      icon: FileSpreadsheet,
      summary: isEn
        ? `Draft PO ${PO_QTY} pcs @ ${formatRupiah(UNIT_COST)}`
        : `Draft PO ${PO_QTY} unit @ ${formatRupiah(UNIT_COST)}`,
      effect: isEn ? 'Commitment only · Non-ledger' : 'Komitmen beli · Non-jurnal GL',
      metric: sandboxState.completedStep >= 1 ? formatRupiah(PO_TOTAL) : 'Rp 0',
    },
    {
      step: 2,
      code: 'GRN',
      title: isEn ? 'Goods Receipt' : 'Penerimaan (GRN)',
      docRef: 'SBX-GRN-0001',
      icon: PackageCheck,
      summary: isEn
        ? `Receive ${PO_QTY} pcs · Queue AP ${formatRupiah(PO_TOTAL)}`
        : `Terima ${PO_QTY} unit · Antre AP ${formatRupiah(PO_TOTAL)}`,
      effect: isEn ? 'Stock IN + AP Pending' : 'Stok MASUK + Kewajiban AP',
      metric: sandboxState.completedStep >= 2 ? `+${PO_QTY} unit` : '0 unit',
    },
    {
      step: 3,
      code: 'STOK',
      title: isEn ? 'Stock Card' : 'Kartu Stok',
      docRef: 'SBX-MUT-0001',
      icon: Warehouse,
      summary: isEn
        ? `Moving avg cost ${formatRupiah(UNIT_COST)} / unit`
        : `HPP rata-rata ${formatRupiah(UNIT_COST)} / unit`,
      effect: isEn ? 'Live mutation ledger' : 'Referensi mutasi gudang',
      metric: `${stockOnHand} unit`,
    },
    {
      step: 4,
      code: sandboxState.channel === 'B2B_NO_POS' ? 'B2B' : 'POS',
      title:
        sandboxState.channel === 'B2B_NO_POS'
          ? isEn
            ? 'B2B Dispatch & Invoice'
            : 'B2B DO & Invoice'
          : isEn
          ? 'POS Cashier Sale'
          : 'Penjualan POS',
      docRef: sandboxState.channel === 'B2B_NO_POS' ? 'SBX-DO-0001' : 'SBX-POS-0001',
      icon: sandboxState.channel === 'B2B_NO_POS' ? Truck : ShoppingCart,
      summary:
        sandboxState.channel === 'B2B_NO_POS'
          ? isEn
            ? `SO -> DO -> ePOD (${SELL_QTY} pcs, Tempo AR)`
            : `SO -> DO -> ePOD (${SELL_QTY} unit, Tempo AR)`
          : isEn
          ? `Checkout ${SELL_QTY} pcs (Cash/QRIS)`
          : `Checkout ${SELL_QTY} unit (Tunai/QRIS)`,
      effect:
        sandboxState.channel === 'B2B_NO_POS'
          ? isEn
            ? 'Stock OUT · 0 POS counters'
            : 'Stok KELUAR · 0 loket POS'
          : isEn
          ? 'Stock OUT · Cash/QRIS IN'
          : 'Stok KELUAR · Kas/QRIS MASUK',
      metric: sandboxState.completedStep >= 4 ? formatRupiah(SALE_TOTAL) : 'Rp 0',
    },
    {
      step: 5,
      code: 'GL/AP',
      title: isEn ? 'GL & AP Posting' : 'Jurnal GL & AP',
      docRef: 'SBX-JV-0001',
      icon: Receipt,
      summary: isEn
        ? 'Double-entry preview (glValidator contract)'
        : 'Pratinjau jurnal seimbang (kontrak glValidator)',
      effect: sandboxState.completedStep >= 5 ? (isBalanced ? 'Debit === Kredit' : 'Check') : 'Menunggu tahap 4',
      metric: sandboxState.completedStep >= 5 ? formatRupiah(totalDebit) : 'Rp 0',
    },
  ];

  const handleRunNextStep = () => {
    setSandboxState((prev) => {
      const nextStep = Math.min(5, prev.completedStep + 1);
      return {
        ...prev,
        completedStep: nextStep,
        lastUpdatedAt: new Date().toISOString(),
      };
    });
  };

  const handleRunAll = () => {
    setSandboxState((prev) => ({
      ...prev,
      completedStep: 5,
      lastUpdatedAt: new Date().toISOString(),
    }));
    onNotify?.(
      isEn
        ? 'DEMO/SANDBOX workflow simulation completed (0 real ledger mutations).'
        : 'Simulasi DEMO/SANDBOX selesai (0 mutasi buku besar riil).',
      'info'
    );
  };

  const handleResetSandbox = () => {
    clearSandboxWorkflowViewerStorage();
    setSandboxState(DEFAULT_SANDBOX_STATE);
    onNotify?.(
      isEn
        ? 'Sandbox Workflow Viewer cleared to 0.'
        : 'Sandbox Workflow Viewer dibersihkan kembali ke 0.',
      'success'
    );
  };

  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900/75 border-slate-800 text-slate-100';
  const subText = isLight ? 'text-slate-600' : 'text-slate-400';

  return (
    <div id="sandbox-workflow-schema-viewer" className="space-y-5 animate-fadeIn">
      {/* Header Banner Isolasi DEMO / SANDBOX */}
      <div
        className={`p-4 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          isLight
            ? 'bg-amber-50/90 border-amber-300 text-amber-950'
            : 'bg-amber-950/35 border-amber-500/40 text-amber-100'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-500">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold tracking-wide">
                {isEn
                  ? 'Sandbox Workflow & Schema Viewer'
                  : 'Sandbox Workflow & Schema Viewer'}
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500 text-slate-950">
                DEMO / SANDBOX
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/35">
                NON-LEDGER
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
                AUTO-CLEAN ON RESET
              </span>
            </div>
            <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-amber-900/85' : 'text-amber-200/85'}`}>
              {isEn
                ? 'Isolated preview for PO -> GRN -> Stock -> POS/B2B -> GL/AP and cross-module guard contracts. Zero writes to production ledger, local real storage, or cloud sync.'
                : 'Pratinjau terisolasi untuk alur PO -> GRN -> Stok -> POS/B2B -> GL/AP dan skema guard antar-modul. Tidak menulis ke buku besar riil, tabel operasional, maupun cloud sync; otomatis bersih saat Reset Total Riil Kosong.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            id="btn-sandbox-tab-workflow"
            onClick={() => setSection('workflow')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
              section === 'workflow'
                ? 'bg-amber-500 border-amber-500 text-slate-950 shadow-sm'
                : isLight
                ? 'bg-white border-amber-300 text-amber-900 hover:bg-amber-100/70'
                : 'bg-slate-900 border-amber-500/35 text-amber-200 hover:bg-slate-800'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isEn ? 'Workflow Simulator' : 'Alur Transaksi'}</span>
          </button>
          <button
            type="button"
            id="btn-sandbox-tab-schema"
            onClick={() => setSection('schema')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
              section === 'schema'
                ? 'bg-amber-500 border-amber-500 text-slate-950 shadow-sm'
                : isLight
                ? 'bg-white border-amber-300 text-amber-900 hover:bg-amber-100/70'
                : 'bg-slate-900 border-amber-500/35 text-amber-200 hover:bg-slate-800'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{isEn ? 'Schema & Guards' : 'Skema & Guard'}</span>
          </button>
        </div>
      </div>

      {section === 'workflow' ? (
        <div className="space-y-4">
          {/* Controls */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] font-mono uppercase tracking-wider ${subText}`}>
                {isEn ? 'Channel Mode:' : 'Mode Kanal:'}
              </span>
              <button
                type="button"
                id="btn-sandbox-channel-pos"
                onClick={() =>
                  setSandboxState((prev) => ({
                    ...prev,
                    channel: 'POS',
                    lastUpdatedAt: prev.completedStep > 0 ? new Date().toISOString() : null,
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                  sandboxState.channel === 'POS'
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-300'
                    : isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>POS Retail</span>
              </button>
              <button
                type="button"
                id="btn-sandbox-channel-b2b"
                onClick={() =>
                  setSandboxState((prev) => ({
                    ...prev,
                    channel: 'B2B_NO_POS',
                    lastUpdatedAt: prev.completedStep > 0 ? new Date().toISOString() : null,
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                  sandboxState.channel === 'B2B_NO_POS'
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-300'
                    : isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>B2B_NO_POS</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="btn-sandbox-next-step"
                onClick={handleRunNextStep}
                disabled={sandboxState.completedStep >= 5}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  sandboxState.completedStep >= 5
                    ? 'opacity-50 cursor-not-allowed bg-slate-500/20 text-slate-400'
                    : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>
                  {sandboxState.completedStep >= 5
                    ? isEn
                      ? 'All Stages Done'
                      : 'Semua Tahap Selesai'
                    : isEn
                    ? `Run Step ${sandboxState.completedStep + 1}/5`
                    : `Jalankan Tahap ${sandboxState.completedStep + 1}/5`}
                </span>
              </button>
              <button
                type="button"
                id="btn-sandbox-run-all"
                onClick={handleRunAll}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 transition cursor-pointer flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isEn ? 'Run All' : 'Simulasikan Semua'}</span>
              </button>
              <button
                type="button"
                id="btn-sandbox-reset"
                onClick={handleResetSandbox}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                  isLight
                    ? 'bg-white hover:bg-rose-50 border-slate-300 hover:border-rose-300 text-slate-700 hover:text-rose-700'
                    : 'bg-slate-950 hover:bg-rose-950/40 border-slate-700 hover:border-rose-500/50 text-slate-300 hover:text-rose-300'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEn ? 'Clear Sandbox' : 'Bersihkan'}</span>
              </button>
            </div>
          </div>

          {/* 5-Stage Pipeline Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {stages.map((st) => {
              const Icon = st.icon;
              const isDone = sandboxState.completedStep >= st.step;
              const isNext = sandboxState.completedStep + 1 === st.step;
              return (
                <div
                  key={st.step}
                  className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                    isDone
                      ? isLight
                        ? 'bg-emerald-50/70 border-emerald-300 text-slate-900'
                        : 'bg-emerald-950/25 border-emerald-500/45 text-slate-100'
                      : isNext
                      ? isLight
                        ? 'bg-cyan-50/60 border-cyan-300 text-slate-900'
                        : 'bg-cyan-950/20 border-cyan-500/40 text-slate-100'
                      : cardSurface
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                          isDone
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                            : isNext
                            ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-600 dark:text-cyan-300'
                            : isLight
                            ? 'bg-slate-100 border-slate-200 text-slate-500'
                            : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="text-[10px] font-mono font-bold uppercase tracking-wider opacity-75">
                          {st.step}. {st.code}
                        </div>
                        <div className="text-xs font-bold leading-tight">{st.title}</div>
                      </div>
                    </div>
                    {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-mono font-semibold text-cyan-600 dark:text-cyan-400">
                      {st.docRef}
                    </div>
                    <p className={`text-[11px] leading-snug ${subText}`}>{st.summary}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-1">
                    <span className={`text-[10px] ${subText}`}>{st.effect}</span>
                    <span className="text-xs font-mono font-bold tabular-nums">{st.metric}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Isolated KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={`p-3.5 rounded-xl border ${cardSurface}`}>
              <div className={`text-[10px] font-mono uppercase tracking-wider ${subText}`}>
                {isEn ? 'Sandbox Stock' : 'Stok Simulasi'}
              </div>
              <div className="text-lg font-mono font-black mt-1 tabular-nums">{stockOnHand} unit</div>
            </div>
            <div className={`p-3.5 rounded-xl border ${cardSurface}`}>
              <div className={`text-[10px] font-mono uppercase tracking-wider ${subText}`}>
                {isEn ? 'Sandbox AP Payable' : 'Hutang AP Simulasi'}
              </div>
              <div className="text-lg font-mono font-black mt-1 tabular-nums">{formatRupiah(apOutstanding)}</div>
            </div>
            <div className={`p-3.5 rounded-xl border ${cardSurface}`}>
              <div className={`text-[10px] font-mono uppercase tracking-wider ${subText}`}>
                {isEn ? 'Sandbox AR Receivable' : 'Piutang AR Simulasi'}
              </div>
              <div className="text-lg font-mono font-black mt-1 tabular-nums">{formatRupiah(arOutstanding)}</div>
            </div>
            <div className={`p-3.5 rounded-xl border ${cardSurface}`}>
              <div className={`text-[10px] font-mono uppercase tracking-wider ${subText}`}>
                {isEn ? 'Ledger Balance Check' : 'Validasi Debit/Kredit'}
              </div>
              <div className="text-sm font-mono font-bold mt-1.5 flex items-center gap-1.5">
                {sandboxState.completedStep >= 5 ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {isBalanced ? 'SEIMBANG (0 selisih)' : 'CEK SELISIH'}
                    </span>
                  </>
                ) : (
                  <span className={subText}>{isEn ? 'Idle (0 entries)' : 'Kosong (0 jurnal)'}</span>
                )}
              </div>
            </div>
          </div>

          {/* Double-Entry Journal Preview Table */}
          <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  {isEn
                    ? 'Non-Ledger Journal Preview (DEMO/SANDBOX)'
                    : 'Pratinjau Jurnal Non-Ledger (DEMO/SANDBOX)'}
                </h4>
                <p className={`text-[11px] ${subText}`}>
                  {isEn
                    ? 'Stored only in isolated sessionStorage key jacs_sandbox_workflow_viewer_v1.'
                    : 'Hanya tersimpan sementara di sessionStorage terisolasi jacs_sandbox_workflow_viewer_v1.'}
                </p>
              </div>
              {sandboxState.completedStep >= 5 && (
                <button
                  type="button"
                  id="btn-sandbox-toggle-ap-settle"
                  onClick={() =>
                    setSandboxState((prev) => ({
                      ...prev,
                      apSettled: !prev.apSettled,
                      lastUpdatedAt: new Date().toISOString(),
                    }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    sandboxState.apSettled
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : isLight
                      ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                      : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {sandboxState.apSettled
                    ? isEn
                      ? 'AP Settled ✓ (Undo)'
                      : 'Pelunasan AP Aktif ✓ (Batal)'
                    : isEn
                    ? 'Simulate AP Settlement'
                    : 'Simulasikan Pelunasan AP'}
                </button>
              )}
            </div>

            {journalPreviewLines.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-xs font-semibold">
                  {isEn ? '0 sandbox journal rows.' : '0 baris jurnal simulasi.'}
                </p>
                <p className={`text-[11px] mt-1 ${subText}`}>
                  {isEn
                    ? 'Run steps 1 through 5 above to inspect the balanced double-entry preview.'
                    : 'Jalankan tahap 1 sampai 5 di atas untuk melihat pratinjau jurnal Debit === Kredit.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className={isLight ? 'bg-slate-50 text-slate-600' : 'bg-slate-950/60 text-slate-400'}>
                    <tr>
                      <th className="text-left px-4 py-2.5 font-mono">Ref</th>
                      <th className="text-left px-4 py-2.5">Tahap</th>
                      <th className="text-left px-4 py-2.5 font-mono">COA</th>
                      <th className="text-left px-4 py-2.5">Akun</th>
                      <th className="text-right px-4 py-2.5 font-mono">Debit</th>
                      <th className="text-right px-4 py-2.5 font-mono">Kredit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {journalPreviewLines.map((line, idx) => (
                      <tr key={`${line.ref}-${line.accountCode}-${idx}`}>
                        <td className="px-4 py-2 font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                          {line.ref}
                        </td>
                        <td className="px-4 py-2 text-[11px]">{line.stage}</td>
                        <td className="px-4 py-2 font-mono text-[11px]">{line.accountCode}</td>
                        <td className="px-4 py-2 font-medium">{line.accountName}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">
                          {line.debit > 0 ? formatRupiah(line.debit) : '-'}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">
                          {line.credit > 0 ? formatRupiah(line.credit) : '-'}
                        </td>
                      </tr>
                    ))}
                    <tr className={isLight ? 'bg-slate-50 font-bold' : 'bg-slate-950/70 font-bold'}>
                      <td colSpan={4} className="px-4 py-2.5 text-right uppercase text-[11px] tracking-wider">
                        Total (DEMO / NON-LEDGER)
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatRupiah(totalDebit)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatRupiah(totalCredit)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Entity & Cross-Module Schema Table */}
          <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-cyan-500" />
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  {isEn ? 'Cross-Module Data Schema' : 'Skema Relasi Data Antar-Modul'}
                </h4>
                <p className={`text-[11px] ${subText}`}>
                  {isEn
                    ? 'Read-only contract map from Procurement to General Ledger.'
                    : 'Peta kontrak baca-saja dari Pengadaan (PO) hingga Buku Besar (GL).'}
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className={isLight ? 'bg-slate-50 text-slate-600' : 'bg-slate-950/60 text-slate-400'}>
                  <tr>
                    <th className="text-left px-4 py-2.5">Entitas</th>
                    <th className="text-left px-4 py-2.5 font-mono">Primary Key</th>
                    <th className="text-left px-4 py-2.5">Sumber</th>
                    <th className="text-left px-4 py-2.5">Konsumen Hilir</th>
                    <th className="text-left px-4 py-2.5">Invarian / Aturan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {ENTITY_SCHEMA_ROWS.map((row) => (
                    <tr key={row.entity}>
                      <td className="px-4 py-2.5 font-semibold whitespace-nowrap">{row.entity}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-cyan-600 dark:text-cyan-400 whitespace-nowrap">
                        {row.keyField}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{row.producer}</td>
                      <td className="px-4 py-2.5">{row.consumers}</td>
                      <td className={`px-4 py-2.5 ${subText}`}>{row.invariant}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Protected Guard Contracts */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {GUARD_CONTRACTS.map((guard) => (
              <div key={guard.id} className={`p-4 rounded-2xl border space-y-2 ${cardSurface}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="font-mono text-xs font-bold truncate">{guard.name}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9.5px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 shrink-0">
                    <Lock className="w-2.5 h-2.5" />
                    {guard.statusLabel}
                  </span>
                </div>
                <div className="text-[10.5px] font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                  {guard.scope}
                </div>
                <p className={`text-[11.5px] leading-relaxed ${subText}`}>{guard.rule}</p>
              </div>
            ))}
          </div>

          {/* Preset Isolation Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                preset: 'B2B_NO_POS',
                rule: 'hasPos = false · quotaLoket = 0 · POS Cashier terkunci penuh',
                namespace: 'jacs_preset_ns_v1_B2B_NO_POS',
              },
              {
                preset: 'RETAIL_POS',
                rule: 'hasPos = true · POS Cashier aktif · isolasi data ritel murni',
                namespace: 'jacs_preset_ns_v1_RETAIL_POS',
              },
              {
                preset: 'HYBRID_CONTROLLED',
                rule: 'hasPos = true · POS + B2B aktif dengan kontrol RBAC ketat',
                namespace: 'jacs_preset_ns_v1_HYBRID_CONTROLLED',
              },
            ].map((item) => (
              <div key={item.preset} className={`p-3.5 rounded-xl border space-y-1.5 ${cardSurface}`}>
                <div className="text-xs font-mono font-black text-cyan-600 dark:text-cyan-400">
                  {item.preset}
                </div>
                <div className="text-[11px]">{item.rule}</div>
                <div className={`text-[10px] font-mono ${subText}`}>NS: {item.namespace}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SandboxWorkflowSchemaViewer;
