import React, { useState, useMemo } from 'react';
import {
  QrCode,
  CreditCard,
  Search,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Landmark,
  ShieldCheck,
  ShieldAlert,
  Send,
  X,
  Check,
  XCircle,
  ArrowRight,
  Banknote,
  FileText,
  Copy,
  Wallet,
  Printer,
  Download,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  usePureB2b,
  formatIDR,
  InvoiceStatus,
  PaymentChannel,
  PaymentReconStatus,
  B2bArInvoiceRecord,
  ReturnConditionReason,
} from '../../context/PureB2bContext';
import {
  B2bDocumentPrintModal,
  B2bPrintableDocument,
  buildArInvoicePrintDoc,
  buildPaymentOrGiroPrintDoc,
  buildCreditNotePrintDoc,
  downloadB2bDocumentPdf,
  shareB2bDocumentWhatsApp,
} from './B2bDocumentPrintModal';
import { B2bCreditNoteModal } from './B2bCreditNoteModal';
import {
  resolveRbacRole,
  canApproveB2bCreditNote,
} from '../../utils/rbacPermissions';
import { useFinancialPrivacyMask } from '../../utils/privacyMask';

export interface B2bBillingQrisGiroTabProps {
  forcedSubTab?: 'invoices' | 'giro_recon' | 'returns';
  hideSubTabSwitcher?: boolean;
}

