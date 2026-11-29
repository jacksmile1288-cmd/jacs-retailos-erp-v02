import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Barcode,
  CheckSquare,
  Minus,
  Plus,
  Printer,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types';
import { encodeCode128B, triggerScopedPrint } from '../../utils/printSettingsUtils';

export type ShelfLabelTemplateId = 'STANDARD_SHELF' | 'PROMO_STRIKE' | 'SMALL_BARCODE';

export interface ShelfLabelPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  initialSelectedProductIds?: string[];
  initialTemplate?: ShelfLabelTemplateId;
  isLight?: boolean;
}

interface LabelQueueEntry {
  productId: string;
  copies: number;
  promoPrice: number;
}

const TEMPLATE_CONFIG: Record<
  ShelfLabelTemplateId,
  {
    id: ShelfLabelTemplateId;
    title: string;
    sizeLabel: string;
    perSheet: number;
    cols: number;
    widthMm: number;
    heightMm: number;
    description: string;
  }
> = {
  STANDARD_SHELF: {
    id: 'STANDARD_SHELF',
    title: 'Label Rak Standar',
    sizeLabel: '60mm × 35mm • 24/A4',
    perSheet: 24,
    cols: 3,
    widthMm: 60,
    heightMm: 35,
    description: 'Nama produk, varian/satuan, harga besar tebal, barcode CODE128 & tanggal update.',
  },
  PROMO_STRIKE: {
    id: 'PROMO_STRIKE',
    title: 'Label Harga Promo / Coret',
    sizeLabel: '70mm × 40mm • 12/A4',
    perSheet: 12,
    cols: 2,
    widthMm: 70,
    heightMm: 40,
    description: 'Aksen kuning/merah ritel, badge PROMO HEMAT, harga normal dicoret & periode promo.',
  },
  SMALL_BARCODE: {
    id: 'SMALL_BARCODE',
    title: 'Stiker Barcode Kecil (Curah)',
    sizeLabel: '40mm × 25mm • 40/A4',
    perSheet: 40,
    cols: 4,
    widthMm: 40,
    heightMm: 25,
    description: 'Khusus kemasan curah/repack (gula, sembako): nama singkat, barcode scanner & harga.',
  },
};

function resolveProductSellPrice(p: Product): number {
  const sell =
    p.sellingPrice ??
    p.sell_price ??
    p.price_retail ??
    p.retailPrice ??
    p.price ??
    0;
  return Math.max(0, Math.round(Number(sell) || 0));
}

function resolveProductPromoPrice(p: Product): number {
  const normal = resolveProductSellPrice(p);
  if (p.fashionPromo?.clearanceActive && p.fashionPromo.clearanceValue > 0) {
    if (p.fashionPromo.clearanceType === 'PERCENT') {
      return Math.max(100, Math.round((normal * (100 - p.fashionPromo.clearanceValue)) / 100));
    }
    return Math.max(100, normal - Math.round(p.fashionPromo.clearanceValue));
  }
  const member = Number(p.memberPrice ?? p.price_member ?? 0);
  if (member > 0 && member < normal) {
    return Math.round(member);
  }
  // Default promo suggestion: -10% rounded to nearest 100
  return Math.max(100, Math.floor((normal * 0.9) / 100) * 100);
}

function resolveProductBarcodeValue(p: Product): string {
  const raw = (p.barcode || p.sku || p.plu || p.id || '00000000').trim();
  return raw || '00000000';
}

function resolveProductUnitVariant(p: Product): string {
  const parts: string[] = [];
  if (p.size || p.variantSize) parts.push(String(p.size || p.variantSize));
  if (p.color || p.variantColor) parts.push(String(p.color || p.variantColor));
  const unit = (p.unit || p.packagingUnit || 'PCS').toUpperCase();
  parts.push(unit);
  return parts.filter(Boolean).join(' • ');
}

