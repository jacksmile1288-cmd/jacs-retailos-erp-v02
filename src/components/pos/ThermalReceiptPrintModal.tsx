import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Printer,
  Receipt,
  Settings2,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CartItem, Sale, ThermalPaperWidth } from '../../types';
import { hasValidProfileValue } from '../../utils/businessProfileUtils';
import {
  encodeCode128B,
  loadThermalPrintSettings,
  saveThermalPrintSettings,
  triggerScopedPrint,
} from '../../utils/printSettingsUtils';
import { resolveSynchronizedTerminalDisplayName } from '../../utils/terminalConfigUtils';

export interface ThermalReceiptPrintModalProps {
  isOpen: boolean;
  sale: Sale | null;
  onClose: () => void;
  /** True when opened automatically right after POS checkout so Auto-Print fires once */
  isPostCheckout?: boolean;
  isLight?: boolean;
}

const Code128ReceiptBarcode: React.FC<{ value: string; paperWidth: ThermalPaperWidth }> = ({
  value,
  paperWidth,
}) => {
  const encoded = useMemo(() => encodeCode128B(value), [value]);
  const height = paperWidth === '58mm' ? 28 : 34;

  return (
    <div className="flex flex-col items-center justify-center mt-1.5 select-none">
      <svg
        viewBox={`0 0 ${encoded.totalModules} ${height}`}
        className={paperWidth === '58mm' ? 'w-[46mm] h-[8.5mm] max-w-full' : 'w-[60mm] h-[10mm] max-w-full'}
        preserveAspectRatio="none"
        style={{ shapeRendering: 'crispEdges' }}
        aria-label={`Barcode ${encoded.sanitizedValue}`}
      >
        <rect x={0} y={0} width={encoded.totalModules} height={height} fill="#ffffff" />
        {encoded.bars.map((bar, idx) => (
          <rect key={idx} x={bar.x} y={0} width={bar.width} height={height} fill="#000000" />
        ))}
      </svg>
      <div className="text-[8.5px] tracking-[0.16em] font-bold text-black mt-0.5">
        {encoded.sanitizedValue}
      </div>
    </div>
  );
};

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(Number(amount) || 0).toLocaleString('id-ID')}`;
}

function formatReceiptDateTime(rawDate?: string): string {
  try {
    const d = rawDate ? new Date(rawDate) : new Date();
    if (Number.isNaN(d.getTime())) return rawDate || '-';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const sec = String(d.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}:${sec}`;
  } catch {
    return rawDate || '-';
  }
}

function resolvePaymentLabel(sale: Sale): string {
  const raw = String(sale.payment_method || 'TUNAI').toUpperCase();
  if (raw.includes('SPLIT')) {
    const nonCash = String(sale.splitNonCashMethod || 'QRIS').toUpperCase();
    return `SPLIT (TUNAI + ${nonCash})`;
  }
  if (raw.includes('QRIS')) return 'QRIS';
  if (raw.includes('TRANSFER') || raw.includes('BANK') || raw.includes('VA')) return 'TRANSFER BANK';
  if (raw.includes('DEBIT') || raw.includes('CARD') || raw.includes('KARTU')) return 'KARTU DEBIT/KREDIT';
  if (raw.includes('TEMPO') || raw.includes('KREDIT') || raw.includes('KASBON') || raw.includes('AR')) {
    return sale.tempoDays ? `TEMPO (${sale.tempoDays} HARI)` : 'TEMPO / PIUTANG';
  }
  if (raw === 'CASH' || raw.includes('TUNAI')) return 'TUNAI';
  return sale.payment_method || 'TUNAI';
}

function buildItemVariantLabel(item: CartItem): string {
  const parts: string[] = [];
  if (item.selectedFashionSize) parts.push(item.selectedFashionSize);
  if (item.selectedFashionColor) parts.push(item.selectedFashionColor);
  if (item.selectedUnit) {
    parts.push(item.selectedUnit);
  } else if (item.product?.unit) {
    parts.push(item.product.unit);
  }
  return parts.filter(Boolean).join(' / ');
}

