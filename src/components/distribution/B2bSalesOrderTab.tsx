import React, { useState, useMemo, useEffect } from 'react';
import {
  FileText,
  Search,
  Plus,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Truck,
  Lock,
  Eye,
  X,
  User,
  Store,
  Package,
  Trash2,
  Check,
  Send,
  Filter,
  Calculator,
  ArrowRight,
  Gift,
  Landmark,
  Printer,
  Download,
  MessageCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  usePureB2b,
  formatIDR,
  getTierPriceFromMatrix,
  B2bTopOption,
  B2bSoStatus,
  SmartCreditLockStatus,
  B2bSalesOrderRecord,
} from '../../context/PureB2bContext';
import {
  B2bDocumentPrintModal,
  B2bPrintableDocument,
  buildSalesOrderPrintDoc,
  downloadB2bDocumentPdf,
  shareB2bDocumentWhatsApp,
} from './B2bDocumentPrintModal';
import {
  resolveRbacRole,
  canOverrideB2bCreditLimit,
  canSwitchB2bDivisions,
} from '../../utils/rbacPermissions';
import { useFinancialPrivacyMask } from '../../utils/privacyMask';

export interface B2bSalesOrderTabProps {
  preselectedOutletId?: string | null;
  onClearPreselectedOutlet?: () => void;
  onNavigateToWarehouse?: (soNumber: string) => void;
}