function formatDateShortId(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getDefaultPromoPeriod(): string {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return `${formatDateShortId(now)} - ${formatDateShortId(end)}`;
}

const ScannableCode128Svg: React.FC<{
  value: string;
  heightClass: string;
  textClass?: string;
}> = ({ value, heightClass, textClass = 'text-[7.5px]' }) => {
  const encoded = useMemo(() => encodeCode128B(value), [value]);
  return (
    <div className="flex flex-col items-center justify-center w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${encoded.totalModules} 32`}
        preserveAspectRatio="none"
        className={`w-full ${heightClass}`}
        style={{ shapeRendering: 'crispEdges' }}
        aria-label={`Barcode ${encoded.sanitizedValue}`}
      >
        <rect x={0} y={0} width={encoded.totalModules} height={32} fill="#ffffff" />
        {encoded.bars.map((b, i) => (
          <rect key={i} x={b.x} y={0} width={b.width} height={32} fill="#000000" />
        ))}
      </svg>
      <div
        className={`font-mono font-bold tracking-[0.14em] text-black leading-none mt-[1px] truncate max-w-full ${textClass}`}
      >
        {encoded.sanitizedValue}
      </div>
    </div>
  );
};

export const ShelfLabelPrintModal: React.FC<ShelfLabelPrintModalProps> = ({
  isOpen,
  onClose,
  products,
  initialSelectedProductIds = [],
  initialTemplate = 'STANDARD_SHELF',
  isLight: isLightProp,
}) => {
  const { businessProfile, theme, showToast } = useApp();
  const isLight = isLightProp ?? theme === 'light';

  const [template, setTemplate] = useState<ShelfLabelTemplateId>(initialTemplate);
  const [searchQuery, setSearchQuery] = useState('');
  const [promoPeriod, setPromoPeriod] = useState<string>(getDefaultPromoPeriod);
  const [priceUpdateDate, setPriceUpdateDate] = useState<string>(() => formatDateShortId(new Date()));
  const [queue, setQueue] = useState<LabelQueueEntry[]>([]);
  const [isPrinting, setIsPrinting] = useState(false);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    (products || []).forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  // Initialize queue whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setTemplate(initialTemplate);

    const uniqueIds = Array.from(new Set(initialSelectedProductIds.filter((id) => productMap.has(id))));
    if (uniqueIds.length > 0) {
      setQueue(
        uniqueIds.map((id) => {
          const p = productMap.get(id)!;
          return {
            productId: id,
            copies: 2,
            promoPrice: resolveProductPromoPrice(p),
          };
        })
      );
      return;
    }

    // If opened in PROMO_STRIKE mode with no explicit selection, auto-select promo/discounted items (or top 6)
    if (initialTemplate === 'PROMO_STRIKE') {
      const promoCandidates = (products || []).filter(
        (p) =>
          p.fashionPromo?.clearanceActive ||
          (Number(p.memberPrice ?? p.price_member ?? 0) > 0 &&
            Number(p.memberPrice ?? p.price_member ?? 0) < resolveProductSellPrice(p))
      );
      const fallbackList = (promoCandidates.length > 0 ? promoCandidates : products || []).slice(0, 6);
      setQueue(
        fallbackList.map((p) => ({
          productId: p.id,
          copies: 2,
          promoPrice: resolveProductPromoPrice(p),
        }))
      );
      return;
    }

    // Default: pre-select top 4 active products so preview is immediately rich and ready
    setQueue(
      (products || []).slice(0, 4).map((p) => ({
        productId: p.id,
        copies: 2,
        promoPrice: resolveProductPromoPrice(p),
      }))
    );
  }, [isOpen, initialSelectedProductIds, initialTemplate, productMap, products]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (products || [])
      .filter((p) => {
        if (!q) return true;
        return (
          (p.name || '').toLowerCase().includes(q) ||
          (p.barcode || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.id || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [products, searchQuery]);

  const queueMap = useMemo(() => {
    const map = new Map<string, LabelQueueEntry>();
    queue.forEach((entry) => map.set(entry.productId, entry));
    return map;
  }, [queue]);

  const activeTemplate = TEMPLATE_CONFIG[template];

  // Flatten queue into individual printable label items
  const expandedLabels = useMemo(() => {
    const result: Array<{ product: Product; promoPrice: number; copyIndex: number }> = [];
    queue.forEach((entry) => {
      const product = productMap.get(entry.productId);
      if (!product || entry.copies <= 0) return;
      const safeCopies = Math.min(200, Math.max(1, Math.round(entry.copies)));
      for (let i = 0; i < safeCopies; i++) {
        result.push({ product, promoPrice: entry.promoPrice, copyIndex: i });
      }
    });
    return result;
  }, [queue, productMap]);

  // Paginate expanded labels by A4 sheet capacity
  const pages = useMemo(() => {
    const perSheet = activeTemplate.perSheet;
    const chunks: Array<typeof expandedLabels> = [];
    for (let i = 0; i < expandedLabels.length; i += perSheet) {
      chunks.push(expandedLabels.slice(i, i + perSheet));
    }
    return chunks;
  }, [expandedLabels, activeTemplate.perSheet]);

  if (!isOpen) return null;

  const storeShortName = (
    businessProfile?.name ||
    businessProfile?.businessName ||
    'JACS RETAIL'
  )
    .trim()
    .toUpperCase();

  const toggleProductInQueue = (product: Product) => {
    setQueue((prev) => {
      if (prev.some((e) => e.productId === product.id)) {
        return prev.filter((e) => e.productId !== product.id);
      }
      return [
        ...prev,
        {
          productId: product.id,
          copies: 2,
          promoPrice: resolveProductPromoPrice(product),
        },
      ];
    });
  };

  const updateCopies = (productId: string, nextCopies: number) => {
    const clamped = Math.max(1, Math.min(200, Math.round(Number(nextCopies) || 1)));
    setQueue((prev) =>
      prev.map((e) => (e.productId === productId ? { ...e, copies: clamped } : e))
    );
  };

  const updatePromoPrice = (productId: string, nextPrice: number) => {
    const safePrice = Math.max(0, Math.round(Number(nextPrice) || 0));
    setQueue((prev) =>
      prev.map((e) => (e.productId === productId ? { ...e, promoPrice: safePrice } : e))
    );
  };

  const applyBulkPromoDiscount = (percentOff: number) => {
    setQueue((prev) =>
      prev.map((entry) => {
        const prod = productMap.get(entry.productId);
        if (!prod) return entry;
        const normal = resolveProductSellPrice(prod);
        const discounted = Math.max(100, Math.floor((normal * (100 - percentOff)) / 100 / 100) * 100);
        return { ...entry, promoPrice: discounted };
      })
    );
    showToast(`Harga promo semua produk terpilih diatur diskon ${percentOff}%.`, 'info');
  };

  const handleSelectAllFiltered = () => {
    const nextList = filteredCatalog.slice(0, 24).map((p) => {
      const existing = queueMap.get(p.id);
      return (
        existing || {
          productId: p.id,
          copies: 1,
          promoPrice: resolveProductPromoPrice(p),
        }
      );
    });
    setQueue(nextList);
  };

  const handlePrintLabels = () => {
    if (expandedLabels.length === 0) {
      showToast('Pilih minimal 1 produk terlebih dahulu sebelum mencetak label.', 'warning');
      return;
    }
    setIsPrinting(true);
    triggerScopedPrint('shelf-a4', () => {
      setIsPrinting(false);
    });
  };

  const renderSingleLabelCard = (
    product: Product,
    promoPrice: number,
    key: string
  ) => {
    const normalPrice = resolveProductSellPrice(product);
    const barcodeVal = resolveProductBarcodeValue(product);
    const unitVariant = resolveProductUnitVariant(product);

    if (template === 'STANDARD_SHELF') {
      return (
        <div
          key={key}
          className="jacs-label-card bg-white text-black border border-dashed border-slate-400 flex flex-col justify-between overflow-hidden box-border"
          style={{
            width: '60mm',
            height: '35mm',
            padding: '1.8mm 2.2mm',
          }}
        >
          {/* Top Row: Product Name + Unit */}
          <div className="flex items-start justify-between gap-1 leading-tight">
            <div className="font-extrabold text-[8.5px] uppercase text-black line-clamp-2 leading-[1.15]">
              {product.name}
            </div>
            <span className="shrink-0 px-1 py-[1px] bg-black text-white font-mono font-bold text-[6.5px] rounded-[2px] uppercase">
              {unitVariant}
            </span>
          </div>

          {/* Center: Bold Rupiah Price */}
          <div className="flex items-baseline justify-between border-y border-slate-300 py-[1mm] my-[0.5mm]">
            <span className="text-[7px] font-bold text-slate-700 uppercase">Rp</span>
            <span className="font-mono font-black text-[15px] leading-none tracking-tight text-black">
              {normalPrice.toLocaleString('id-ID')}
            </span>
          </div>

          {/* Bottom: Scannable CODE128 + Update Date */}
          <div className="flex items-end justify-between gap-1.5">
            <div className="flex-1 min-w-0">
              <ScannableCode128Svg value={barcodeVal} heightClass="h-[6.5mm]" textClass="text-[6.5px]" />
            </div>
            <div className="text-right shrink-0 leading-tight">
              <div className="text-[5.5px] font-bold text-slate-600 uppercase truncate max-w-[14mm]">
                {storeShortName}
              </div>
              <div className="text-[5.5px] font-mono text-slate-700">{priceUpdateDate}</div>
            </div>
          </div>
        </div>
      );
    }

    if (template === 'PROMO_STRIKE') {
      const effectivePromo = promoPrice > 0 && promoPrice < normalPrice ? promoPrice : normalPrice;
      const savingsPct =
        normalPrice > 0 && effectivePromo < normalPrice
          ? Math.round(((normalPrice - effectivePromo) / normalPrice) * 100)
          : 0;

      return (
        <div
          key={key}
          className="jacs-label-card bg-[#FEF08A] text-black border-2 border-[#DC2626] flex flex-col justify-between overflow-hidden box-border"
          style={{
            width: '70mm',
            height: '40mm',
            padding: '0',
          }}
        >
          {/* Red Promo Header Bar */}
          <div className="bg-[#DC2626] text-white px-2 py-[1mm] flex items-center justify-between gap-1">
            <span className="font-black text-[8.5px] tracking-wider uppercase">
              ★ PROMO HEMAT {savingsPct > 0 ? `-${savingsPct}%` : ''}
            </span>
            <span className="font-mono text-[6.5px] font-semibold bg-black/25 px-1 rounded">
              {unitVariant}
            </span>
          </div>

          {/* Body */}
          <div className="px-2 py-[1mm] flex-1 flex flex-col justify-between">
            <div className="font-extrabold text-[9px] uppercase leading-[1.15] text-black line-clamp-1">
              {product.name}
            </div>

            <div className="flex items-end justify-between gap-2 my-[0.5mm]">
              <div className="leading-none">
                <div className="text-[7px] font-bold text-[#991B1B] uppercase">Harga Normal</div>
                <div className="font-mono font-bold text-[10px] text-slate-700 line-through decoration-[#DC2626] decoration-2">
                  Rp {normalPrice.toLocaleString('id-ID')}
                </div>
              </div>
              <div className="text-right leading-none">
                <div className="text-[7px] font-black text-[#DC2626] uppercase">Harga Promo</div>
                <div className="font-mono font-black text-[17px] text-[#B91C1C] tracking-tight">
                  Rp {effectivePromo.toLocaleString('id-ID')}
                </div>
              </div>
            </div>

            {/* Footer: Barcode + Period */}
            <div className="flex items-end justify-between gap-2 pt-[0.5mm] border-t border-amber-500/70">
              <div className="w-[34mm] bg-white px-1 py-[0.5mm] rounded-[2px]">
                <ScannableCode128Svg value={barcodeVal} heightClass="h-[5.5mm]" textClass="text-[6px]" />
              </div>
              <div className="text-right leading-tight">
                <div className="text-[6px] font-bold text-black uppercase">Periode Promo:</div>
                <div className="text-[6.5px] font-mono font-bold text-[#991B1B]">
                  {promoPeriod}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // SMALL_BARCODE (40mm x 25mm — 40 labels per A4)
    return (
      <div
        key={key}
        className="jacs-label-card bg-white text-black border border-dashed border-slate-400 flex flex-col justify-between overflow-hidden box-border"
        style={{
          width: '40mm',
          height: '25mm',
          padding: '1.2mm 1.5mm',
        }}
      >
        <div className="font-bold text-[7px] uppercase text-black leading-[1.1] truncate">
          {product.name}
        </div>
        <div className="my-[0.3mm]">
          <ScannableCode128Svg value={barcodeVal} heightClass="h-[7.5mm]" textClass="text-[6px]" />
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 pt-[0.4mm] leading-none">
          <span className="text-[5.5px] font-mono text-slate-700 uppercase">
            {(product.unit || 'PCS').toUpperCase()}
          </span>
          <span className="font-mono font-black text-[9px] text-black">
            Rp {normalPrice.toLocaleString('id-ID')}
          </span>
        </div>
      </div>
    );
  };

  const renderA4Pages = (isPrintPortal: boolean) => (
    <div className={isPrintPortal ? '' : 'space-y-6'}>
      {pages.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">
          Belum ada produk dipilih. Centang produk di daftar kiri untuk melihat pratinjau label.
        </div>
      ) : (
        pages.map((pageItems, pageIdx) => (
          <div
            key={`page-${pageIdx}`}
            className={`jacs-label-page bg-white text-black ${
              isPrintPortal
                ? ''
                : 'p-4 rounded-xl border border-slate-300 shadow-lg mx-auto overflow-x-auto'
            }`}
          >
            {!isPrintPortal && (
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pb-2 mb-2 border-b border-slate-200">
                <span>
                  Halaman A4 #{pageIdx + 1} dari {pages.length} ({pageItems.length} / {activeTemplate.perSheet} label)
                </span>
                <span>{activeTemplate.sizeLabel}</span>
              </div>
            )}

            <div
              className="grid justify-center"
              style={{
                gridTemplateColumns: `repeat(${activeTemplate.cols}, ${activeTemplate.widthMm}mm)`,
                gap: template === 'SMALL_BARCODE' ? '2mm' : template === 'PROMO_STRIKE' ? '4mm' : '3mm',
              }}
            >
              {pageItems.map((item, idx) =>
                renderSingleLabelCard(
                  item.product,
                  item.promoPrice,
                  `p${pageIdx}-${item.product.id}-${item.copyIndex}-${idx}`
                )
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );

  const printPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <div id="jacs-shelf-label-print-portal" className="jacs-print-only-portal">
            {renderA4Pages(true)}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {printPortal}
      <div
        className="fixed inset-0 z-[92] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in duration-150"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-7xl h-[93vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${
            isLight
              ? 'bg-white border-slate-300 text-slate-900'
              : 'bg-[#161b22] border-cyan-500/40 text-slate-100'
          }`}
        >
          {/* Header */}
          <div
            className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0d1117] border-slate-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-500 flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-bold">
                    Cetak Label Harga Rak &amp; Barcode Produk (A4 / Stiker)
                  </h2>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-500 border border-cyan-500/30">
                    ISO CODE128B
                  </span>
                </div>
                <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {queue.length} SKU dipilih · {expandedLabels.length} total label · {pages.length} lembar A4 siap potong
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                id="btn-print-shelf-labels-a4"
                onClick={handlePrintLabels}
                disabled={expandedLabels.length === 0 || isPrinting}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer transition active:scale-95"
              >
                <Printer className="w-4 h-4" />
                <span>
                  {isPrinting
                    ? 'Menyiapkan Cetak...'
                    : `Cetak / Simpan PDF (${expandedLabels.length} Label)`}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className={`p-2 rounded-xl border transition cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-600'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                }`}
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Template Selector Strip */}
          <div
            className={`px-5 py-3 border-b grid grid-cols-1 md:grid-cols-3 gap-2.5 shrink-0 ${
              isLight ? 'bg-slate-100/70 border-slate-200' : 'bg-[#0d1117]/70 border-slate-800'
            }`}
          >
            {(Object.keys(TEMPLATE_CONFIG) as ShelfLabelTemplateId[]).map((tplKey) => {
              const tpl = TEMPLATE_CONFIG[tplKey];
              const active = template === tplKey;
              return (
                <button
                  key={tplKey}
                  type="button"
                  id={`btn-shelf-template-${tplKey.toLowerCase()}`}
                  onClick={() => setTemplate(tplKey)}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? tplKey === 'PROMO_STRIKE'
                        ? 'bg-amber-500/20 border-amber-500 shadow-sm'
                        : 'bg-cyan-500/15 border-cyan-500 shadow-sm'
                      : isLight
                        ? 'bg-white border-slate-200 hover:border-slate-400'
                        : 'bg-[#161b22] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs flex items-center gap-1.5">
                      {tplKey === 'PROMO_STRIKE' ? (
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      ) : tplKey === 'SMALL_BARCODE' ? (
                        <Barcode className="w-3.5 h-3.5 text-cyan-500" />
                      ) : (
                        <Tag className="w-3.5 h-3.5 text-emerald-500" />
                      )}
                      <span>{tpl.title}</span>
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-cyan-500">
                      {tpl.sizeLabel}
                    </span>
                  </div>
                  <p className={`text-[10px] mt-1 leading-snug ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    {tpl.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Main Workspace: Left Queue & Picker | Right Live A4 Preview */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[410px_1fr] overflow-hidden">
            {/* Left Sidebar: Product Picker + Copy Counter */}
            <div
              className={`border-r flex flex-col min-h-0 overflow-hidden ${
                isLight ? 'border-slate-200 bg-slate-50/60' : 'border-slate-800 bg-[#0d1117]/60'
              }`}
            >
              {/* Promo / Date Metadata Controls */}
              <div
                className={`p-3 border-b space-y-2 shrink-0 ${
                  isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-[#161b22]'
                }`}
              >
                {template === 'PROMO_STRIKE' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-bold text-amber-500">
                        Periode Promo Tercetak:
                      </label>
                      <div className="flex items-center gap-1">
                        {[10, 15, 20, 30].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => applyBulkPromoDiscount(pct)}
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border border-rose-500/30 cursor-pointer"
                            title={`Terapkan diskon ${pct}% ke semua produk antrean`}
                          >
                            -{pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={promoPeriod}
                      onChange={(e) => setPromoPeriod(e.target.value)}
                      placeholder="Contoh: 01/11/2026 - 30/11/2026"
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900'
                          : 'bg-[#0d1117] border-slate-700 text-white'
                      }`}
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold">Tanggal Update Harga:</label>
                    <input
                      type="text"
                      value={priceUpdateDate}
                      onChange={(e) => setPriceUpdateDate(e.target.value)}
                      className={`w-36 px-2.5 py-1 rounded-lg border text-xs font-mono text-right ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900'
                          : 'bg-[#0d1117] border-slate-700 text-white'
                      }`}
                    />
                  </div>
                )}
              </div>

              {/* Selected Queue List with Copy Steppers */}
              <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2 max-h-[42%] overflow-y-auto shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-500">
                    Antrean Cetak ({queue.length} SKU · {expandedLabels.length} Copy)
                  </span>
                  {queue.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setQueue([])}
                      className="text-[10px] text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Kosongkan</span>
                    </button>
                  )}
                </div>

                {queue.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic py-2">
                    Belum ada produk di antrean. Pilih produk dari katalog di bawah.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {queue.map((entry) => {
                      const prod = productMap.get(entry.productId);
                      if (!prod) return null;
                      const normalPrice = resolveProductSellPrice(prod);
                      return (
                        <div
                          key={entry.productId}
                          className={`p-2 rounded-xl border text-xs space-y-1.5 ${
                            isLight
                              ? 'bg-white border-slate-200'
                              : 'bg-[#161b22] border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{prod.name}</div>
                              <div className="text-[10px] font-mono text-slate-400">
                                {resolveProductBarcodeValue(prod)} · Rp {normalPrice.toLocaleString('id-ID')}
                              </div>
                            </div>

                            {/* Copy Stepper */}
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => updateCopies(entry.productId, entry.copies - 1)}
                                className="w-6 h-6 rounded-md border border-slate-400/40 flex items-center justify-center hover:bg-slate-500/20 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={200}
                                value={entry.copies}
                                onChange={(e) => updateCopies(entry.productId, Number(e.target.value))}
                                className={`w-11 text-center font-mono font-bold text-xs py-0.5 rounded border ${
                                  isLight
                                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                                    : 'bg-[#0d1117] border-slate-700 text-white'
                                }`}
                                aria-label={`Jumlah copy ${prod.name}`}
                              />
                              <button
                                type="button"
                                onClick={() => updateCopies(entry.productId, entry.copies + 1)}
                                className="w-6 h-6 rounded-md border border-slate-400/40 flex items-center justify-center hover:bg-slate-500/20 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleProductInQueue(prod)}
                                className="p-1 text-rose-500 hover:bg-rose-500/15 rounded cursor-pointer ml-0.5"
                                title="Hapus dari antrean"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {template === 'PROMO_STRIKE' && (
                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                              <span className="text-[10px] font-semibold text-amber-500">
                                Harga Promo (Rp):
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={100}
                                value={entry.promoPrice}
                                onChange={(e) =>
                                  updatePromoPrice(entry.productId, Number(e.target.value))
                                }
                                className={`w-28 px-2 py-0.5 rounded border font-mono text-xs text-right font-bold ${
                                  isLight
                                    ? 'bg-amber-50 border-amber-300 text-rose-700'
                                    : 'bg-[#0d1117] border-amber-500/40 text-amber-300'
                                }`}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Catalog Picker */}
              <div className="flex-1 min-h-0 flex flex-col p-3 overflow-hidden">
                <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Tambah Produk dari Katalog
                  </span>
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="text-[10px] font-semibold text-cyan-500 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <CheckSquare className="w-3 h-3" />
                    <span>Pilih 24 Teratas</span>
                  </button>
                </div>

                <div className="relative mb-2 shrink-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama produk, barcode, atau SKU..."
                    className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900'
                        : 'bg-[#161b22] border-slate-700 text-white'
                    }`}
                  />
                </div>

                <div className="flex-1 overflow-y-auto space-y-1 pr-1">
                  {filteredCatalog.map((p) => {
                    const isSelected = queueMap.has(p.id);
                    const price = resolveProductSellPrice(p);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleProductInQueue(p)}
                        className={`w-full px-2.5 py-2 rounded-lg border text-left flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
                          isSelected
                            ? 'bg-cyan-500/15 border-cyan-500/50'
                            : isLight
                              ? 'bg-white hover:bg-slate-100 border-slate-200'
                              : 'bg-[#161b22] hover:bg-slate-800 border-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-medium truncate">{p.name}</div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {resolveProductBarcodeValue(p)} · {resolveProductUnitVariant(p)}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-[11px] text-emerald-500">
                            Rp {price.toLocaleString('id-ID')}
                          </div>
                          <div className="text-[9px] font-bold text-cyan-500">
                            {isSelected ? '✓ Terpilih' : '+ Tambah'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Pane: WYSIWYG A4 Print Sheet Preview */}
            <div
              className={`overflow-y-auto p-4 sm:p-5 ${
                isLight ? 'bg-slate-200/80' : 'bg-[#090d13]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
                <div className="font-semibold flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-cyan-500" />
                  <span>Pratinjau Lembar Cetak A4 ({activeTemplate.title})</span>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Tip: Aktifkan &ldquo;Background graphics&rdquo; di dialog print untuk warna promo penuh
                </span>
              </div>
              {renderA4Pages(false)}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ShelfLabelPrintModal;