function resolveItemUnitPrice(item: CartItem): number {
  if (typeof item.customPrice === 'number' && item.customPrice >= 0) return item.customPrice;
  if (typeof item.originalUnitPrice === 'number' && item.originalUnitPrice >= 0) {
    return item.originalUnitPrice;
  }
  const qty = Number(item.quantity) || 1;
  if (typeof item.subtotal === 'number' && item.subtotal > 0 && qty > 0) {
    const gross =
      item.subtotal +
      (Number(item.itemDiscount) || 0) +
      (Number(item.promoSavings) || 0);
    return Math.round(gross / qty);
  }
  return (
    item.product?.sellingPrice ??
    item.product?.sell_price ??
    item.product?.retailPrice ??
    item.product?.price ??
    0
  );
}

function resolveItemDiscount(item: CartItem, unitPrice: number): number {
  const qty = Number(item.quantity) || 1;
  const rawLineTotal = unitPrice * qty;
  const explicitDiscount =
    (Number(item.itemDiscount) || 0) +
    (Number(item.promoSavings) || 0) +
    (Number(item.buildingTierSavings) || 0);
  if (explicitDiscount > 0) {
    return Math.round(explicitDiscount);
  }
  if (typeof item.subtotal === 'number' && rawLineTotal > item.subtotal) {
    return Math.round(rawLineTotal - item.subtotal);
  }
  return 0;
}

function padTwoColLine(left: string, right: string, maxCols: number): string {
  const cleanLeft = left.trim();
  const cleanRight = right.trim();
  const spaceCount = maxCols - cleanLeft.length - cleanRight.length;
  if (spaceCount >= 1) {
    return `${cleanLeft}${' '.repeat(spaceCount)}${cleanRight}`;
  }
  const availableLeft = Math.max(4, maxCols - cleanRight.length - 1);
  return `${cleanLeft.slice(0, availableLeft)} ${cleanRight}`;
}

function centerTextLine(text: string, maxCols: number): string {
  const trimmed = text.trim();
  if (trimmed.length >= maxCols) return trimmed.slice(0, maxCols);
  const padLeft = Math.floor((maxCols - trimmed.length) / 2);
  return `${' '.repeat(padLeft)}${trimmed}`;
}

