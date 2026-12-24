import React, { useState, useMemo, useEffect } from 'react';
import {
  PackagePlus,
  Plus,
  Search,
  Clock,
  CheckCircle2,
  FileText,
  Printer,
  Download,
  MessageCircle,
  FileCheck2,
  X,
  Trash2,
  Check,
  Wallet,
  CreditCard,
  Banknote,
  Building2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  usePureB2b,
  formatIDR,
  PrincipalPoStatus,
  SupplierPayableRecord,
} from '../../context/PureB2bContext';
import {
  B2bDocumentPrintModal,
  B2bPrintableDocument,
  buildSupplierPoPrintDoc,
  buildGrnPrintDoc,
  downloadB2bDocumentPdf,
  shareB2bDocumentWhatsApp,
} from './B2bDocumentPrintModal';
import { useFinancialPrivacyMask } from '../../utils/privacyMask';

export interface B2bProcurementApTabProps {
  forcedSubTab?: 'po_prinsipal' | 'ap';
  hideSubTabSwitcher?: boolean;
}

export const B2bProcurementApTab: React.FC<B2bProcurementApTabProps> = ({
  forcedSubTab,
  hideSubTabSwitcher = false,
}) => {
  const { showToast } = useApp();
  const { maskIdr } = useFinancialPrivacyMask();
  const maskedIdr = (value: number) => maskIdr(value, formatIDR);
  const { state, createPrincipalPo, paySupplierPayable } = usePureB2b();

  const [internalSubTab, setInternalSubTab] = useState<'po_prinsipal' | 'ap'>(
    forcedSubTab ?? 'po_prinsipal'
  );
  useEffect(() => {
    if (forcedSubTab) {
      setInternalSubTab(forcedSubTab);
    }
  }, [forcedSubTab]);

  const activeSubTab = forcedSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: 'po_prinsipal' | 'ap') => {
    setInternalSubTab(tab);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState<'ALL' | PrincipalPoStatus>('ALL');
  const [apStatusFilter, setApStatusFilter] = useState<'ALL' | 'BELUM_LUNAS' | 'LUNAS'>('ALL');
  const [printDoc, setPrintDoc] = useState<B2bPrintableDocument | null>(null);

  // PO Prinsipal Creation Modal
  const [showCreatePoModal, setShowCreatePoModal] = useState(false);
  const [poPrincipalName, setPoPrincipalName] = useState(
    state.priceMatrix[0]?.principal || 'PT Wilmar Nabati Indonesia'
  );
  const [poPaymentTop, setPoPaymentTop] = useState('30 Hari');
  const [poIncludePpn, setPoIncludePpn] = useState(true);
  const [poNotes, setPoNotes] = useState('Restock reguler ke Gudang Induk MAIN_WH.');
  const [poRows, setPoRows] = useState<
    Array<{
      sku: string;
      qty: number;
      buyPrice: number;
      estimatedBatchNo: string;
      estimatedExpiryDate: string;
    }>
  >([
    {
      sku: state.priceMatrix[0]?.sku || 'SKU-OIL-2L-01',
      qty: 80,
      buyPrice: state.priceMatrix[0]?.baseCost || 196000,
      estimatedBatchNo: 'BATCH-OIL-27A',
      estimatedExpiryDate: '2027-10-30',
    },
  ]);

  // Pay Supplier AP Modal
  const [payTargetAp, setPayTargetAp] = useState<SupplierPayableRecord | null>(null);
  const [apPayAmount, setApPayAmount] = useState<number>(0);
  const [apPayMethod, setApPayMethod] = useState<'TRANSFER_BANK' | 'GIRO' | 'KAS'>('TRANSFER_BANK');
  const [apPayRef, setApPayRef] = useState<string>('');
  const [apPayNotes, setApPayNotes] = useState<string>('Pelunasan Utang Usaha Prinsipal sesuai jatuh tempo.');

  const openCreatePoModal = () => {
    const firstSku = state.priceMatrix[0];
    setPoPrincipalName(firstSku?.principal || 'PT Wilmar Nabati Indonesia');
    setPoPaymentTop('30 Hari');
    setPoIncludePpn(true);
    setPoNotes('Restock reguler ke Gudang Induk MAIN_WH.');
    setPoRows([
      {
        sku: firstSku?.sku || 'SKU-OIL-2L-01',
        qty: 80,
        buyPrice: firstSku?.baseCost || 196000,
        estimatedBatchNo: `BATCH-${firstSku?.sku.split('-')[1] || 'NEW'}-${String(
          state.principalPos.length + 1
        ).padStart(2, '0')}`,
        estimatedExpiryDate: '2027-10-30',
      },
    ]);
    setShowCreatePoModal(true);
  };

  const openPayApModal = (ap: SupplierPayableRecord) => {
    const remaining = Math.max(0, ap.totalAmount - ap.paidAmount);
    setPayTargetAp(ap);
    setApPayAmount(remaining);
    setApPayMethod('TRANSFER_BANK');
    setApPayRef(`TRF-AP-${Date.now().toString().slice(-6)}`);
    setApPayNotes(`Pelunasan faktur prinsipal ${ap.apNumber} (${ap.poNumber})`);
  };

  const poPreviewTotals = useMemo(() => {
    const subtotal = poRows.reduce(
      (s, r) => s + Math.max(1, Number(r.qty) || 0) * Math.max(0, Number(r.buyPrice) || 0),
      0
    );
    const taxAmount = poIncludePpn ? Math.round(subtotal * 0.11) : 0;
    return {
      subtotal,
      taxAmount,
      totalAmount: subtotal + taxAmount,
    };
  }, [poRows, poIncludePpn]);

  const filteredPrincipalPos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.principalPos.filter((p) => {
      if (poStatusFilter !== 'ALL' && p.status !== poStatusFilter) return false;
      if (!q) return true;
      return (
        p.poNumber.toLowerCase().includes(q) ||
        (p.grnNumber || '').toLowerCase().includes(q) ||
        p.principalName.toLowerCase().includes(q) ||
        p.items.some(
          (it) =>
            it.productName.toLowerCase().includes(q) ||
            it.sku.toLowerCase().includes(q) ||
            it.estimatedBatchNo.toLowerCase().includes(q)
        )
      );
    });
  }, [state.principalPos, poStatusFilter, searchQuery]);

  const filteredPayables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.supplierPayables.filter((ap) => {
      if (apStatusFilter !== 'ALL' && ap.status !== apStatusFilter) return false;
      if (!q) return true;
      return (
        ap.apNumber.toLowerCase().includes(q) ||
        ap.poNumber.toLowerCase().includes(q) ||
        ap.grnNumber.toLowerCase().includes(q) ||
        ap.principalName.toLowerCase().includes(q)
      );
    });
  }, [state.supplierPayables, apStatusFilter, searchQuery]);

  const apSummary = useMemo(() => {
    const totalBilled = state.supplierPayables.reduce((s, a) => s + a.totalAmount, 0);
    const totalPaid = state.supplierPayables.reduce((s, a) => s + a.paidAmount, 0);
    const totalRemaining = state.supplierPayables.reduce(
      (s, a) => s + Math.max(0, a.totalAmount - a.paidAmount),
      0
    );
    const unpaidCount = state.supplierPayables.filter((a) => a.status !== 'LUNAS').length;
    return { totalBilled, totalPaid, totalRemaining, unpaidCount };
  }, [state.supplierPayables]);

  const handleSubmitCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createPrincipalPo({
      principalName: poPrincipalName,
      paymentTop: poPaymentTop,
      includePpn: poIncludePpn,
      notes: poNotes,
      rows: poRows,
    });
    if (created) {
      setShowCreatePoModal(false);
    }
  };

  const handleSubmitPayAp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTargetAp) return;
    paySupplierPayable(payTargetAp.id, {
      amount: apPayAmount,
      paymentMethod: apPayMethod,
      refNumber: apPayRef,
      notes: apPayNotes,
    });
    setPayTargetAp(null);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h3 className="font-bold text-base flex items-center gap-2 text-slate-900 dark:text-white">
            <PackagePlus className="w-5 h-5 text-emerald-500" />
            {activeSubTab === 'po_prinsipal'
              ? 'Purchase Order (PO) ke Prinsipal / Pabrik Resmi'
              : 'Account Payable (AP) — Utang Usaha Prinsipal (Akun 2101)'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {activeSubTab === 'po_prinsipal'
              ? 'Buat PO Pembelian Prinsipal dengan estimasi batch FEFO & PPN Masukan 11% (1401); penerimaan fisik (GRN) dilakukan oleh Warehouse & Logistics.'
              : 'Pantau utang usaha atas barang masuk (GRN) & lakukan pembayaran AP yang otomatis memposting jurnal Dr 2101 / Cr Kas & Bank di Finance GL.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={openCreatePoModal}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Buat PO Prinsipal</span>
          </button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">PO Prinsipal Menunggu GRN</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
              {state.principalPos.filter((p) => p.status === 'ORDERED').length} PO
            </h3>
            <span className="text-[11px] text-slate-500 mt-1 block">Menunggu penerimaan Gudang MAIN_WH</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">PO Selesai Diterima (GRN)</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
              {state.principalPos.filter((p) => p.status === 'RECEIVED_GRN').length} Dokumen
            </h3>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 block">
              Batch FEFO &amp; AP 2101 Aktif
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Sisa Utang Prinsipal (AP)</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-rose-600 dark:text-rose-400">
              {maskedIdr(apSummary.totalRemaining)}
            </h3>
            <span className="text-[11px] text-rose-500 font-semibold mt-1 block">
              {apSummary.unpaidCount} Faktur AP belum lunas
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Pelunasan AP</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-cyan-600 dark:text-cyan-400">
              {maskedIdr(apSummary.totalPaid)}
            </h3>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Dari total tagihan {maskedIdr(apSummary.totalBilled)}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-500">
            <Wallet className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* FILTER & OPTIONAL SUB-TAB BAR */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        {!hideSubTabSwitcher && (
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveSubTab('po_prinsipal')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeSubTab === 'po_prinsipal'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>PO Prinsipal ({state.principalPos.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('ap')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeSubTab === 'ap'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Utang Usaha AP ({state.supplierPayables.length})</span>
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
              placeholder={
                activeSubTab === 'po_prinsipal'
                  ? 'Cari No. PO, No. GRN, Prinsipal, SKU, atau Batch...'
                  : 'Cari No. AP, No. PO, No. GRN, atau Prinsipal...'
              }
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {activeSubTab === 'po_prinsipal' ? (
            <select
              value={poStatusFilter}
              onChange={(e) => setPoStatusFilter(e.target.value as 'ALL' | PrincipalPoStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">Semua Status PO</option>
              <option value="ORDERED">Ordered (Menunggu GRN)</option>
              <option value="RECEIVED_GRN">Diterima (GRN Selesai)</option>
            </select>
          ) : (
            <select
              value={apStatusFilter}
              onChange={(e) => setApStatusFilter(e.target.value as 'ALL' | 'BELUM_LUNAS' | 'LUNAS')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">Semua Status AP</option>
              <option value="BELUM_LUNAS">Belum Lunas</option>
              <option value="LUNAS">Lunas</option>
            </select>
          )}
        </div>
      </div>

      {/* VIEW 1: PO PRINSIPAL */}
      {activeSubTab === 'po_prinsipal' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">No. PO &amp; Tanggal</th>
                  <th className="py-3.5 px-3">Prinsipal / Supplier &amp; TOP</th>
                  <th className="py-3.5 px-3">Produk, Est. Batch &amp; ED</th>
                  <th className="py-3.5 px-3 text-right">DPP &amp; PPN Masukan</th>
                  <th className="py-3.5 px-3 text-center">Status Inbound GRN</th>
                  <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredPrincipalPos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      Belum ada PO Prinsipal yang cocok dengan filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredPrincipalPos.map((po) => (
                    <tr key={po.id} className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                          {po.poNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{po.date}</div>
                        {po.grnNumber && (
                          <div className="text-[10.5px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {po.grnNumber}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{po.principalName}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          TOP {po.paymentTop} • Tujuan: MAIN_WH
                        </div>
                        {po.supplierInvoiceRef && (
                          <div className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400">
                            SJ Pabrik: {po.supplierInvoiceRef}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 max-w-[280px]">
                        {po.items.map((it) => (
                          <div key={it.id} className="mb-1 last:mb-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">
                              {it.productName} ({it.qty} {it.uom})
                            </div>
                            <div className="text-[10.5px] font-mono text-amber-600 dark:text-amber-400">
                              Batch: {it.estimatedBatchNo} • ED: {it.estimatedExpiryDate}
                            </div>
                          </div>
                        ))}
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {formatIDR(po.totalAmount)}
                        </div>
                        <div className="text-[10.5px] text-slate-500">DPP: {formatIDR(po.subtotal)}</div>
                        {po.taxAmount > 0 ? (
                          <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                            +PPN 1401: {formatIDR(po.taxAmount)}
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-400">Non-PPN</div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        {po.status === 'RECEIVED_GRN' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
                            <CheckCircle2 className="w-3 h-3" /> Diterima (GRN)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
                            <Clock className="w-3 h-3" /> Menunggu GRN Gudang
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrintDoc(buildSupplierPoPrintDoc(po))}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            title="Cetak / Print Preview PO Prinsipal"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              downloadB2bDocumentPdf(buildSupplierPoPrintDoc(po), 'A4');
                              showToast(`PDF ${po.poNumber} berhasil diunduh.`, 'success');
                            }}
                            className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-600 dark:text-indigo-300 hover:text-white transition cursor-pointer"
                            title="Download PDF PO Prinsipal"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => shareB2bDocumentWhatsApp(buildSupplierPoPrintDoc(po), showToast)}
                            className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-300 hover:text-slate-950 transition cursor-pointer"
                            title="Kirim PO Prinsipal via WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                          {po.status === 'RECEIVED_GRN' && (
                            <button
                              type="button"
                              onClick={() => setPrintDoc(buildGrnPrintDoc(po))}
                              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 text-cyan-700 dark:text-cyan-300 hover:text-slate-950 border border-cyan-500/35 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                              title="Lihat & Cetak Bukti GRN"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" /> GRN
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
      )}

      {/* VIEW 2: ACCOUNT PAYABLE (AP) PRINSIPAL */}
      {activeSubTab === 'ap' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">No. Faktur AP &amp; Ref PO/GRN</th>
                  <th className="py-3.5 px-3">Prinsipal / Supplier</th>
                  <th className="py-3.5 px-3">Tgl Terbit &amp; Jatuh Tempo</th>
                  <th className="py-3.5 px-3 text-right">Total Tagihan (DPP + PPN)</th>
                  <th className="py-3.5 px-3 text-right">Sisa Utang AP</th>
                  <th className="py-3.5 px-3 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredPayables.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      Belum ada catatan Utang Usaha Prinsipal (AP) yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredPayables.map((ap) => {
                    const remaining = Math.max(0, ap.totalAmount - ap.paidAmount);
                    const linkedPo = state.principalPos.find((p) => p.poNumber === ap.poNumber);
                    return (
                      <tr key={ap.id} className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {ap.apNumber}
                          </div>
                          <div className="text-[10.5px] font-mono text-slate-500">
                            {ap.poNumber} • {ap.grnNumber}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-bold text-slate-900 dark:text-white">{ap.principalName}</div>
                          <div className="text-[10.5px] text-slate-500">COA 2101 Utang Usaha</div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap font-mono">
                          <div className="text-[11px] text-slate-500">Terbit: {ap.issueDate}</div>
                          <div className="font-bold text-slate-800 dark:text-slate-200">
                            Tempo: {ap.dueDate}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                          <div className="font-bold">{formatIDR(ap.totalAmount)}</div>
                          <div className="text-[10px] text-slate-500">
                            DPP {formatIDR(ap.subtotal)} + PPN {formatIDR(ap.taxAmount)}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                          <span className={remaining > 0 ? 'text-rose-500' : 'text-emerald-500'}>
                            {formatIDR(remaining)}
                          </span>
                          {ap.paidAmount > 0 && (
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                              Terbayar: {formatIDR(ap.paidAmount)}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          {ap.status === 'LUNAS' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
                              <CheckCircle2 className="w-3 h-3" /> Lunas
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
                              <Clock className="w-3 h-3" /> Belum Lunas
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                          <div className="inline-flex items-center gap-1.5">
                            {linkedPo && (
                              <button
                                type="button"
                                onClick={() => setPrintDoc(buildGrnPrintDoc(linkedPo))}
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                                title="Cetak Referensi GRN"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {remaining > 0 ? (
                              <button
                                type="button"
                                onClick={() => openPayApModal(ap)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1 shadow cursor-pointer transition"
                              >
                                <Banknote className="w-3.5 h-3.5" /> Bayar AP
                              </button>
                            ) : (
                              <span className="text-[10.5px] font-mono text-emerald-500 font-bold px-2">
                                Settled GL
                              </span>
                            )}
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
      )}

      {/* MODAL BUAT PO PRINSIPAL */}
      {showCreatePoModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowCreatePoModal(false)}
        >
          <div
            className="w-full max-w-3xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <PackagePlus className="w-4 h-4 text-emerald-400" /> Buat Purchase Order (PO) ke Prinsipal / Supplier
              </h3>
              <button
                type="button"
                onClick={() => setShowCreatePoModal(false)}
                className="p-1 rounded-lg bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCreatePo} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Nama Prinsipal / Pabrik Resmi
                  </label>
                  <input
                    type="text"
                    required
                    value={poPrincipalName}
                    onChange={(e) => setPoPrincipalName(e.target.value)}
                    placeholder="Contoh: PT Wilmar Nabati Indonesia"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Term Pembayaran (TOP AP)
                  </label>
                  <select
                    value={poPaymentTop}
                    onChange={(e) => setPoPaymentTop(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                  >
                    <option value="30 Hari">TOP 30 Hari</option>
                    <option value="14 Hari">TOP 14 Hari</option>
                    <option value="COD">COD / Tunai</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">
                    Daftar Produk, Harga Beli &amp; Estimasi Batch FEFO
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextSku =
                        state.priceMatrix[poRows.length % state.priceMatrix.length] ||
                        state.priceMatrix[0];
                      setPoRows((prev) => [
                        ...prev,
                        {
                          sku: nextSku.sku,
                          qty: 40,
                          buyPrice: nextSku.baseCost,
                          estimatedBatchNo: `BATCH-${nextSku.sku.split('-')[1] || 'IN'}-${
                            prev.length + 1
                          }`,
                          estimatedExpiryDate: '2027-10-30',
                        },
                      ]);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah SKU
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {poRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-2 items-end"
                    >
                      <div className="md:col-span-4">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Produk SKU
                        </label>
                        <select
                          value={row.sku}
                          onChange={(e) => {
                            const skuVal = e.target.value;
                            const skuMeta = state.priceMatrix.find((p) => p.sku === skuVal);
                            setPoRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      sku: skuVal,
                                      buyPrice: skuMeta?.baseCost || r.buyPrice,
                                      estimatedBatchNo: `BATCH-${skuVal.split('-')[1] || 'IN'}-${
                                        idx + 1
                                      }`,
                                    }
                                  : r
                              )
                            );
                            if (idx === 0 && skuMeta?.principal) {
                              setPoPrincipalName(skuMeta.principal);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                        >
                          {state.priceMatrix.map((pm) => (
                            <option key={pm.id} value={pm.sku}>
                              {pm.productName} ({pm.uom})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Qty Beli
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={row.qty}
                          onChange={(e) =>
                            setPoRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, qty: Number(e.target.value) } : r
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Harga Beli (DPP)
                        </label>
                        <input
                          type="number"
                          min={100}
                          required
                          value={row.buyPrice}
                          onChange={(e) =>
                            setPoRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, buyPrice: Number(e.target.value) } : r
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Est. Batch FEFO
                        </label>
                        <input
                          type="text"
                          required
                          value={row.estimatedBatchNo}
                          onChange={(e) =>
                            setPoRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, estimatedBatchNo: e.target.value } : r
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>

                      <div className="md:col-span-2 flex items-end gap-1">
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                            Estimasi ED
                          </label>
                          <input
                            type="date"
                            required
                            value={row.estimatedExpiryDate}
                            onChange={(e) =>
                              setPoRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, estimatedExpiryDate: e.target.value } : r
                                )
                              )
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                          />
                        </div>
                        {poRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setPoRows((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-500 hover:text-white cursor-pointer"
                            title="Hapus Baris"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                <label className="flex items-center gap-2 font-semibold cursor-pointer p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25">
                  <input
                    type="checkbox"
                    checked={poIncludePpn}
                    onChange={(e) => setPoIncludePpn(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>
                    PPN Masukan 11% Aktif ({formatIDR(poPreviewTotals.taxAmount)} — Pisahkan ke Akun 1401 saat GRN)
                  </span>
                </label>

                <input
                  type="text"
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  placeholder="Catatan PO Prinsipal..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-[11px] text-slate-500">
                    DPP Persediaan (1301):{' '}
                    <strong className="font-mono text-slate-800 dark:text-slate-200">
                      {formatIDR(poPreviewTotals.subtotal)}
                    </strong>
                    {poIncludePpn && (
                      <>
                        {' '}
                        • PPN Masukan (1401):{' '}
                        <strong className="font-mono text-indigo-600 dark:text-indigo-400">
                          {formatIDR(poPreviewTotals.taxAmount)}
                        </strong>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                    Total PO / Utang Usaha (2101 AP): {formatIDR(poPreviewTotals.totalAmount)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreatePoModal(false)}
                    className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Terbitkan PO Prinsipal
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL BAYAR UTANG USAHA PRINSIPAL (AP 2101 -> AUTO-GL) */}
      {payTargetAp && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPayTargetAp(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-emerald-950 text-white flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-emerald-300 font-bold">
                  {payTargetAp.apNumber} • {payTargetAp.poNumber}
                </div>
                <h3 className="font-bold text-sm">Pelunasan Utang Usaha Prinsipal (AP)</h3>
              </div>
              <button
                type="button"
                onClick={() => setPayTargetAp(null)}
                className="p-1.5 rounded-xl bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayAp} className="p-6 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="font-bold">{payTargetAp.principalName}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Sisa Tagihan AP:{' '}
                  <strong className="font-mono text-rose-500">
                    {formatIDR(Math.max(0, payTargetAp.totalAmount - payTargetAp.paidAmount))}
                  </strong>
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Nominal Pembayaran (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={Math.max(1000, payTargetAp.totalAmount - payTargetAp.paidAmount)}
                  required
                  value={apPayAmount}
                  onChange={(e) => setApPayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Sumber Dana (Auto-GL)
                  </label>
                  <select
                    value={apPayMethod}
                    onChange={(e) =>
                      setApPayMethod(e.target.value as 'TRANSFER_BANK' | 'GIRO' | 'KAS')
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  >
                    <option value="TRANSFER_BANK">Transfer Bank BCA (1102)</option>
                    <option value="GIRO">Kliring Giro Bank (1102)</option>
                    <option value="KAS">Kas Tunai Utama (1101)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    No. Bukti Transfer / Bilyet
                  </label>
                  <input
                    type="text"
                    required
                    value={apPayRef}
                    onChange={(e) => setApPayRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Catatan Pembayaran
                </label>
                <input
                  type="text"
                  value={apPayNotes}
                  onChange={(e) => setApPayNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-700 dark:text-emerald-300 font-mono">
                Auto-GL: Dr 2101 Utang Usaha / Cr {apPayMethod === 'KAS' ? '1101 Kas' : '1102 Bank BCA'}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPayTargetAp(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" /> Konfirmasi Bayar &amp; Posting GL
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UNIVERSAL PRINT PREVIEW MODAL */}
      <B2bDocumentPrintModal
        doc={printDoc}
        onClose={() => setPrintDoc(null)}
        onNotify={showToast}
      />
    </div>
  );
};