export const B2bSalesOrderTab: React.FC<B2bSalesOrderTabProps> = ({
  preselectedOutletId,
  onClearPreselectedOutlet,
  onNavigateToWarehouse,
}) => {
  const { showToast, currentUser, isSuperAdminAuthenticated } = useApp();
  const { maskIdr } = useFinancialPrivacyMask();
  const maskedIdr = (value: number) => maskIdr(value, formatIDR);
  const activeRbacRole = resolveRbacRole(currentUser, isSuperAdminAuthenticated);
  const canOverrideCreditLimit = canOverrideB2bCreditLimit(activeRbacRole);
  const canSwitchDivisions = canSwitchB2bDivisions(activeRbacRole);
  const {
    state,
    getOutletCreditMetrics,
    getBestPromoForOrderLine,
    createSalesOrder,
    approveSalesOrder,
    dispatchSoToWarehouse,
  } = usePureB2b();

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | B2bSoStatus>('ALL');

  // Detail modal & Universal Print Preview Modal
  const [detailSoId, setDetailSoId] = useState<string | null>(null);
  const [printDoc, setPrintDoc] = useState<B2bPrintableDocument | null>(null);
  const detailSo = useMemo(
    () => state.salesOrders.find((s) => s.id === detailSoId) || null,
    [state.salesOrders, detailSoId]
  );

  // Create SO Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedOutletId, setSelectedOutletId] = useState<string>(
    state.outlets[1]?.id || state.outlets[0]?.id || ''
  );
  const [salesmanName, setSalesmanName] = useState('Rizal Pratama');
  const [selectedTop, setSelectedTop] = useState<B2bTopOption>('14 Hari');
  const [includePpn, setIncludePpn] = useState(false);
  const [soNotes, setSoNotes] = useState('');
  const [draftLines, setDraftLines] = useState<Array<{ id: string; sku: string; qty: number }>>([
    { id: 'row-1', sku: state.priceMatrix[0]?.sku || 'SKU-OIL-2L-01', qty: 25 },
  ]);

  // Open Create SO modal automatically if navigated from Outlet 360°
  useEffect(() => {
    if (preselectedOutletId) {
      const target = state.outlets.find((o) => o.id === preselectedOutletId);
      if (target) {
        setSelectedOutletId(target.id);
        setSelectedTop(target.top);
        setShowCreateModal(true);
      }
      onClearPreselectedOutlet?.();
    }
  }, [preselectedOutletId, state.outlets, onClearPreselectedOutlet]);

  // Live selected outlet & its real-time credit metrics
  const selectedOutlet = useMemo(
    () => state.outlets.find((o) => o.id === selectedOutletId) || state.outlets[0] || null,
    [state.outlets, selectedOutletId]
  );

  const selectedOutletMetrics = useMemo(
    () => (selectedOutlet ? getOutletCreditMetrics(selectedOutlet.id) : null),
    [selectedOutlet, getOutletCreditMetrics]
  );

  // Live line calculations using approved 4-Tier Price Matrix + Active Trade Promos!
  const calculatedPreview = useMemo(() => {
    if (!selectedOutlet) {
      return {
        enrichedLines: [],
        subtotal: 0,
        promoDiscountAmount: 0,
        principalClaimTotal: 0,
        taxAmount: 0,
        totalAmount: 0,
        projectedExposure: 0,
        projectedRemaining: 0,
        lockStatus: 'LOLOS_LIMIT' as SmartCreditLockStatus,
        lockMessage: '',
      };
    }

    const enrichedLines = draftLines.map((row) => {
      const skuObj = state.priceMatrix.find((p) => p.sku === row.sku) || state.priceMatrix[0];
      const qty = Math.max(1, Number(row.qty) || 1);
      const unitPrice = getTierPriceFromMatrix(skuObj, selectedOutlet.priceTier);
      const promoMatch = getBestPromoForOrderLine(skuObj.sku, selectedOutlet.priceTier, qty);
      const gross = unitPrice * qty;
      const discAmt = Math.round((gross * promoMatch.discountPct) / 100);
      const claimAmt = Math.round((discAmt * promoMatch.principalSharePct) / 100);
      return {
        ...row,
        skuObj,
        qty,
        unitPrice,
        promoCode: promoMatch.scheme?.code,
        promoName: promoMatch.scheme?.name,
        promoDiscountPct: promoMatch.discountPct,
        discAmt,
        claimAmt,
        lineTotal: gross - discAmt,
      };
    });

    const subtotal = enrichedLines.reduce((s, r) => s + r.unitPrice * r.qty, 0);
    const afterDisc = enrichedLines.reduce((s, r) => s + r.lineTotal, 0);
    const promoDiscountAmount = subtotal - afterDisc;
    const principalClaimTotal = enrichedLines.reduce((s, r) => s + r.claimAmt, 0);
    const taxAmount = includePpn ? Math.round(afterDisc * 0.11) : 0;
    const totalAmount = afterDisc + taxAmount;

    const currentExp = selectedOutletMetrics?.creditExposure || 0;
    const projectedExposure = currentExp + totalAmount;
    const projectedRemaining = selectedOutlet.creditLimit - projectedExposure;

    let lockStatus: SmartCreditLockStatus = 'LOLOS_LIMIT';
    let lockMessage = `Lolos Smart Credit Lock: Sisa plafon pasca-order ${formatIDR(
      projectedRemaining
    )}.`;

    if (selectedOutlet.manualCreditLock || selectedOutletMetrics?.hasOverdue) {
      lockStatus = 'OVERDUE_LOCKED';
      lockMessage = `SMART CREDIT LOCK AKTIF: ${
        selectedOutletMetrics?.overdueDetail || 'Outlet sedang terkunci (Credit Hold)'
      }. SO akan ditahan untuk Override Approval.`;
    } else if (
      selectedTop !== 'Tunai' &&
      selectedTop !== 'COD' &&
      projectedExposure > selectedOutlet.creditLimit
    ) {
      lockStatus = 'OVERRIDE_DIPERLUKAN';
      lockMessage = `SMART CREDIT LOCK (OVER LIMIT): Total proyeksi exposure (${formatIDR(
        projectedExposure
      )}) melampaui plafon ${formatIDR(selectedOutlet.creditLimit)} sebesar ${formatIDR(
        Math.abs(projectedRemaining)
      )}.`;
    }

    return {
      enrichedLines,
      subtotal,
      promoDiscountAmount,
      principalClaimTotal,
      taxAmount,
      totalAmount,
      projectedExposure,
      projectedRemaining,
      lockStatus,
      lockMessage,
    };
  }, [
    selectedOutlet,
    selectedOutletMetrics,
    draftLines,
    state.priceMatrix,
    getBestPromoForOrderLine,
    includePpn,
    selectedTop,
  ]);

  // 4 Live KPI Cards
  const kpi = useMemo(() => {
    const activeOrders = state.salesOrders.filter((s) => s.status !== 'COMPLETED');
    const pendingApprovalOrders = state.salesOrders.filter(
      (s) => s.status === 'DRAFT' || s.status === 'CREDIT_LOCKED'
    );
    const pendingApprovalValue = pendingApprovalOrders.reduce((sum, s) => sum + s.totalAmount, 0);
    const lockedCount = state.salesOrders.filter((s) => s.status === 'CREDIT_LOCKED').length;
    const readyDoCount = state.salesOrders.filter((s) => s.status === 'APPROVED').length;

    return {
      totalActive: activeOrders.length,
      totalAll: state.salesOrders.length,
      pendingApprovalValue,
      pendingApprovalCount: pendingApprovalOrders.length,
      lockedCount,
      readyDoCount,
    };
  }, [state.salesOrders]);

  // Filtered SO table
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.salesOrders.filter((so) => {
      if (statusFilter !== 'ALL' && so.status !== statusFilter) return false;
      if (!q) return true;
      return (
        so.soNumber.toLowerCase().includes(q) ||
        so.outletName.toLowerCase().includes(q) ||
        so.outletCode.toLowerCase().includes(q) ||
        so.salesmanName.toLowerCase().includes(q) ||
        (so.doNumber || '').toLowerCase().includes(q)
      );
    });
  }, [state.salesOrders, searchQuery, statusFilter]);

  const handleSubmitNewSo = (mode: 'DRAFT' | 'SUBMIT') => {
    if (!selectedOutlet) return;
    if (draftLines.length === 0) {
      showToast('Tambahkan minimal 1 item SKU pada Sales Order.', 'warning');
      return;
    }

    createSalesOrder({
      outletId: selectedOutlet.id,
      salesmanName,
      top: selectedTop,
      includePpn,
      notes: soNotes,
      rows: draftLines.map((l) => ({ sku: l.sku, qty: l.qty })),
      mode,
    });
    setShowCreateModal(false);
    setSoNotes('');
    setDraftLines([{ id: `row-${Date.now()}`, sku: state.priceMatrix[0]?.sku || 'SKU-OIL-2L-01', qty: 25 }]);
  };

  const handleDispatch = (so: B2bSalesOrderRecord) => {
    const createdDo = dispatchSoToWarehouse(so.id);
    if (createdDo && onNavigateToWarehouse) {
      // Allow user to stay or click toast; also close detail modal if open
      setDetailSoId(null);
    }
  };

  const getCreditLockBadge = (lockStatus: SmartCreditLockStatus) => {
    if (lockStatus === 'OVERDUE_LOCKED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/35">
          <Lock className="w-3 h-3" /> Overdue Locked
        </span>
      );
    }
    if (lockStatus === 'OVERRIDE_DIPERLUKAN') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
          <AlertTriangle className="w-3 h-3" /> Override Diperlukan
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
        <ShieldCheck className="w-3 h-3" /> Lolos Limit
      </span>
    );
  };

  const getFulfillmentBadge = (so: B2bSalesOrderRecord) => {
    switch (so.status) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
            <CheckCircle2 className="w-3 h-3" /> Terfaktur ({so.invoiceNumber || 'INV'})
          </span>
        );
      case 'PROCESSING_DO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/35">
            <Truck className="w-3 h-3" /> Proses DO ({so.doNumber})
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35">
            <Check className="w-3 h-3" /> Siap Kirim Gudang
          </span>
        );
      case 'CREDIT_LOCKED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/35">
            <ShieldAlert className="w-3 h-3" /> Ditahan Kredit
          </span>
        );
      case 'DRAFT':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <Clock className="w-3 h-3" /> Draft SO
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
            <FileText className="w-5 h-5 text-cyan-500" />
            Sales Order (SO) B2B &amp; Smart Credit Lock Real-Time
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Harga otomatis mengikuti Price Matrix 4-Tier &amp; Trade Promo aktif; klik &quot;Kirim ke Gudang&quot; langsung menerbitkan DO &amp; mereservasi stok FEFO.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const firstActive =
              state.outlets.find((o) => getOutletCreditMetrics(o.id).computedStatus === 'AKTIF') ||
              state.outlets[0];
            if (firstActive) {
              setSelectedOutletId(firstActive.id);
              setSelectedTop(firstActive.top);
            }
            setShowCreateModal(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>+ Buat Sales Order B2B</span>
        </button>
      </div>

      {/* 4 KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Sales Order Aktif</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {kpi.totalActive} SO
            </h3>
            <span className="text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold mt-1 block">
              Dari {kpi.totalAll} total transaksi SO
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-500">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Nilai SO Menunggu Approval</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
              {maskedIdr(kpi.pendingApprovalValue)}
            </h3>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1 block">
              {kpi.pendingApprovalCount} SO Draft / Credit Locked
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">SO Terkunci Smart Credit Lock</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-rose-500">
              {kpi.lockedCount} SO
            </h3>
            <span className="text-[11px] text-rose-500 dark:text-rose-400 font-semibold mt-1 block">
              Proteksi Over Limit &amp; Giro Bounced
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Siap Dikirim ke Gudang / DO</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
              {kpi.readyDoCount} SO
            </h3>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">
              Klik Kirim ke Gudang untuk reservasi FEFO
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
            <Truck className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* SEARCH & STATUS FILTER */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari No. SO, Nama Outlet, Kode Outlet, Salesman, atau No. DO..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {(
            [
              { id: 'ALL', label: 'Semua' },
              { id: 'DRAFT', label: 'Draft' },
              { id: 'CREDIT_LOCKED', label: 'Credit Locked' },
              { id: 'APPROVED', label: 'Approved' },
              { id: 'PROCESSING_DO', label: 'Processing DO' },
              { id: 'COMPLETED', label: 'Completed' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 ${
                statusFilter === st.id
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. TABEL DAFTAR SALES ORDER (SO) B2B */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">No. SO &amp; Tanggal</th>
                <th className="py-3.5 px-3">Outlet B2B &amp; Tier Harga</th>
                <th className="py-3.5 px-3">Salesman / Rute</th>
                <th className="py-3.5 px-3 text-right">TOP &amp; Total Nilai</th>
                <th className="py-3.5 px-3 text-center">Smart Credit Lock</th>
                <th className="py-3.5 px-3 text-center">Pemenuhan (DO/INV)</th>
                <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Tidak ada Sales Order yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((so) => (
                  <tr
                    key={so.id}
                    className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40 transition"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                        {so.soNumber}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{so.date}</div>
                      <div className="text-[10.5px] text-slate-400">
                        {so.items.length} SKU ({so.items.reduce((a, b) => a + b.qty, 0)} Koli)
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">{so.outletName}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-[10.5px] text-slate-500">{so.outletCode}</span>
                        <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold">
                          {so.priceTier}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-semibold flex items-center gap-1">
                        <User className="w-3 h-3 text-cyan-500" /> {so.salesmanName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{so.routeName}</div>
                    </td>

                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {formatIDR(so.totalAmount)}
                      </div>
                      <div className="text-[10.5px] text-slate-500">TOP {so.top}</div>
                      {so.promoDiscountAmount > 0 && (
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          Hemat Promo {formatIDR(so.promoDiscountAmount)}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {getCreditLockBadge(so.creditLockStatus)}
                    </td>

                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {getFulfillmentBadge(so)}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailSoId(so.id)}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                          title="Detail SO"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const outlet = state.outlets.find((o) => o.id === so.outletId);
                            setPrintDoc(buildSalesOrderPrintDoc(so, outlet));
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                          title="Cetak / Print Preview Sales Order"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const outlet = state.outlets.find((o) => o.id === so.outletId);
                            downloadB2bDocumentPdf(buildSalesOrderPrintDoc(so, outlet), 'A4');
                            showToast(`PDF ${so.soNumber} berhasil diunduh.`, 'success');
                          }}
                          className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-600 dark:text-indigo-300 hover:text-white transition cursor-pointer"
                          title="Download PDF Sales Order"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const outlet = state.outlets.find((o) => o.id === so.outletId);
                            shareB2bDocumentWhatsApp(buildSalesOrderPrintDoc(so, outlet), showToast);
                          }}
                          className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-300 hover:text-slate-950 transition cursor-pointer"
                          title="Kirim Sales Order via WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>

                        {(so.status === 'DRAFT' || so.status === 'CREDIT_LOCKED') && (() => {
                          const isCreditLocked = so.status === 'CREDIT_LOCKED';
                          const isOverrideBlocked = isCreditLocked && !canOverrideCreditLimit;
                          return (
                            <button
                              type="button"
                              disabled={isOverrideBlocked}
                              onClick={() => approveSalesOrder(so.id)}
                              title={
                                isOverrideBlocked
                                  ? 'Override Limit Kredit khusus otoritas MANAGER'
                                  : isCreditLocked
                                  ? 'Override Smart Credit Lock (Otoritas MANAGER)'
                                  : 'Approve Sales Order'
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition ${
                                isOverrideBlocked
                                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-300/60 dark:border-slate-700'
                                  : isCreditLocked
                                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                              }`}
                            >
                              {isOverrideBlocked ? <Lock className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                              <span>
                                {isOverrideBlocked
                                  ? 'Override (MANAGER)'
                                  : isCreditLocked
                                  ? 'Override'
                                  : 'Approve'}
                              </span>
                            </button>
                          );
                        })()}

                        {so.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => handleDispatch(so)}
                            className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-bold flex items-center gap-1 shadow-sm cursor-pointer transition"
                          >
                            <Send className="w-3 h-3" />
                            <span>Kirim ke Gudang</span>
                          </button>
                        )}

                        {so.status === 'PROCESSING_DO' && onNavigateToWarehouse && canSwitchDivisions && (
                          <button
                            type="button"
                            onClick={() => onNavigateToWarehouse(so.soNumber)}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-700 dark:text-indigo-300 hover:text-white border border-indigo-500/35 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                          >
                            <span>Pantau DO</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DETAIL SO MODAL */}
      {detailSo && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setDetailSoId(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-cyan-950 text-white flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-cyan-300 font-bold">
                  {detailSo.soNumber} • {detailSo.date}
                </div>
                <h3 className="font-bold text-base">
                  {detailSo.outletName} ({detailSo.priceTier} • TOP {detailSo.top})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailSoId(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="text-[10.5px] font-bold text-slate-500 uppercase">
                    Status Smart Credit Lock
                  </div>
                  <div className="font-semibold mt-0.5">{detailSo.creditLockReason}</div>
                </div>
                {getCreditLockBadge(detailSo.creditLockStatus)}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-[10.5px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3">SKU &amp; Produk</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Harga Tier</th>
                      <th className="py-2.5 px-3 text-right">Promo</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detailSo.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 px-3">
                          <div className="font-bold">{item.productName}</div>
                          <div className="font-mono text-[10px] text-slate-500">{item.sku}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {item.qty} {item.uom}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {formatIDR(item.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                          {item.promoDiscountPct > 0
                            ? `-${item.promoDiscountPct}% (${item.promoCode || 'PROMO'})`
                            : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {formatIDR(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30">
                <div className="space-y-0.5">
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Akrual Klaim Prinsipal:{' '}
                    <strong className="font-mono text-purple-600 dark:text-purple-300">
                      {formatIDR(detailSo.principalClaimTotal)}
                    </strong>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Total Diskon Promo:{' '}
                    <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                      -{formatIDR(detailSo.promoDiscountAmount)}
                    </strong>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Grand Total SO</div>
                  <div className="text-lg font-mono font-extrabold text-cyan-700 dark:text-cyan-300">
                    {formatIDR(detailSo.totalAmount)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const outlet = state.outlets.find((o) => o.id === detailSo.outletId);
                      setPrintDoc(buildSalesOrderPrintDoc(detailSo, outlet));
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Cetak / Print
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const outlet = state.outlets.find((o) => o.id === detailSo.outletId);
                      downloadB2bDocumentPdf(buildSalesOrderPrintDoc(detailSo, outlet), 'A4');
                      showToast(`PDF ${detailSo.soNumber} berhasil diunduh.`, 'success');
                    }}
                    className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500 text-indigo-700 dark:text-indigo-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const outlet = state.outlets.find((o) => o.id === detailSo.outletId);
                      shareB2bDocumentWhatsApp(buildSalesOrderPrintDoc(detailSo, outlet), showToast);
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Kirim WA
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {(detailSo.status === 'DRAFT' || detailSo.status === 'CREDIT_LOCKED') && (() => {
                    const isCreditLocked = detailSo.status === 'CREDIT_LOCKED';
                    const isOverrideBlocked = isCreditLocked && !canOverrideCreditLimit;
                    return (
                      <button
                        type="button"
                        disabled={isOverrideBlocked}
                        onClick={() => approveSalesOrder(detailSo.id)}
                        title={
                          isOverrideBlocked
                            ? 'Override Limit Kredit khusus otoritas MANAGER'
                            : undefined
                        }
                        className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 ${
                          isOverrideBlocked
                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                            : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                        }`}
                      >
                        {isOverrideBlocked && <Lock className="w-3.5 h-3.5" />}
                        <span>
                          {isOverrideBlocked
                            ? 'Override Khusus MANAGER'
                            : isCreditLocked
                            ? 'Override Limit (MANAGER)'
                            : 'Approve SO Sekarang'}
                        </span>
                      </button>
                    );
                  })()}
                  {detailSo.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => handleDispatch(detailSo)}
                      className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Truck className="w-4 h-4" /> Kirim ke Gudang &amp; Reservasi FEFO
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. MODAL + BUAT SALES ORDER B2B (REAL-TIME SMART CREDIT LOCK + PROMO ENGINE) */}
      {showCreateModal && selectedOutlet && selectedOutletMetrics && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="w-full max-w-3xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <FileText className="w-5 h-5 text-cyan-400" /> Buat Sales Order (SO) B2B — Smart Credit Lock Real-Time
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[84vh] overflow-y-auto">
              {/* Outlet selector + Salesman + TOP */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Pilih Outlet B2B (Live dari Master Outlet)
                  </label>
                  <select
                    value={selectedOutlet.id}
                    onChange={(e) => {
                      const o = state.outlets.find((x) => x.id === e.target.value);
                      setSelectedOutletId(e.target.value);
                      if (o) setSelectedTop(o.top);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                  >
                    {state.outlets.map((o) => {
                      const m = getOutletCreditMetrics(o.id);
                      return (
                        <option key={o.id} value={o.id}>
                          {o.code} — {o.name} ({o.priceTier} • {m.computedStatus})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    TOP &amp; Salesman
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={selectedTop}
                      onChange={(e) => setSelectedTop(e.target.value as B2bTopOption)}
                      className="w-28 px-2.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                    >
                      <option value="Tunai">Tunai</option>
                      <option value="COD">COD</option>
                      <option value="7 Hari">7 Hari</option>
                      <option value="14 Hari">14 Hari</option>
                      <option value="30 Hari">30 Hari</option>
                    </select>
                    <input
                      type="text"
                      value={salesmanName}
                      onChange={(e) => setSalesmanName(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* LIVE CREDIT EXPOSURE PANEL + OUTLET BANK INFO */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Store className="w-4 h-4 text-cyan-500" />
                    <span>
                      Tier: <span className="text-indigo-600 dark:text-indigo-400">{selectedOutlet.priceTier}</span>
                    </span>
                    <span className="text-slate-400">•</span>
                    <span className="font-mono text-[11px] text-slate-500 inline-flex items-center gap-1">
                      <Landmark className="w-3 h-3" /> {selectedOutlet.bankName} {selectedOutlet.bankAccountNumber}
                    </span>
                  </div>
                  {getCreditLockBadge(calculatedPreview.lockStatus)}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">Plafon Kredit</div>
                    <div className="font-mono font-bold mt-0.5">
                      {formatIDR(selectedOutlet.creditLimit)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">Credit Exposure Saat Ini</div>
                    <div className="font-mono font-bold mt-0.5 text-amber-600 dark:text-amber-400">
                      {formatIDR(selectedOutletMetrics.creditExposure)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">Sisa Limit Saat Ini</div>
                    <div
                      className={`font-mono font-bold mt-0.5 ${
                        selectedOutletMetrics.remainingLimit < 0
                          ? 'text-rose-500'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatIDR(selectedOutletMetrics.remainingLimit)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">Proyeksi Pasca-SO</div>
                    <div
                      className={`font-mono font-bold mt-0.5 ${
                        calculatedPreview.projectedRemaining < 0
                          ? 'text-rose-500'
                          : 'text-cyan-600 dark:text-cyan-400'
                      }`}
                    >
                      {formatIDR(calculatedPreview.projectedRemaining)}
                    </div>
                  </div>
                </div>

                <div
                  className={`p-3 rounded-xl text-xs font-semibold flex items-start gap-2 border ${
                    calculatedPreview.lockStatus === 'LOLOS_LIMIT'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {calculatedPreview.lockStatus === 'LOLOS_LIMIT' ? (
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{calculatedPreview.lockMessage}</span>
                </div>
              </div>

              {/* ORDER LINES (AUTO 4-TIER PRICE + AUTO TRADE PROMO) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-cyan-500" />
                    Item Produk (Harga Tier {selectedOutlet.priceTier} &amp; Auto-Trade Promo)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftLines((prev) => [
                        ...prev,
                        {
                          id: `row-${Date.now()}`,
                          sku: state.priceMatrix[prev.length % state.priceMatrix.length]?.sku || 'SKU-MIE-GRG-40',
                          qty: 20,
                        },
                      ])
                    }
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold cursor-pointer"
                  >
                    + Tambah Baris SKU
                  </button>
                </div>

                {calculatedPreview.enrichedLines.map((line) => (
                  <div
                    key={line.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-12 gap-2 items-center text-xs"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <select
                        value={line.sku}
                        onChange={(e) =>
                          setDraftLines((prev) =>
                            prev.map((r) => (r.id === line.id ? { ...r, sku: e.target.value } : r))
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      >
                        {state.priceMatrix.map((pm) => (
                          <option key={pm.id} value={pm.sku}>
                            {pm.productName} ({formatIDR(getTierPriceFromMatrix(pm, selectedOutlet.priceTier))})
                          </option>
                        ))}
                      </select>
                      {line.promoCode && (
                        <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          <Gift className="w-3 h-3" />
                          Auto Promo {line.promoCode}: -{line.promoDiscountPct}% (Klaim Pabrik{' '}
                          {formatIDR(line.claimAmt)})
                        </div>
                      )}
                    </div>

                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min={1}
                        value={line.qty}
                        onChange={(e) =>
                          setDraftLines((prev) =>
                            prev.map((r) =>
                              r.id === line.id ? { ...r, qty: Math.max(1, Number(e.target.value)) } : r
                            )
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-center"
                      />
                    </div>

                    <div className="col-span-6 sm:col-span-4 text-right font-mono">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {formatIDR(line.lineTotal)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        @{formatIDR(line.unitPrice)}/{line.skuObj.uom}
                      </div>
                    </div>

                    <div className="col-span-2 sm:col-span-1 text-right">
                      {draftLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftLines((prev) => prev.filter((r) => r.id !== line.id))
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* SUMMARY & ACTIONS */}
              <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePpn}
                      onChange={(e) => setIncludePpn(e.target.checked)}
                      className="rounded"
                    />
                    <span>Kenakan PPN B2B 11% ({formatIDR(calculatedPreview.taxAmount)})</span>
                  </label>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                    Total Potongan Trade Promo: -{formatIDR(calculatedPreview.promoDiscountAmount)} •
                    Akrual Klaim Prinsipal: {formatIDR(calculatedPreview.principalClaimTotal)}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10.5px] uppercase font-bold text-slate-500">
                    Total Sales Order B2B
                  </div>
                  <div className="text-xl font-mono font-extrabold text-cyan-700 dark:text-cyan-300">
                    {formatIDR(calculatedPreview.totalAmount)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmitNewSo('DRAFT')}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold cursor-pointer"
                >
                  Simpan Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmitNewSo('SUBMIT')}
                  className={`px-5 py-2 rounded-xl font-bold text-xs shadow cursor-pointer ${
                    calculatedPreview.lockStatus === 'LOLOS_LIMIT'
                      ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {calculatedPreview.lockStatus === 'LOLOS_LIMIT'
                    ? 'Submit & Auto-Approve SO'
                    : 'Submit (Masuk Smart Credit Lock)'}
                </button>
              </div>
            </div>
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