export const ThermalReceiptPrintModal: React.FC<ThermalReceiptPrintModalProps> = ({
  isOpen,
  sale,
  onClose,
  isPostCheckout = false,
  isLight: isLightProp,
}) => {
  const {
    businessProfile,
    updateBusinessProfile,
    activeSector,
    businessDomainConfig,
    activeUser,
    theme,
    showToast,
  } = useApp();

  const isLight = isLightProp ?? theme === 'light';

  const initialSettings = useMemo(
    () =>
      loadThermalPrintSettings({
        thermalPaperWidth: businessProfile?.thermalPaperWidth,
        autoPrintReceiptAfterSale: businessProfile?.autoPrintReceiptAfterSale,
      }),
    [businessProfile?.thermalPaperWidth, businessProfile?.autoPrintReceiptAfterSale]
  );

  const [paperWidth, setPaperWidth] = useState<ThermalPaperWidth>(initialSettings.paperWidth);
  const [autoPrintEnabled, setAutoPrintEnabled] = useState<boolean>(
    initialSettings.autoPrintAfterSale
  );
  const [copiedPlainText, setCopiedPlainText] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  const lastAutoPrintedTrxRef = useRef<string | null>(null);

  useEffect(() => {
    const synced = loadThermalPrintSettings({
      thermalPaperWidth: businessProfile?.thermalPaperWidth,
      autoPrintReceiptAfterSale: businessProfile?.autoPrintReceiptAfterSale,
    });
    setPaperWidth(synced.paperWidth);
    setAutoPrintEnabled(synced.autoPrintAfterSale);
  }, [businessProfile?.thermalPaperWidth, businessProfile?.autoPrintReceiptAfterSale, isOpen]);

  const handleSelectPaperWidth = (nextWidth: ThermalPaperWidth) => {
    setPaperWidth(nextWidth);
    saveThermalPrintSettings({ paperWidth: nextWidth });
    if (businessProfile) {
      updateBusinessProfile({
        ...businessProfile,
        thermalPaperWidth: nextWidth,
      });
    }
  };

  const handleToggleAutoPrint = () => {
    const nextVal = !autoPrintEnabled;
    setAutoPrintEnabled(nextVal);
    saveThermalPrintSettings({ autoPrintAfterSale: nextVal });
    if (businessProfile) {
      updateBusinessProfile({
        ...businessProfile,
        autoPrintReceiptAfterSale: nextVal,
      });
    }
    showToast(
      nextVal
        ? 'Auto-Print setelah Bayar AKTIF — Dialog cetak terbuka otomatis setiap transaksi lunas.'
        : 'Auto-Print setelah Bayar NONAKTIF — Struk dicetak manual saat tombol diklik.',
      'info'
    );
  };

  const handleTriggerPrint = () => {
    setIsPrinting(true);
    triggerScopedPrint(paperWidth === '58mm' ? 'thermal-58mm' : 'thermal-80mm', () => {
      setIsPrinting(false);
    });
  };

  // Auto-Print right after payment if enabled
  useEffect(() => {
    if (!isOpen || !sale || !isPostCheckout || !autoPrintEnabled) return;
    const trxKey = sale.receipt_number || sale.transaction_id;
    if (!trxKey || lastAutoPrintedTrxRef.current === trxKey) return;
    lastAutoPrintedTrxRef.current = trxKey;

    const timer = window.setTimeout(() => {
      handleTriggerPrint();
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, sale, isPostCheckout, autoPrintEnabled]);

  // Keyboard shortcuts (Enter / F12 to Print, Esc to Close)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'F12') {
        e.preventDefault();
        handleTriggerPrint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, paperWidth]);

  if (!isOpen || !sale) return null;

  const charCols = paperWidth === '58mm' ? 32 : 48;
  const dashedLine = '-'.repeat(charCols);
  const doubleLine = '='.repeat(charCols);

  const storeName = (
    businessProfile?.name ||
    businessProfile?.businessName ||
    businessProfile?.companyName ||
    'JACS RETAIL STORE'
  ).trim();
  const storeAddress = hasValidProfileValue(businessProfile?.address)
    ? String(businessProfile?.address).trim()
    : '';
  const storePhone = [
    hasValidProfileValue(businessProfile?.phone) ? `Telp: ${businessProfile?.phone}` : '',
    hasValidProfileValue(businessProfile?.whatsapp) ? `WA: ${businessProfile?.whatsapp}` : '',
  ]
    .filter(Boolean)
    .join(' / ');
  const storeNpwp = hasValidProfileValue(businessProfile?.npwp)
    ? String(businessProfile?.npwp).trim()
    : '';
  const customFooterNote = hasValidProfileValue(businessProfile?.footerNote)
    ? String(businessProfile?.footerNote).trim()
    : 'Terima kasih atas kunjungan Anda. Barang yang sudah dibeli tidak dapat ditukar kecuali ada perjanjian.';

  const receiptNo = sale.receipt_number || sale.transaction_id;
  const formattedDateTime = formatReceiptDateTime(sale.created_at || sale.date);
  const cashierName = sale.cashier_name || activeUser?.name || sale.cashier_id || 'Kasir Utama';
  const primaryModel =
    businessDomainConfig?.primaryBusinessModel || businessProfile?.businessType;
  const terminalLabel = resolveSynchronizedTerminalDisplayName(
    sale.stationCode || sale.terminalId || sale.terminal_name,
    activeSector,
    primaryModel
  );
  const customerLabel = sale.customer_name?.trim() || 'Pelanggan Umum';

  const items: CartItem[] = Array.isArray(sale.items) ? sale.items : [];
  const computedSubtotal =
    typeof sale.subtotal === 'number' && sale.subtotal > 0
      ? sale.subtotal
      : items.reduce((sum, it) => sum + resolveItemUnitPrice(it) * (Number(it.quantity) || 1), 0) ||
        sale.total_amount;
  const totalDiscount = Math.max(0, Math.round(Number(sale.discount) || 0));
  const netBeforeTax = Math.max(0, computedSubtotal - totalDiscount);
  const calculatedTax = Math.max(0, Math.round((sale.total_amount || 0) - netBeforeTax));
  const grandTotal = Math.max(0, Math.round(Number(sale.total_amount) || 0));
  const paymentLabel = resolvePaymentLabel(sale);

  const isSplit =
    String(sale.payment_method || '').toUpperCase().includes('SPLIT') ||
    ((Number(sale.splitCashAmount) || 0) > 0 && (Number(sale.splitNonCashAmount) || 0) > 0);
  const isTempo =
    !isSplit &&
    (String(sale.payment_method || '').toUpperCase().includes('TEMPO') ||
      String(sale.payment_method || '').toUpperCase().includes('KREDIT') ||
      String(sale.payment_method || '').toUpperCase().includes('KASBON') ||
      (Number(sale.remainingBalance) || 0) > 0);

  const amountPaid = Math.max(
    0,
    Math.round(
      Number(
        sale.amount_paid ??
          (isTempo ? sale.dpAmount ?? 0 : grandTotal)
      ) || 0
    )
  );
  const changeAmount = isTempo
    ? 0
    : Math.max(0, Math.round(Number(sale.change_amount ?? Math.max(0, amountPaid - grandTotal)) || 0));
  const remainingDebt = isTempo
    ? Math.max(0, Math.round(Number(sale.remainingBalance ?? Math.max(0, grandTotal - amountPaid)) || 0))
    : 0;
  const isVoided =
    sale.status === 'VOID' || sale.status === 'VOIDED' || sale.status === 'CANCELLED';

  const buildPlainTextReceipt = (): string => {
    const lines: string[] = [];
    lines.push(centerTextLine(storeName.toUpperCase(), charCols));
    if (storeAddress) lines.push(centerTextLine(storeAddress, charCols));
    if (storePhone) lines.push(centerTextLine(storePhone, charCols));
    if (storeNpwp) lines.push(centerTextLine(`NPWP: ${storeNpwp}`, charCols));
    lines.push(doubleLine);
    lines.push(padTwoColLine('No. Nota', receiptNo, charCols));
    lines.push(padTwoColLine('Tanggal', formattedDateTime, charCols));
    lines.push(padTwoColLine('Kasir', cashierName, charCols));
    lines.push(padTwoColLine('Loket', terminalLabel, charCols));
    lines.push(padTwoColLine('Pelanggan', customerLabel, charCols));
    lines.push(dashedLine);

    if (items.length > 0) {
      items.forEach((it) => {
        const unitPrice = resolveItemUnitPrice(it);
        const qty = Number(it.quantity) || 1;
        const itemDisc = resolveItemDiscount(it, unitPrice);
        const lineSub =
          typeof it.subtotal === 'number'
            ? Math.round(it.subtotal)
            : Math.max(0, Math.round(unitPrice * qty - itemDisc));
        const variant = buildItemVariantLabel(it);
        const title = variant ? `${it.product?.name || 'Item'} (${variant})` : it.product?.name || 'Item';
        lines.push(title.slice(0, charCols));
        lines.push(
          padTwoColLine(
            `  ${qty} x ${unitPrice.toLocaleString('id-ID')}`,
            lineSub.toLocaleString('id-ID'),
            charCols
          )
        );
        if (itemDisc > 0) {
          lines.push(padTwoColLine('  Diskon Item', `-${itemDisc.toLocaleString('id-ID')}`, charCols));
        }
      });
    } else if (sale.items_summary) {
      lines.push(sale.items_summary);
    }

    lines.push(dashedLine);
    lines.push(padTwoColLine('Subtotal', formatRupiah(computedSubtotal), charCols));
    if (totalDiscount > 0) {
      lines.push(padTwoColLine('Diskon Nota', `-${formatRupiah(totalDiscount)}`, charCols));
    }
    if (calculatedTax > 0) {
      lines.push(padTwoColLine('PPN / Pajak', formatRupiah(calculatedTax), charCols));
    }
    lines.push(doubleLine);
    lines.push(padTwoColLine('GRAND TOTAL', formatRupiah(grandTotal), charCols));
    lines.push(dashedLine);
    lines.push(padTwoColLine('Metode Bayar', paymentLabel, charCols));
    if (isSplit) {
      lines.push(padTwoColLine('Bayar Tunai', formatRupiah(sale.splitCashAmount || 0), charCols));
      lines.push(
        padTwoColLine(
          `Bayar ${String(sale.splitNonCashMethod || 'QRIS').toUpperCase()}`,
          formatRupiah(sale.splitNonCashAmount || 0),
          charCols
        )
      );
    } else {
      lines.push(padTwoColLine(isTempo ? 'Uang Muka (DP)' : 'Dibayar', formatRupiah(amountPaid), charCols));
    }
    if (isTempo) {
      lines.push(padTwoColLine('Sisa Tempo', formatRupiah(remainingDebt), charCols));
    } else {
      lines.push(padTwoColLine('Kembalian', formatRupiah(changeAmount), charCols));
    }
    lines.push(dashedLine);
    lines.push(centerTextLine(customFooterNote, charCols));
    lines.push(centerTextLine('Powered by JacS RetailOS ERP', charCols));
    return lines.join('\n');
  };

  const handleCopyPlainText = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReceipt());
      setCopiedPlainText(true);
      showToast(`Teks struk thermal ${paperWidth} (${charCols} kolom) disalin ke clipboard.`, 'success');
      window.setTimeout(() => setCopiedPlainText(false), 2200);
    } catch {
      showToast('Gagal menyalin teks struk ke clipboard.', 'error');
    }
  };

  // Shared Thermal Receipt Document Body (used for both live modal preview and print portal)
  const renderThermalSlipBody = () => (
    <div
      className="jacs-thermal-sheet bg-white text-black mx-auto select-text"
      style={{
        width: paperWidth,
        maxWidth: paperWidth,
        fontFamily: "'Courier New', 'JetBrains Mono', Courier, monospace",
        fontSize: paperWidth === '58mm' ? '10px' : '11.5px',
        lineHeight: paperWidth === '58mm' ? 1.3 : 1.35,
        padding: paperWidth === '58mm' ? '3mm 2.5mm 4.5mm 2.5mm' : '4mm 3.5mm 5.5mm 3.5mm',
        boxSizing: 'border-box',
      }}
    >
      {/* VOID Banner if cancelled */}
      {isVoided && (
        <div className="border-2 border-black text-center font-bold py-0.5 mb-2 tracking-widest uppercase">
          *** TRANSAKSI VOID / BATAL ***
        </div>
      )}

      {/* A. HEADER TOKO */}
      <div className="text-center pb-1.5">
        <div
          className="font-extrabold uppercase tracking-tight text-black leading-tight"
          style={{ fontSize: paperWidth === '58mm' ? '13.5px' : '16px' }}
        >
          {storeName}
        </div>
        {storeAddress && (
          <div className="mt-0.5 text-black break-words leading-snug">{storeAddress}</div>
        )}
        {storePhone && <div className="text-black leading-snug">{storePhone}</div>}
        {storeNpwp && <div className="text-black leading-snug">NPWP: {storeNpwp}</div>}
      </div>

      <div className="overflow-hidden whitespace-nowrap text-black font-bold leading-none my-1">
        {doubleLine}
      </div>

      {/* B. INFO TRANSAKSI */}
      <div className="space-y-0.5 text-black">
        <div className="flex justify-between gap-2">
          <span className="shrink-0">No. Nota</span>
          <span className="font-bold text-right truncate">{receiptNo}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="shrink-0">Tanggal</span>
          <span className="text-right">{formattedDateTime}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="shrink-0">Kasir</span>
          <span className="text-right truncate">{cashierName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="shrink-0">Loket</span>
          <span className="text-right truncate">{terminalLabel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="shrink-0">Pelanggan</span>
          <span className="font-bold text-right truncate">{customerLabel}</span>
        </div>
      </div>

      <div className="overflow-hidden whitespace-nowrap text-black leading-none my-1.5">
        {dashedLine}
      </div>

      {/* C. DAFTAR BELANJA */}
      <div className="space-y-1.5 text-black">
        {items.length > 0 ? (
          items.map((item, index) => {
            const unitPrice = resolveItemUnitPrice(item);
            const qty = Number(item.quantity) || 1;
            const itemDisc = resolveItemDiscount(item, unitPrice);
            const lineSubtotal =
              typeof item.subtotal === 'number'
                ? Math.round(item.subtotal)
                : Math.max(0, Math.round(unitPrice * qty - itemDisc));
            const variantLabel = buildItemVariantLabel(item);

            return (
              <div key={`${item.product?.id || 'row'}-${index}`} className="leading-tight">
                <div className="font-bold break-words">
                  {item.product?.name || 'Produk'}
                  {variantLabel ? ` (${variantLabel})` : ''}
                </div>
                <div className="flex justify-between gap-1 pl-1">
                  <span>
                    {qty} x {unitPrice.toLocaleString('id-ID')}
                  </span>
                  <span className="font-bold tabular-nums">
                    {lineSubtotal.toLocaleString('id-ID')}
                  </span>
                </div>
                {itemDisc > 0 && (
                  <div className="flex justify-between gap-1 pl-1 italic">
                    <span>Diskon item</span>
                    <span>-{itemDisc.toLocaleString('id-ID')}</span>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="break-words">{sale.items_summary || 'Item transaksi POS'}</div>
        )}
      </div>

      <div className="overflow-hidden whitespace-nowrap text-black leading-none my-1.5">
        {dashedLine}
      </div>

      {/* D. RINGKASAN PEMBAYARAN */}
      <div className="space-y-0.5 text-black">
        <div className="flex justify-between gap-2">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatRupiah(computedSubtotal)}</span>
        </div>
        {totalDiscount > 0 && (
          <div className="flex justify-between gap-2">
            <span>Diskon Nota</span>
            <span className="tabular-nums">-{formatRupiah(totalDiscount)}</span>
          </div>
        )}
        {calculatedTax > 0 && (
          <div className="flex justify-between gap-2">
            <span>PPN / Pajak</span>
            <span className="tabular-nums">{formatRupiah(calculatedTax)}</span>
          </div>
        )}

        <div className="overflow-hidden whitespace-nowrap text-black font-bold leading-none my-1">
          {doubleLine}
        </div>

        <div
          className="flex justify-between items-baseline gap-2 font-extrabold text-black py-0.5"
          style={{ fontSize: paperWidth === '58mm' ? '12.5px' : '14.5px' }}
        >
          <span>GRAND TOTAL</span>
          <span className="tabular-nums">{formatRupiah(grandTotal)}</span>
        </div>

        <div className="overflow-hidden whitespace-nowrap text-black leading-none my-1">
          {dashedLine}
        </div>

        <div className="flex justify-between gap-2">
          <span>Metode Bayar</span>
          <span className="font-bold text-right">{paymentLabel}</span>
        </div>

        {isSplit ? (
          <>
            <div className="flex justify-between gap-2">
              <span>Bayar Tunai</span>
              <span className="tabular-nums">{formatRupiah(sale.splitCashAmount || 0)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Bayar {String(sale.splitNonCashMethod || 'QRIS').toUpperCase()}</span>
              <span className="tabular-nums">{formatRupiah(sale.splitNonCashAmount || 0)}</span>
            </div>
          </>
        ) : (
          <div className="flex justify-between gap-2">
            <span>{isTempo ? 'Uang Muka (DP)' : 'Dibayar'}</span>
            <span className="tabular-nums">{formatRupiah(amountPaid)}</span>
          </div>
        )}

        {isTempo ? (
          <div className="flex justify-between gap-2 font-bold">
            <span>Sisa Tempo</span>
            <span className="tabular-nums">{formatRupiah(remainingDebt)}</span>
          </div>
        ) : (
          <div className="flex justify-between gap-2 font-bold">
            <span>Kembalian</span>
            <span className="tabular-nums">{formatRupiah(changeAmount)}</span>
          </div>
        )}
      </div>

      <div className="overflow-hidden whitespace-nowrap text-black leading-none my-1.5">
        {dashedLine}
      </div>

      {/* E. FOOTER STRUK */}
      <div className="text-center space-y-1 pt-0.5">
        <div className="text-black leading-snug break-words">{customFooterNote}</div>
        <Code128ReceiptBarcode value={receiptNo} paperWidth={paperWidth} />
        <div
          className="text-black pt-1 tracking-tight"
          style={{ fontSize: paperWidth === '58mm' ? '8px' : '9px' }}
        >
          Powered by JacS RetailOS ERP
        </div>
      </div>
    </div>
  );

  const printPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <div id="jacs-thermal-print-portal" className="jacs-print-only-portal">
            {renderThermalSlipBody()}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {printPortal}
      <div
        className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-150"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-3xl max-h-[92vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${
            isLight
              ? 'bg-white border-slate-300 text-slate-900'
              : 'bg-[#161b22] border-cyan-500/40 text-slate-100'
          }`}
        >
          {/* Modal Header */}
          <div
            className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-cyan-500 flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold truncate">
                  Cetak Struk Thermal Presisi ({paperWidth})
                </h3>
                <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Nota {receiptNo} · {paperWidth === '58mm' ? '32 karakter/baris (Mini/Bluetooth)' : '48 karakter/baris (Desktop USB/LAN)'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-slate-800 text-slate-400 hover:text-white'
              }`}
              title="Tutup [Esc]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content Area: Preview + Controls */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[1fr_275px] gap-5">
            {/* Left: Realistic Paper Preview */}
            <div
              className={`rounded-2xl border p-4 flex flex-col items-center justify-start overflow-x-auto ${
                isLight ? 'bg-slate-200/80 border-slate-300' : 'bg-[#0a0e14] border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2 mb-3 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
                <span>
                  Pratinjau Kertas Thermal {paperWidth} — Margin 0mm (@media print)
                </span>
              </div>
              <div className="shadow-[0_12px_36px_rgba(0,0,0,0.35)] border border-slate-300 rounded-sm overflow-hidden">
                {renderThermalSlipBody()}
              </div>
            </div>

            {/* Right: Controls Panel */}
            <div className="flex flex-col justify-between gap-4">
              <div className="space-y-4">
                {/* Paper Size Selector */}
                <div
                  className={`p-3.5 rounded-xl border space-y-2.5 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Settings2 className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Ukuran Kertas Thermal</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      id="btn-thermal-width-58mm"
                      onClick={() => handleSelectPaperWidth('58mm')}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        paperWidth === '58mm'
                          ? 'bg-cyan-600 text-white border-cyan-500 shadow-md shadow-cyan-500/20'
                          : isLight
                            ? 'bg-white border-slate-300 text-slate-700 hover:border-cyan-400'
                            : 'bg-[#161b22] border-slate-700 text-slate-300 hover:border-cyan-500/50'
                      }`}
                    >
                      <div className="font-mono font-bold text-sm">58 mm</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          paperWidth === '58mm' ? 'text-cyan-100' : 'text-slate-400'
                        }`}
                      >
                        32 kar / baris
                      </div>
                    </button>

                    <button
                      type="button"
                      id="btn-thermal-width-80mm"
                      onClick={() => handleSelectPaperWidth('80mm')}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        paperWidth === '80mm'
                          ? 'bg-cyan-600 text-white border-cyan-500 shadow-md shadow-cyan-500/20'
                          : isLight
                            ? 'bg-white border-slate-300 text-slate-700 hover:border-cyan-400'
                            : 'bg-[#161b22] border-slate-700 text-slate-300 hover:border-cyan-500/50'
                      }`}
                    >
                      <div className="font-mono font-bold text-sm">80 mm</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          paperWidth === '80mm' ? 'text-cyan-100' : 'text-slate-400'
                        }`}
                      >
                        48 kar / baris
                      </div>
                    </button>
                  </div>
                </div>

                {/* Auto-Print Toggle */}
                <div
                  className={`p-3.5 rounded-xl border space-y-2 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Auto-Print setelah Bayar</span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoPrintEnabled}
                      id="toggle-thermal-auto-print"
                      onClick={handleToggleAutoPrint}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition cursor-pointer ${
                        autoPrintEnabled ? 'bg-emerald-500' : 'bg-slate-600'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                          autoPrintEnabled ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  <p className={`text-[11px] leading-snug ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    {autoPrintEnabled
                      ? 'Aktif: Dialog print printer thermal terbuka otomatis setiap pembayaran kasir selesai.'
                      : 'Nonaktif: Kasir mencetak struk secara manual saat tombol Cetak ditekan.'}
                  </p>
                </div>

                {/* Quick Tips */}
                <div
                  className={`p-3 rounded-xl border text-[11px] space-y-1 ${
                    isLight
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                      : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                  }`}
                >
                  <div className="font-bold">Tips Printer Thermal USB / Bluetooth:</div>
                  <p className="opacity-90 leading-relaxed">
                    Di dialog print browser, pilih printer thermal Anda, set <strong>Margin: None</strong> dan <strong>Scale: 100%</strong> untuk hasil presisi ujung-ke-ujung.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  id="btn-execute-thermal-print"
                  onClick={handleTriggerPrint}
                  disabled={isPrinting}
                  className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition cursor-pointer active:scale-[0.98] disabled:opacity-60"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {isPrinting
                      ? 'Membuka Dialog Printer...'
                      : `Cetak Struk (${paperWidth}) [F12]`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPlainText}
                  className={`w-full py-2.5 px-3 rounded-xl border font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                  }`}
                >
                  {copiedPlainText ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span>Teks Struk Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin Teks Polos ({charCols} Kolom)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className={`w-full py-2 px-3 rounded-xl border text-xs font-medium transition cursor-pointer ${
                    isLight
                      ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-600'
                      : 'bg-transparent hover:bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  Tutup [Esc]
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ThermalReceiptPrintModal;