export const B2bBillingQrisGiroTab: React.FC<B2bBillingQrisGiroTabProps> = ({
  forcedSubTab,
  hideSubTabSwitcher = false,
}) => {
  const { showToast, currentUser, isSuperAdminAuthenticated } = useApp();
  const { maskIdr } = useFinancialPrivacyMask();
  const maskedIdr = (value: number) => maskIdr(value, formatIDR);
  const canApproveCn = canApproveB2bCreditNote(
    resolveRbacRole(currentUser, isSuperAdminAuthenticated)
  );
  const {
    state,
    getDistributorBankTodayInflow,
    recordPaymentOrGiro,
    markPaymentCleared,
    markPaymentBounced,
    approveSalesReturnCn,
    rejectSalesReturnCn,
  } = usePureB2b();

  // Sub-tabs & filters
  const [internalSubTab, setInternalSubTab] = useState<'invoices' | 'giro_recon' | 'returns'>(
    forcedSubTab ?? 'invoices'
  );
  const activeSubTab = forcedSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: 'invoices' | 'giro_recon' | 'returns') => {
    setInternalSubTab(tab);
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | InvoiceStatus>('ALL');
  const [reconFilter, setReconFilter] = useState<'ALL' | PaymentReconStatus>('ALL');
  const [cnReasonFilter, setCnReasonFilter] = useState<'ALL' | ReturnConditionReason>('ALL');

  // Retur / Credit Note (CN) Modal
  const [cnTargetInv, setCnTargetInv] = useState<B2bArInvoiceRecord | null>(null);

  // Universal Print Preview & PDF Modal
  const [printDoc, setPrintDoc] = useState<B2bPrintableDocument | null>(null);

  // Payment / Giro Modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [isGiroMode, setIsGiroMode] = useState(false);
  const [payForm, setPayForm] = useState<{
    invoiceNo: string;
    channel: PaymentChannel;
    refNumber: string;
    amount: number;
    maturityDate: string;
    distributorAccountId: string;
    sourceBankName: string;
    sourceAccountNumber: string;
    sourceAccountHolder: string;
    collectorName: string;
    notes: string;
  }>({
    invoiceNo: '',
    channel: 'TRANSFER_BANK',
    refNumber: '',
    amount: 0,
    maturityDate: '30 Des 2026',
    distributorAccountId: state.distributorBanks[0]?.id || 'dist-bank-bca',
    sourceBankName: '',
    sourceAccountNumber: '',
    sourceAccountHolder: '',
    collectorName: 'Rizal Pratama',
    notes: '',
  });

  const unpaidInvoices = useMemo(
    () => state.invoices.filter((i) => i.status !== 'LUNAS'),
    [state.invoices]
  );

  const openPaymentModal = (giroMode: boolean, prefillInvoice?: B2bArInvoiceRecord) => {
    const targetInv = prefillInvoice || unpaidInvoices[0] || state.invoices[0];
    const outlet = state.outlets.find((o) => o.id === targetInv?.outletId);
    const remaining = targetInv
      ? Math.max(0, targetInv.totalAmount - targetInv.paidAmount)
      : 5000000;

    setIsGiroMode(giroMode);
    setPayForm({
      invoiceNo: targetInv?.invoiceNo || '',
      channel: giroMode ? 'GIRO_MUNDUR' : 'TRANSFER_BANK',
      refNumber: giroMode
        ? `BG-${(outlet?.bankName || 'BCA').replace(/Bank\s+/i, '').toUpperCase()}-${Date.now()
            .toString()
            .slice(-6)}`
        : `TRF-${Date.now().toString().slice(-6)}`,
      amount: remaining,
      maturityDate: giroMode ? '05 Jan 2027' : '17 Des 2026',
      distributorAccountId: giroMode
        ? state.distributorBanks[2]?.id || state.distributorBanks[0]?.id || 'dist-bank-bca'
        : state.distributorBanks[0]?.id || 'dist-bank-bca',
      sourceBankName: outlet?.bankName || 'Bank BCA',
      sourceAccountNumber: outlet?.bankAccountNumber || '',
      sourceAccountHolder: outlet?.bankAccountHolder || outlet?.ownerName || '',
      collectorName: 'Rizal Pratama',
      notes: '',
    });
    setShowPayModal(true);
  };

  const handleInvoiceChangeInModal = (invoiceNo: string) => {
    const inv = state.invoices.find((i) => i.invoiceNo === invoiceNo);
    const outlet = state.outlets.find((o) => o.id === inv?.outletId);
    const remaining = inv ? Math.max(0, inv.totalAmount - inv.paidAmount) : 0;
    setPayForm((prev) => ({
      ...prev,
      invoiceNo,
      amount: remaining,
      sourceBankName: outlet?.bankName || prev.sourceBankName,
      sourceAccountNumber: outlet?.bankAccountNumber || prev.sourceAccountNumber,
      sourceAccountHolder: outlet?.bankAccountHolder || outlet?.ownerName || prev.sourceAccountHolder,
    }));
  };

  // 4 Live KPI Cards
  const kpi = useMemo(() => {
    const totalAr = state.invoices.reduce(
      (s, i) => s + Math.max(0, i.totalAmount - i.paidAmount),
      0
    );
    const overdueInvs = state.invoices.filter((i) => i.status === 'OVERDUE');
    const overdueVal = overdueInvs.reduce(
      (s, i) => s + Math.max(0, i.totalAmount - i.paidAmount),
      0
    );
    const pendingGiros = state.payments.filter(
      (p) => p.status === 'PENDING' && p.channel === 'GIRO_MUNDUR'
    );
    const pendingGiroVal = pendingGiros.reduce((s, p) => s + p.amount, 0);

    const todayPaidVal = state.distributorBanks.reduce(
      (s, b) => s + getDistributorBankTodayInflow(b.id).todayInflow,
      0
    );

    return {
      totalAr,
      unpaidCount: unpaidInvoices.length,
      overdueVal,
      overdueCount: overdueInvs.length,
      pendingGiroVal,
      pendingGiroCount: pendingGiros.length,
      todayPaidVal,
    };
  }, [state.invoices, state.payments, state.distributorBanks, unpaidInvoices.length, getDistributorBankTodayInflow]);

  // Filtered Invoices
  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const outlet = state.outlets.find((o) => o.id === inv.outletId);
      return (
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.doNumber.toLowerCase().includes(q) ||
        inv.soNumber.toLowerCase().includes(q) ||
        inv.outletName.toLowerCase().includes(q) ||
        (outlet?.bankAccountNumber || '').toLowerCase().includes(q) ||
        (outlet?.bankName || '').toLowerCase().includes(q)
      );
    });
  }, [state.invoices, state.outlets, searchQuery, statusFilter]);

  // Filtered Payments / Giro
  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.payments.filter((p) => {
      if (reconFilter !== 'ALL' && p.status !== reconFilter) return false;
      if (!q) return true;
      return (
        p.refNumber.toLowerCase().includes(q) ||
        p.invoiceNo.toLowerCase().includes(q) ||
        p.outletName.toLowerCase().includes(q) ||
        p.sourceAccountNumber.toLowerCase().includes(q) ||
        p.sourceBankName.toLowerCase().includes(q) ||
        p.destAccountNumber.toLowerCase().includes(q) ||
        p.destBankName.toLowerCase().includes(q)
      );
    });
  }, [state.payments, searchQuery, reconFilter]);

  // Filtered Credit Notes
  const filteredCreditNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.creditNotes.filter((cn) => {
      if (cnReasonFilter !== 'ALL' && cn.conditionReason !== cnReasonFilter) return false;
      if (!q) return true;
      return (
        cn.cnNumber.toLowerCase().includes(q) ||
        cn.invoiceNo.toLowerCase().includes(q) ||
        cn.doNumber.toLowerCase().includes(q) ||
        cn.outletName.toLowerCase().includes(q) ||
        cn.reasonDetail.toLowerCase().includes(q)
      );
    });
  }, [state.creditNotes, searchQuery, cnReasonFilter]);

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payForm.invoiceNo) {
      showToast('Pilih nomor faktur piutang terlebih dahulu.', 'warning');
      return;
    }
    if (
      payForm.channel !== 'TUNAI_KOLEKTOR' &&
      (!payForm.sourceBankName.trim() || !payForm.sourceAccountNumber.trim())
    ) {
      showToast('Nama Bank & Nomor Rekening Asal Toko wajib diisi untuk audit rekonsiliasi.', 'warning');
      return;
    }
    recordPaymentOrGiro({
      ...payForm,
      isGiroMode,
    });
    setShowPayModal(false);
  };

  const getInvoiceBadge = (status: InvoiceStatus) => {
    switch (status) {
      case 'LUNAS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
            <CheckCircle2 className="w-3 h-3" /> Lunas
          </span>
        );
      case 'OVERDUE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/35">
            <AlertTriangle className="w-3 h-3" /> Overdue
          </span>
        );
      case 'PENDING_GIRO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
            <Clock className="w-3 h-3" /> Pending Giro
          </span>
        );
      case 'BELUM_LUNAS':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35">
            <FileText className="w-3 h-3" /> Belum Lunas
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* 1. HEADER AKSI */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h3 className="font-bold text-base flex items-center gap-2 text-slate-900 dark:text-white">
            <QrCode className="w-5 h-5 text-cyan-500" />
            Penagihan AR, Rekonsiliasi QRIS/Transfer &amp; Monitoring Rekening Bank Toko vs Distributor
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Kliring Giro CAIR otomatis membebaskan Plafon Outlet &amp; menambah saldo Bank di Finance GL; Giro BOUNCED otomatis mengaktifkan Smart Credit Lock pada Outlet &amp; SO.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              const target = unpaidInvoices[0] || state.invoices[0] || null;
              if (!target) {
                showToast('Belum ada Faktur AR yang dapat dibuatkan Retur / Credit Note.', 'warning');
                return;
              }
              setCnTargetInv(target);
            }}
            className="px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 border border-rose-500/35 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>+ Retur / Credit Note</span>
          </button>

          <button
            type="button"
            onClick={() => openPaymentModal(true)}
            className="px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/35 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Banknote className="w-4 h-4" />
            <span>+ Input Giro Mundur</span>
          </button>

          <button
            type="button"
            onClick={() => openPaymentModal(false)}
            className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Catat Pembayaran</span>
          </button>
        </div>
      </div>

      {/* 4 KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Piutang Faktur (AR)</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {maskedIdr(kpi.totalAr)}
            </h3>
            <span className="text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold mt-1 block">
              {kpi.unpaidCount} Faktur belum lunas
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-500">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Tagihan Jatuh Tempo (Overdue)</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-rose-500">
              {maskedIdr(kpi.overdueVal)}
            </h3>
            <span className="text-[11px] text-rose-500 font-semibold mt-1 block">
              {kpi.overdueCount} Faktur melewati TOP
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Giro Mundur Pending (PDC)</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
              {maskedIdr(kpi.pendingGiroVal)}
            </h3>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1 block">
              {kpi.pendingGiroCount} Bilyet menunggu kliring
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Dana Masuk Bank/QRIS Hari Ini</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
              {maskedIdr(kpi.todayPaidVal)}
            </h3>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">
              Terverifikasi di 3 Rekening Resmi
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
            <Wallet className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* 2. PANEL MONITORING REKENING BANK RESMI DISTRIBUTOR */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-cyan-500" />
            Monitoring Rekening Penampung Resmi Distributor (Terverifikasi Transfer, QRIS &amp; Kliring Giro)
          </h4>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Auto-Match ke COA Buku Besar GL
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {state.distributorBanks.map((bank) => {
            const liveFlow = getDistributorBankTodayInflow(bank.id);
            const totalToday = liveFlow.todayInflow;
            return (
              <div
                key={bank.id}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-bold text-[11px]">
                      {bank.bankName}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">COA {bank.coaCode}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                    AKTIF
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                    {bank.accountNumber}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(bank.accountNumber);
                      showToast(`No. Rekening ${bank.bankName} disalin: ${bank.accountNumber}`, 'info');
                    }}
                    className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                    title="Salin Nomor Rekening"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  a.n. {bank.accountHolder}
                </div>
                <div className="text-[10.5px] text-slate-500">{bank.branchOrPurpose}</div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Dana Masuk Hari Ini</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {formatIDR(totalToday)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 block">Giro/QRIS Pending</span>
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                      {formatIDR(liveFlow.pendingIncoming)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. SUB-TAB SWITCH & SEARCH */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        {!hideSubTabSwitcher && (
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveSubTab('invoices')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeSubTab === 'invoices'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Faktur Piutang &amp; Aging AR ({state.invoices.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('giro_recon')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeSubTab === 'giro_recon'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Giro Mundur (PDC) &amp; Rekonsiliasi Bank ({state.payments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('returns')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === 'returns'
                  ? 'bg-rose-500 text-white shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retur &amp; Credit Note ({state.creditNotes.length})</span>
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
              placeholder="Cari No. Faktur, CN, Giro, Outlet, atau Rekening Toko..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {activeSubTab === 'invoices' ? (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | InvoiceStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">Semua Status</option>
              <option value="BELUM_LUNAS">Belum Lunas</option>
              <option value="OVERDUE">Overdue</option>
              <option value="PENDING_GIRO">Pending Giro</option>
              <option value="LUNAS">Lunas</option>
            </select>
          ) : activeSubTab === 'giro_recon' ? (
            <select
              value={reconFilter}
              onChange={(e) => setReconFilter(e.target.value as 'ALL' | PaymentReconStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">Semua Status Kliring</option>
              <option value="PENDING">Pending Kliring</option>
              <option value="CAIR">Cair</option>
              <option value="BOUNCED">Bounced (Tolakan)</option>
            </select>
          ) : (
            <select
              value={cnReasonFilter}
              onChange={(e) => setCnReasonFilter(e.target.value as 'ALL' | ReturnConditionReason)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">Semua Kondisi Retur</option>
              <option value="RUSAK">Barang Rusak (Karantina)</option>
              <option value="EXPIRED">Expired / Mendekati ED</option>
              <option value="SELISIH">Selisih Pengiriman</option>
            </select>
          )}
        </div>
      </div>

      {/* TAB 1: FAKTUR PIUTANG & AGING AR */}
      {activeSubTab === 'invoices' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">No. Faktur &amp; Ref DO/SO</th>
                  <th className="py-3.5 px-3">Outlet &amp; Rekening Asal Toko</th>
                  <th className="py-3.5 px-3">Jatuh Tempo &amp; Aging</th>
                  <th className="py-3.5 px-3 text-right">Total Tagihan</th>
                  <th className="py-3.5 px-3 text-right">Sisa Piutang</th>
                  <th className="py-3.5 px-3 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredInvoices.map((inv) => {
                  const outlet = state.outlets.find((o) => o.id === inv.outletId);
                  const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
                  return (
                    <tr key={inv.id} className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                          {inv.invoiceNo}
                        </div>
                        <div className="text-[10.5px] font-mono text-slate-500">
                          {inv.doNumber} • {inv.soNumber}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">{inv.outletName}</div>
                        {outlet && (
                          <div className="text-[10.5px] font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
                            Rek Toko: {outlet.bankName} {outlet.bankAccountNumber} ({outlet.bankAccountHolder})
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-semibold">{inv.dueDate}</div>
                        <div
                          className={`text-[10.5px] font-mono font-bold ${
                            inv.agingDays > 0 && inv.status !== 'LUNAS'
                              ? 'text-rose-500'
                              : 'text-slate-500'
                          }`}
                        >
                          {inv.status === 'LUNAS'
                            ? 'Lunas Tepat Waktu'
                            : inv.agingDays > 0
                            ? `Overdue +${inv.agingDays} Hari`
                            : `${Math.abs(inv.agingDays)} hari lagi`}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono font-semibold whitespace-nowrap">
                        <div>{formatIDR(inv.totalAmount)}</div>
                        {(inv.creditNoteApplied || 0) > 0 && (
                          <div className="text-[10px] font-bold text-rose-500 mt-0.5">
                            Potongan CN: -{formatIDR(inv.creditNoteApplied || 0)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                        <span className={remaining > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-500'}>
                          {formatIDR(remaining)}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        {getInvoiceBadge(inv.status)}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const linkedSo = state.salesOrders.find((s) => s.soNumber === inv.soNumber);
                              setPrintDoc(
                                buildArInvoicePrintDoc(inv, state.distributorBanks, outlet, linkedSo)
                              );
                            }}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            title="Cetak / Print Preview Faktur AR (dengan Rekening Resmi Distributor)"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const linkedSo = state.salesOrders.find((s) => s.soNumber === inv.soNumber);
                              downloadB2bDocumentPdf(
                                buildArInvoicePrintDoc(inv, state.distributorBanks, outlet, linkedSo),
                                'A4'
                              );
                              showToast(`PDF Faktur ${inv.invoiceNo} berhasil diunduh.`, 'success');
                            }}
                            className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-600 dark:text-indigo-300 hover:text-white transition cursor-pointer"
                            title="Download PDF Faktur AR"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const linkedSo = state.salesOrders.find((s) => s.soNumber === inv.soNumber);
                              shareB2bDocumentWhatsApp(
                                buildArInvoicePrintDoc(inv, state.distributorBanks, outlet, linkedSo),
                                showToast
                              );
                            }}
                            className="px-2 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 border border-emerald-500/35 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                            title="Kirim Faktur & Rekening Resmi via WhatsApp"
                          >
                            <Send className="w-3 h-3" /> WA
                          </button>
                          <button
                            type="button"
                            onClick={() => setCnTargetInv(inv)}
                            className="px-2 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-600 dark:text-rose-300 hover:text-white border border-rose-500/35 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                            title="Ajukan Retur Penjualan & Terbitkan Credit Note (CN)"
                          >
                            <RotateCcw className="w-3 h-3" /> Retur / CN
                          </button>
                          {inv.status !== 'LUNAS' && (
                            <button
                              type="button"
                              onClick={() => openPaymentModal(false, inv)}
                              className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                            >
                              Catat Bayar
                            </button>
                          )}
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

      {/* TAB 2: GIRO MUNDUR (PDC) & REKONSILIASI BANK */}
      {activeSubTab === 'giro_recon' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">No. Giro / Ref &amp; Faktur</th>
                  <th className="py-3.5 px-3">Rekening Asal Toko (Outlet)</th>
                  <th className="py-3.5 px-3">Rekening Tujuan Distributor</th>
                  <th className="py-3.5 px-3">Jatuh Tempo</th>
                  <th className="py-3.5 px-3 text-right">Nominal</th>
                  <th className="py-3.5 px-3 text-center">Status Kliring</th>
                  <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                    Aksi Kliring
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                        {p.refNumber}
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-500">
                        {p.invoiceNo} • {p.channel}
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">{p.outletName}</div>
                      <div className="text-[10.5px] font-mono text-indigo-600 dark:text-indigo-400">
                        {p.sourceBankName} • {p.sourceAccountNumber}
                      </div>
                      <div className="text-[10px] text-slate-500">a.n. {p.sourceAccountHolder}</div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <ArrowRight className="w-3 h-3" /> {p.destBankName}
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-600 dark:text-slate-300">
                        {p.destAccountNumber}
                      </div>
                      <div className="text-[10px] text-slate-500">a.n. {p.destAccountHolder}</div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap font-mono">
                      <div>{p.maturityDate}</div>
                      <div className="text-[10px] text-slate-500">Input: {p.transactionDate}</div>
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                      {formatIDR(p.amount)}
                    </td>

                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {p.status === 'CAIR' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
                          <CheckCircle2 className="w-3 h-3" /> Cair
                        </span>
                      ) : p.status === 'BOUNCED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/35">
                          <XCircle className="w-3 h-3" /> Bounced
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const outlet = state.outlets.find((o) => o.id === p.outletId);
                            setPrintDoc(buildPaymentOrGiroPrintDoc(p, outlet));
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                          title={
                            p.channel === 'GIRO_MUNDUR'
                              ? 'Cetak Tanda Terima Bilyet Giro (PDC)'
                              : 'Cetak Bukti Pembayaran QRIS / Transfer'
                          }
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const outlet = state.outlets.find((o) => o.id === p.outletId);
                            downloadB2bDocumentPdf(buildPaymentOrGiroPrintDoc(p, outlet), 'A4');
                            showToast(`PDF Bukti ${p.refNumber} berhasil diunduh.`, 'success');
                          }}
                          className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-600 dark:text-indigo-300 hover:text-white transition cursor-pointer"
                          title="Download PDF Bukti Bayar / Giro"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const outlet = state.outlets.find((o) => o.id === p.outletId);
                            shareB2bDocumentWhatsApp(buildPaymentOrGiroPrintDoc(p, outlet), showToast);
                          }}
                          className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-300 hover:text-slate-950 transition cursor-pointer"
                          title="Kirim Bukti Pembayaran / Giro via WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>

                        {p.status === 'PENDING' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => markPaymentCleared(p.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3 h-3" /> Tandai Cair
                            </button>
                            <button
                              type="button"
                              onClick={() => markPaymentBounced(p.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-600 dark:text-rose-400 hover:text-white border border-rose-500/35 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition"
                            >
                              <X className="w-3 h-3" /> Bounced
                            </button>
                          </>
                        ) : (
                          <span className="text-[10.5px] text-slate-400 font-mono pl-1">
                            {p.status === 'CAIR' ? 'Synced GL' : 'Locked'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RETUR PENJUALAN & CREDIT NOTE (CN) */}
      {activeSubTab === 'returns' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">Total Credit Note Diterbitkan</p>
                <h4 className="text-xl font-bold font-mono mt-1 text-rose-600 dark:text-rose-400">
                  {formatIDR(state.creditNotes.reduce((s, c) => s + c.totalCnAmount, 0))}
                </h4>
                <span className="text-[11px] text-slate-500">
                  {state.creditNotes.length} dokumen CN resmi tersimpan
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                <RotateCcw className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">Pemotongan Piutang AR &amp; Deposit</p>
                <h4 className="text-xl font-bold font-mono mt-1 text-cyan-600 dark:text-cyan-400">
                  {formatIDR(
                    state.creditNotes.reduce(
                      (s, c) => s + c.appliedToArAmount + c.outletDepositAmount,
                      0
                    )
                  )}
                </h4>
                <span className="text-[11px] text-cyan-600 dark:text-cyan-400">
                  Otomatis kurangi Credit Exposure Outlet
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-500 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">Stok Masuk Karantina (QUARANTINE_WH)</p>
                <h4 className="text-xl font-bold font-mono mt-1 text-amber-600 dark:text-amber-400">
                  {state.creditNotes
                    .filter((c) => c.quarantineMoved)
                    .reduce(
                      (s, c) => s + c.items.reduce((is, it) => is + it.qtyReturned, 0),
                      0
                    )}{' '}
                  Koli/Pcs
                </h4>
                <span className="text-[11px] text-amber-600 dark:text-amber-400">
                  Auto-GL Dr 4102 / Cr 1201 + Karantina
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">No. Credit Note &amp; Ref AR/DO</th>
                    <th className="py-3.5 px-3">Outlet &amp; Kondisi Retur</th>
                    <th className="py-3.5 px-3">Item &amp; Batch Karantina</th>
                    <th className="py-3.5 px-3 text-right">Nilai CN (DPP/PPN)</th>
                    <th className="py-3.5 px-3 text-right">Alokasi AR / Deposit</th>
                    <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {filteredCreditNotes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        Belum ada dokumen Retur Penjualan / Credit Note sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredCreditNotes.map((cn) => {
                      const outlet = state.outlets.find((o) => o.id === cn.outletId);
                      return (
                        <tr key={cn.id} className="group hover:bg-rose-50/40 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono font-bold text-rose-600 dark:text-rose-400">
                              {cn.cnNumber}
                            </div>
                            <div className="text-[10.5px] font-mono text-slate-500">
                              {cn.date} • {cn.invoiceNo}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {cn.doNumber} / {cn.soNumber}
                            </div>
                            <div className="mt-1">
                              {cn.approvalStatus === 'PENDING_MANAGER_APPROVAL' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
                                  <Clock className="w-2.5 h-2.5" /> Menunggu Approval MANAGER
                                </span>
                              ) : cn.approvalStatus === 'REJECTED' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/35">
                                  <XCircle className="w-2.5 h-2.5" /> Ditolak MANAGER
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> Disetujui MANAGER
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 min-w-[200px]">
                            <div className="font-bold text-slate-900 dark:text-white">{cn.outletName}</div>
                            <span
                              className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                cn.conditionReason === 'RUSAK'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/35'
                                  : cn.conditionReason === 'EXPIRED'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                                  : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35'
                              }`}
                            >
                              {cn.conditionReason}
                            </span>
                            <div className="text-[10.5px] text-slate-500 mt-0.5 line-clamp-2">
                              {cn.reasonDetail}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 min-w-[220px]">
                            <div className="space-y-0.5">
                              {cn.items.map((it) => (
                                <div key={it.id} className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                  • {it.productName} ({it.qtyReturned} {it.uom})
                                </div>
                              ))}
                            </div>
                            {cn.quarantineMoved && cn.quarantineBatchNos.length > 0 && (
                              <div className="text-[10px] font-mono text-rose-600 dark:text-rose-400 mt-1">
                                QUARANTINE_WH: {cn.quarantineBatchNos.join(', ')}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {formatIDR(cn.totalCnAmount)}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              DPP {formatIDR(cn.dppReturnAmount)}
                              {cn.ppnReturnAmount > 0 ? ` + PPN ${formatIDR(cn.ppnReturnAmount)}` : ''}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                            {cn.appliedToArAmount > 0 && (
                              <div className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                                Potong AR: {formatIDR(cn.appliedToArAmount)}
                              </div>
                            )}
                            {cn.outletDepositAmount > 0 && (
                              <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                Deposit Outlet: {formatIDR(cn.outletDepositAmount)}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-rose-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                            <div className="inline-flex items-center gap-1.5">
                              {cn.approvalStatus === 'PENDING_MANAGER_APPROVAL' && (
                                canApproveCn ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => approveSalesReturnCn(cn.id)}
                                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shadow-sm"
                                      title="Approve Credit Note & Posting Karantina + GL (MANAGER)"
                                    >
                                      <Check className="w-3 h-3" /> Approve CN
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => rejectSalesReturnCn(cn.id)}
                                      className="px-2 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-600 dark:text-rose-400 hover:text-white border border-rose-500/35 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                                      title="Tolak Pengajuan Credit Note (MANAGER)"
                                    >
                                      <X className="w-3 h-3" /> Tolak
                                    </button>
                                  </>
                                ) : (
                                  <span className="px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[10px] font-bold">
                                    Approval MANAGER
                                  </span>
                                )
                              )}
                              <button
                                type="button"
                                onClick={() => setPrintDoc(buildCreditNotePrintDoc(cn, outlet))}
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                                title="Cetak / Print Preview Credit Note (CN)"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  downloadB2bDocumentPdf(buildCreditNotePrintDoc(cn, outlet), 'A4');
                                  showToast(`PDF Credit Note ${cn.cnNumber} berhasil diunduh.`, 'success');
                                }}
                                className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-600 dark:text-indigo-300 hover:text-white transition cursor-pointer"
                                title="Download PDF Credit Note (CN)"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  shareB2bDocumentWhatsApp(buildCreditNotePrintDoc(cn, outlet), showToast)
                                }
                                className="px-2 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 border border-emerald-500/35 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                                title="Kirim Nota Kredit (CN) via WhatsApp"
                              >
                                <Send className="w-3 h-3" /> WA
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CATAT PEMBAYARAN / INPUT GIRO MUNDUR */}
      {showPayModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowPayModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Landmark className="w-5 h-5 text-cyan-400" />
                {isGiroMode
                  ? 'Input Giro Mundur (PDC) & Rekonsiliasi Bank'
                  : 'Catat Pembayaran QRIS / Transfer Bank Resmi'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-6 space-y-4 text-xs max-h-[84vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Pilih Faktur Piutang (AR)
                  </label>
                  <select
                    value={payForm.invoiceNo}
                    onChange={(e) => handleInvoiceChangeInModal(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  >
                    {state.invoices
                      .filter((i) => i.status !== 'LUNAS')
                      .map((inv) => (
                        <option key={inv.id} value={inv.invoiceNo}>
                          {inv.invoiceNo} — {inv.outletName} (Sisa{' '}
                          {formatIDR(Math.max(0, inv.totalAmount - inv.paidAmount))})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Kanal Pembayaran
                  </label>
                  <select
                    value={payForm.channel}
                    onChange={(e) => {
                      const ch = e.target.value as PaymentChannel;
                      setPayForm({ ...payForm, channel: ch });
                      setIsGiroMode(ch === 'GIRO_MUNDUR');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  >
                    <option value="TRANSFER_BANK">Transfer Bank Resmi</option>
                    <option value="QRIS_B2B">QRIS B2B Dinamis</option>
                    <option value="GIRO_MUNDUR">Giro Mundur (PDC)</option>
                    <option value="TUNAI_KOLEKTOR">Tunai Kolektor</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    No. Referensi / No. Bilyet Giro
                  </label>
                  <input
                    type="text"
                    required
                    value={payForm.refNumber}
                    onChange={(e) => setPayForm({ ...payForm, refNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Nominal Pembayaran (Rp)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={payForm.amount}
                    onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Tanggal Jatuh Tempo / Cair
                  </label>
                  <input
                    type="text"
                    value={payForm.maturityDate}
                    onChange={(e) => setPayForm({ ...payForm, maturityDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>

              {/* Rekening Asal Toko (Auto-filled from Outlet Master!) */}
              {payForm.channel !== 'TUNAI_KOLEKTOR' && (
                <div className="p-3.5 rounded-2xl bg-indigo-500/5 border border-indigo-500/25 space-y-2.5">
                  <div className="font-bold text-indigo-700 dark:text-indigo-300">
                    Rekening Asal Toko / Outlet (Auto-Fill dari Master Outlet B2B)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Nama Bank Toko
                      </label>
                      <input
                        type="text"
                        value={payForm.sourceBankName}
                        onChange={(e) => setPayForm({ ...payForm, sourceBankName: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        No. Rekening Toko
                      </label>
                      <input
                        type="text"
                        value={payForm.sourceAccountNumber}
                        onChange={(e) =>
                          setPayForm({ ...payForm, sourceAccountNumber: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Atas Nama Pemilik Toko
                      </label>
                      <input
                        type="text"
                        value={payForm.sourceAccountHolder}
                        onChange={(e) =>
                          setPayForm({ ...payForm, sourceAccountHolder: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Rekening Tujuan Resmi Distributor */}
              <div className="p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/25 space-y-2">
                <label className="block font-bold text-emerald-700 dark:text-emerald-300">
                  Rekening Tujuan Penampung Resmi Distributor
                </label>
                <select
                  value={payForm.distributorAccountId}
                  onChange={(e) => setPayForm({ ...payForm, distributorAccountId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                >
                  {state.distributorBanks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bankName} — {b.accountNumber} a.n. {b.accountHolder} (COA {b.coaCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold shadow cursor-pointer"
                >
                  {isGiroMode
                    ? 'Simpan Giro Pending & Jurnal PDC'
                    : 'Catat Pembayaran & Auto-Posting GL'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RETUR PENJUALAN & CREDIT NOTE (CN) */}
      <B2bCreditNoteModal
        isOpen={Boolean(cnTargetInv)}
        invoice={cnTargetInv}
        onClose={() => setCnTargetInv(null)}
        onSuccess={(createdCn) => {
          setActiveSubTab('returns');
          const outlet = state.outlets.find((o) => o.id === createdCn.outletId);
          setPrintDoc(buildCreditNotePrintDoc(createdCn, outlet));
        }}
      />

      {/* UNIVERSAL PRINT PREVIEW & PDF ENGINE MODAL */}
      <B2bDocumentPrintModal
        doc={printDoc}
        onClose={() => setPrintDoc(null)}
        onNotify={showToast}
      />
    </div>
  );
};
