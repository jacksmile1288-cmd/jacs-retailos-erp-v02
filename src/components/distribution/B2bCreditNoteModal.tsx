import React, { useState, useEffect, useMemo } from 'react';
import {
  RotateCcw,
  X,
  AlertTriangle,
  Check,
  Sparkles,
  ShieldAlert,
  Package,
} from 'lucide-react';
import {
  usePureB2b,
  formatIDR,
  B2bArInvoiceRecord,
  DeliveryOrderRecord,
  ReturnConditionReason,
  SalesReturnCnRecord,
} from '../../context/PureB2bContext';

export interface B2bCreditNoteModalProps {
  isOpen: boolean;
  invoice?: B2bArInvoiceRecord | null;
  deliveryOrder?: DeliveryOrderRecord | null;
  onClose: () => void;
  onSuccess?: (createdCn: SalesReturnCnRecord) => void;
}

interface ReturnLineDraft {
  sku: string;
  productName: string;
  uom: string;
  maxQty: number;
  qtyReturned: number;
  unitPrice: number;
  baseCost: number;
  batchNo: string;
}

export const B2bCreditNoteModal: React.FC<B2bCreditNoteModalProps> = ({
  isOpen,
  invoice,
  deliveryOrder,
  onClose,
  onSuccess,
}) => {
  const { state, confirmSalesReturnCn } = usePureB2b();

  const resolvedInv = useMemo(() => {
    if (invoice) return invoice;
    if (deliveryOrder) {
      return (
        state.invoices.find(
          (i) => i.doNumber === deliveryOrder.doNumber || i.invoiceNo === deliveryOrder.invoiceNumber
        ) || null
      );
    }
    return null;
  }, [invoice, deliveryOrder, state.invoices]);

  const resolvedDo = useMemo(() => {
    if (deliveryOrder) return deliveryOrder;
    if (invoice) {
      return state.deliveryOrders.find((d) => d.doNumber === invoice.doNumber) || null;
    }
    return null;
  }, [deliveryOrder, invoice, state.deliveryOrders]);

  const resolvedSo = useMemo(() => {
    const soNo = resolvedInv?.soNumber || resolvedDo?.soNumber;
    return soNo ? state.salesOrders.find((s) => s.soNumber === soNo) || null : null;
  }, [resolvedInv, resolvedDo, state.salesOrders]);

  const [conditionReason, setConditionReason] = useState<ReturnConditionReason>('RUSAK');
  const [reasonDetail, setReasonDetail] = useState(
    'Kemasan penyok / segel rusak saat penerimaan di gudang outlet.'
  );
  const [includePpn, setIncludePpn] = useState(false);
  const [lines, setLines] = useState<ReturnLineDraft[]>([]);

  useEffect(() => {
    if (!isOpen) return;

    const hasPpn = Boolean(
      (resolvedSo && resolvedSo.taxAmount > 0) || (resolvedDo && (resolvedDo.taxAmount || 0) > 0)
    );
    setIncludePpn(hasPpn);
    setConditionReason('RUSAK');
    setReasonDetail('Kemasan penyok / segel rusak saat penerimaan di gudang outlet.');

    if (resolvedDo && resolvedDo.items.length > 0) {
      setLines(
        resolvedDo.items.map((it, idx) => ({
          sku: it.sku,
          productName: it.productName,
          uom: it.uom,
          maxQty: Math.max(1, it.qty),
          qtyReturned: idx === 0 ? Math.min(2, Math.max(1, it.qty)) : 0,
          unitPrice: it.unitPrice,
          baseCost: it.baseCost,
          batchNo: it.batchNo || 'BATCH-FEFO',
        }))
      );
      return;
    }

    if (resolvedSo && resolvedSo.items.length > 0) {
      setLines(
        resolvedSo.items.map((it, idx) => ({
          sku: it.sku,
          productName: it.productName,
          uom: it.uom,
          maxQty: Math.max(1, it.qty),
          qtyReturned: idx === 0 ? Math.min(2, Math.max(1, it.qty)) : 0,
          unitPrice: it.unitPrice,
          baseCost: it.baseCostSnapshot,
          batchNo: 'BATCH-SO-RTR',
        }))
      );
      return;
    }

    const fallbackSku = state.priceMatrix[0];
    setLines(
      fallbackSku
        ? [
            {
              sku: fallbackSku.sku,
              productName: fallbackSku.productName,
              uom: fallbackSku.uom,
              maxQty: 50,
              qtyReturned: 2,
              unitPrice: fallbackSku.currentPrices.semiGrosir,
              baseCost: fallbackSku.baseCost,
              batchNo: 'BATCH-RTR-01',
            },
          ]
        : []
    );
  }, [isOpen, resolvedDo, resolvedSo, state.priceMatrix]);

  const preview = useMemo(() => {
    const activeLines = lines.filter((l) => l.qtyReturned > 0);
    const dpp = activeLines.reduce((s, l) => s + l.qtyReturned * l.unitPrice, 0);
    const ppn = includePpn ? Math.round(dpp * 0.11) : 0;
    const totalCn = dpp + ppn;
    const cogs =
      conditionReason === 'RUSAK' || conditionReason === 'EXPIRED'
        ? activeLines.reduce((s, l) => s + l.qtyReturned * l.baseCost, 0)
        : 0;
    const remainingAr = resolvedInv
      ? Math.max(0, resolvedInv.totalAmount - resolvedInv.paidAmount)
      : 0;
    const appliedToAr = Math.min(remainingAr, totalCn);
    const depositCredit = Math.max(0, totalCn - appliedToAr);

    return {
      activeCount: activeLines.length,
      dpp,
      ppn,
      totalCn,
      cogs,
      remainingAr,
      appliedToAr,
      depositCredit,
    };
  }, [lines, includePpn, conditionReason, resolvedInv]);

  if (!isOpen) return null;

  const outletLabel = resolvedInv?.outletName || resolvedDo?.outletName || 'Outlet B2B';
  const refInvNo = resolvedInv?.invoiceNo || resolvedDo?.invoiceNumber || '-';
  const refDoNo = resolvedDo?.doNumber || resolvedInv?.doNumber || '-';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (preview.activeCount === 0 || preview.totalCn <= 0) return;

    const created = confirmSalesReturnCn({
      invoiceNo: resolvedInv?.invoiceNo,
      doNumber: resolvedDo?.doNumber,
      conditionReason,
      reasonDetail,
      includePpn,
      items: lines.filter((l) => l.qtyReturned > 0),
    });

    if (created) {
      onSuccess?.(created);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-gradient-to-r from-rose-950 via-slate-900 to-amber-950 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-400" /> Retur Penjualan &amp; Terbitkan Credit Note (CN)
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5">
              {outletLabel} • Faktur {refInvNo} • DO {refDoNo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {/* Condition / Reason Picker */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {[
              {
                id: 'RUSAK' as ReturnConditionReason,
                title: 'Barang Rusak Fisik',
                desc: 'Masuk QUARANTINE_WH + Dr 1302/Cr 5101',
                icon: ShieldAlert,
              },
              {
                id: 'EXPIRED' as ReturnConditionReason,
                title: 'Mendekati / Expired',
                desc: 'Karantina ED di QUARANTINE_WH',
                icon: AlertTriangle,
              },
              {
                id: 'SELISIH' as ReturnConditionReason,
                title: 'Selisih Qty / Koreksi',
                desc: 'Potong piutang non-fisik (CN)',
                icon: Package,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = conditionReason === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setConditionReason(opt.id);
                    if (opt.id === 'RUSAK') {
                      setReasonDetail('Kemasan penyok / segel rusak saat penerimaan di gudang outlet.');
                    } else if (opt.id === 'EXPIRED') {
                      setReasonDetail('Stok mendekati atau melewati batas kedaluwarsa (ED).');
                    } else {
                      setReasonDetail('Selisih qty pengiriman / koreksi penagihan faktur AR.');
                    }
                  }}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-500 text-amber-800 dark:text-amber-300 ring-2 ring-amber-500/25'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-500/40'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5" /> {opt.title}
                  </div>
                  <div className="text-[10px] opacity-80 mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          {/* Items Selection Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-bold text-[11px] uppercase text-slate-500">
              Pilih Item &amp; Kuantitas Retur (CN)
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-52 overflow-y-auto">
              {lines.map((line, idx) => (
                <div
                  key={`${line.sku}-${idx}`}
                  className="p-3 grid grid-cols-12 gap-2 items-center bg-white dark:bg-slate-900"
                >
                  <div className="col-span-5">
                    {!resolvedDo && !resolvedSo ? (
                      <select
                        value={line.sku}
                        onChange={(e) => {
                          const found = state.priceMatrix.find((p) => p.sku === e.target.value);
                          if (!found) return;
                          setLines((prev) =>
                            prev.map((l, i) =>
                              i === idx
                                ? {
                                    ...l,
                                    sku: found.sku,
                                    productName: found.productName,
                                    uom: found.uom,
                                    unitPrice: found.currentPrices.semiGrosir,
                                    baseCost: found.baseCost,
                                  }
                                : l
                            )
                          );
                        }}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
                      >
                        {state.priceMatrix.map((pm) => (
                          <option key={pm.id} value={pm.sku}>
                            {pm.productName} ({pm.uom})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <>
                        <div className="font-bold text-slate-900 dark:text-white line-clamp-1">
                          {line.productName}
                        </div>
                        <div className="text-[10.5px] font-mono text-slate-500">
                          {line.sku} • Batch {line.batchNo} • Maks {line.maxQty} {line.uom}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="col-span-3 text-right font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {formatIDR(line.unitPrice)} / {line.uom}
                  </div>

                  <div className="col-span-2">
                    <input
                      type="number"
                      min={0}
                      max={line.maxQty}
                      value={line.qtyReturned}
                      onChange={(e) => {
                        const val = Math.min(line.maxQty, Math.max(0, Number(e.target.value) || 0));
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, qtyReturned: val } : l))
                        );
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold text-right"
                    />
                  </div>

                  <div className="col-span-2 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                    {formatIDR(line.qtyReturned * line.unitPrice)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
            <label className="flex items-center gap-2 font-semibold cursor-pointer p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25">
              <input
                type="checkbox"
                checked={includePpn}
                onChange={(e) => setIncludePpn(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Koreksi PPN Keluaran 11% (Dr 2102: {formatIDR(preview.ppn)})</span>
            </label>

            <input
              type="text"
              required
              value={reasonDetail}
              onChange={(e) => setReasonDetail(e.target.value)}
              placeholder="Detail alasan retur / berita acara..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          {/* Automation Preview */}
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" /> Otomatisasi End-to-End Credit Note (CN):
            </div>
            <ul className="list-disc pl-4 text-[11px] space-y-0.5">
              <li>
                {conditionReason === 'SELISIH'
                  ? 'Mode Selisih Penagihan: Tidak menambah stok fisik karantina, langsung mengurangi nilai tagihan.'
                  : 'Stok Retur otomatis masuk ke QUARANTINE_WH (status Karantina) + Auto-GL Dr 1302 / Cr 5101 HPP (' +
                    formatIDR(preview.cogs) +
                    ').'}
              </li>
              <li>
                {preview.appliedToAr > 0 && (
                  <span>
                    Potong Sisa Piutang Faktur {refInvNo} sebesar{' '}
                    <strong>{formatIDR(preview.appliedToAr)}</strong>{' '}
                  </span>
                )}
                {preview.depositCredit > 0 && (
                  <span>
                    {preview.appliedToAr > 0 ? '+ ' : ''}Faktur Lunas / Sisa lebih dicatat sebagai{' '}
                    <strong>Saldo Kredit/Deposit Outlet {formatIDR(preview.depositCredit)}</strong> (Cr 2103){' '}
                  </span>
                )}
                &rarr; Credit Exposure Outlet otomatis turun sebesar{' '}
                <strong>{formatIDR(preview.totalCn)}</strong>.
              </li>
              <li>
                Auto-GL Finance: Dr 4102 Retur Penjualan ({formatIDR(preview.dpp)})
                {preview.ppn > 0 ? ` + Dr 2102 PPN Keluaran (${formatIDR(preview.ppn)})` : ''} /{' '}
                {preview.appliedToAr > 0 ? `Cr 1201 Piutang (${formatIDR(preview.appliedToAr)})` : ''}
                {preview.appliedToAr > 0 && preview.depositCredit > 0 ? ' + ' : ''}
                {preview.depositCredit > 0 ? `Cr 2103 Deposit (${formatIDR(preview.depositCredit)})` : ''}.
              </li>
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-[10.5px] text-slate-500">Total Nilai Credit Note (CN)</div>
              <div className="text-lg font-extrabold font-mono text-amber-600 dark:text-amber-400">
                {formatIDR(preview.totalCn)}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={preview.activeCount === 0 || preview.totalCn <= 0}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold shadow cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Konfirmasi Retur &amp; Terbitkan CN
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
