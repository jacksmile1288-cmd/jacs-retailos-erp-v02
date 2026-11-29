import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Printer,
  Copy,
  ExternalLink,
  Search,
  RefreshCw,
  Tag,
  MessageSquare,
  ShieldCheck,
  Loader2,
  Check,
  Package,
  Clock,
  Receipt,
} from 'lucide-react';
import {
  applyAiPromoItemToPos,
  GeneratedAiPromoBundle,
  GeneratedPromoItemPlan,
  generateAiPromoPlan,
  PROMO_STYLE_OPTIONS,
  PromoCandidateItem,
  PromoStyleId,
  printShelfTalkerCards,
  scanPromoCandidates,
} from '../../services/aiPromoGeneratorService';
import { getAiActiveStatusBadgeLabel } from '../../services/geminiByokService';

interface AiPromoGeneratorPanelProps {
  isLight: boolean;
  onPromoApplied?: () => void;
}

type CandidateFilter = 'ALL' | 'NEAR_EXPIRED' | 'OVERSTOCK';
type RightPreviewTab = 'shelf' | 'whatsapp';

function formatRp(value: number): string {
  return `Rp ${Math.round(value).toLocaleString('id-ID')}`;
}

export const AiPromoGeneratorPanel: React.FC<AiPromoGeneratorPanelProps> = ({
  isLight,
  onPromoApplied,
}) => {
  const {
    products,
    transactions,
    businessProfile,
    businessDomainConfig,
    addPromotion,
    showToast,
    addAuditLog,
  } = useApp();

  const [candidateFilter, setCandidateFilter] = useState<CandidateFilter>('ALL');
  const [includeAllActive, setIncludeAllActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [promoStyle, setPromoStyle] = useState<PromoStyleId>('CUCI_GUDANG');
  const [rightTab, setRightTab] = useState<RightPreviewTab>('shelf');

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedBundle, setGeneratedBundle] = useState<GeneratedAiPromoBundle | null>(null);
  const [waDraftText, setWaDraftText] = useState('');
  const [isEditingWa, setIsEditingWa] = useState(false);
  const [appliedProductIds, setAppliedProductIds] = useState<Record<string, string>>({});
  const [copiedWa, setCopiedWa] = useState(false);
  const [aiStatusBadge, setAiStatusBadge] = useState(() => getAiActiveStatusBadgeLabel());

  useEffect(() => {
    const refreshBadge = () => setAiStatusBadge(getAiActiveStatusBadgeLabel());
    window.addEventListener('jacs_gemini_key_updated', refreshBadge);
    return () => window.removeEventListener('jacs_gemini_key_updated', refreshBadge);
  }, []);

  const storeName = useMemo(() => {
    const custom = businessProfile?.name?.trim();
    return custom || 'JacS RetailOS Store';
  }, [businessProfile?.name]);

  const allCandidates = useMemo(
    () => scanPromoCandidates(products || [], transactions || [], includeAllActive),
    [products, transactions, includeAllActive]
  );

  // Auto-enable "Tampilkan Semua Stok Aktif" if strict near-expired/overstock scan yields 0
  useEffect(() => {
    if (!includeAllActive && allCandidates.length === 0 && (products || []).length > 0) {
      setIncludeAllActive(true);
    }
  }, [allCandidates.length, includeAllActive, products]);

  const nearExpiredCount = useMemo(
    () => allCandidates.filter((c) => c.reason === 'NEAR_EXPIRED' || c.reason === 'BOTH').length,
    [allCandidates]
  );
  const overstockCount = useMemo(
    () => allCandidates.filter((c) => c.reason === 'OVERSTOCK' || c.reason === 'BOTH').length,
    [allCandidates]
  );

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCandidates.filter((c) => {
      if (
        candidateFilter === 'NEAR_EXPIRED' &&
        c.reason !== 'NEAR_EXPIRED' &&
        c.reason !== 'BOTH'
      ) {
        return false;
      }
      if (
        candidateFilter === 'OVERSTOCK' &&
        c.reason !== 'OVERSTOCK' &&
        c.reason !== 'BOTH'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.sku.toLowerCase().includes(q) ||
        c.variantUnit.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [allCandidates, candidateFilter, searchQuery]);

  const selectedCandidates = useMemo(() => {
    const idSet = new Set(selectedIds);
    return allCandidates.filter((c) => idSet.has(c.productId));
  }, [allCandidates, selectedIds]);

  const toggleSelect = (productId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleSelectTop3 = () => {
    const top = filteredCandidates.slice(0, 3).map((c) => c.productId);
    setSelectedIds(top);
  };

  const handleToggleSelectAllVisible = () => {
    const visibleIds = filteredCandidates.slice(0, 8).map((c) => c.productId);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...visibleIds])).slice(0, 8));
    }
  };

  const handleGeneratePromo = async () => {
    if (selectedCandidates.length === 0) {
      showToast('Pilih minimal 1 produk kandidat di tabel sebelah kiri.', 'warning');
      return;
    }
    if (selectedCandidates.length > 8) {
      showToast('Pilih maksimal 8 produk dalam sekali generasi AI agar hasil tetap tajam.', 'warning');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const result = await generateAiPromoPlan({
        selectedCandidates,
        style: promoStyle,
        storeName,
      });
      setGeneratedBundle(result);
      setWaDraftText(result.whatsappBroadcastText);
      setIsEditingWa(false);
      setAppliedProductIds({});
      showToast(
        `Promo AI berhasil dibuat oleh ${result.providerDisplayName}${
          result.usedFailover ? ' (Auto-Failover)' : ''
        } dalam ${result.latencyMs} ms.`,
        'success'
      );
    } catch (err: any) {
      const message = err?.message || 'Gagal menghasilkan strategi promo AI.';
      setErrorMsg(message);
      showToast(message, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplySingleToPos = (item: GeneratedPromoItemPlan) => {
    if (!generatedBundle) return;
    if (appliedProductIds[item.productId]) {
      showToast(`Promo untuk ${item.productName} sudah aktif di kasir POS.`, 'info');
      return;
    }

    const { promoCode } = applyAiPromoItemToPos({
      item,
      bundle: generatedBundle,
      domainConfig: businessDomainConfig,
      addPromotion,
    });

    setAppliedProductIds((prev) => ({ ...prev, [item.productId]: promoCode }));
    addAuditLog(
      'CREATE',
      `Aktifkan AI Promo POS [${promoCode}]: ${item.productName} -> ${formatRp(item.promoPrice)} (${item.recommendedDiscountPercent}%)`
    );
    showToast(
      `Promo "${item.productName}" (${promoCode}) langsung aktif di Modul Promo & Kasir POS.`,
      'success'
    );
    onPromoApplied?.();
  };

  const handleApplyAllToPos = () => {
    if (!generatedBundle) return;
    let newlyApplied = 0;
    const nextApplied = { ...appliedProductIds };

    for (const item of generatedBundle.items) {
      if (nextApplied[item.productId]) continue;
      const { promoCode } = applyAiPromoItemToPos({
        item,
        bundle: generatedBundle,
        domainConfig: businessDomainConfig,
        addPromotion,
      });
      nextApplied[item.productId] = promoCode;
      newlyApplied += 1;
    }

    setAppliedProductIds(nextApplied);
    if (newlyApplied > 0) {
      addAuditLog(
        'CREATE',
        `Aktifkan ${newlyApplied} promo hasil AI Promo & Clearance Generator (${generatedBundle.styleLabel})`
      );
      showToast(
        `${newlyApplied} promo berhasil diaktifkan langsung ke Modul Promo & Kasir POS.`,
        'success'
      );
      onPromoApplied?.();
    } else {
      showToast('Seluruh produk pada hasil AI ini sudah aktif di kasir POS.', 'info');
    }
  };

  const handleCopyWa = async () => {
    if (!waDraftText.trim()) return;
    try {
      await navigator.clipboard.writeText(waDraftText);
      setCopiedWa(true);
      showToast('Teks Broadcast WhatsApp berhasil disalin ke clipboard.', 'success');
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      showToast('Gagal menyalin otomatis. Silakan salin manual dari mode edit.', 'warning');
    }
  };

  const handlePrintShelf = (mode: 'A4_PDF' | 'THERMAL_58') => {
    if (!generatedBundle || generatedBundle.items.length === 0) return;
    printShelfTalkerCards({
      items: generatedBundle.items,
      bundle: generatedBundle,
      storeName,
      mode,
    });
    showToast(
      mode === 'THERMAL_58'
        ? 'Dialog cetak Label Thermal 58mm dibuka.'
        : 'Dialog cetak Label Rak (PDF/A4) dibuka.',
      'info'
    );
  };

  const panelSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#11161d] border-slate-800 text-slate-100';

  const subtleSurface = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-[#0d1117] border-slate-800';

  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const waShareHref = `https://wa.me/?text=${encodeURIComponent(waDraftText || '')}`;

  const renderUrgencyLabel = (cand: PromoCandidateItem) => {
    if (cand.expiryUrgency === 'CRITICAL_H7') {
      return (
        <span className="font-mono text-[10px] font-bold text-rose-600 dark:text-rose-400">
          H-{cand.daysToExpiry} KRITIS
        </span>
      );
    }
    if (cand.expiryUrgency === 'HIGH_H14') {
      return (
        <span className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400">
          H-{cand.daysToExpiry} PRIORITAS
        </span>
      );
    }
    if (cand.expiryUrgency === 'MEDIUM_H30') {
      return (
        <span className="font-mono text-[10px] font-semibold text-amber-600 dark:text-amber-300">
          Exp {cand.daysToExpiry} hr
        </span>
      );
    }
    if (cand.reason === 'OVERSTOCK') {
      return (
        <span className="font-mono text-[10px] font-semibold text-sky-600 dark:text-sky-400">
          Overstock
        </span>
      );
    }
    return <span className={`font-mono text-[10px] ${mutedText}`}>Stok Aktif</span>;
  };

  return (
    <div className="font-sans space-y-4">
      {/* TOP HEADER & STYLE CONTROL BAR */}
      <div className={`rounded-xl border p-4 ${panelSurface}`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-500 shrink-0" />
              <h2 className="text-base font-bold tracking-tight">
                AI Promo &amp; Clearance Generator
              </h2>
              <span className={`text-[11px] font-mono ${mutedText}`}>
                · {aiStatusBadge.label}
              </span>
            </div>
            <p className={`text-xs mt-1 ${mutedText}`}>
              Deteksi otomatis produk mendekati expired (&lt;30 hari) &amp; stok menumpuk, lalu susun
              skema diskon aman di atas HPP, Label Rak siap cetak, dan Broadcast WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleGeneratePromo}
              disabled={isGenerating || selectedCandidates.length === 0}
              className="px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white transition cursor-pointer whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Menyusun Promo AI...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate Promo AI ({selectedCandidates.length} Produk)
                </>
              )}
            </button>
          </div>
        </div>

        {/* Promo Style Selector Row */}
        <div
          className={`mt-3.5 pt-3.5 border-t flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[11px] font-semibold mr-1 ${mutedText}`}>Gaya Promo:</span>
            {PROMO_STYLE_OPTIONS.map((opt) => {
              const active = promoStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPromoStyle(opt.id)}
                  title={opt.shortDesc}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                    active
                      ? isLight
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                      : isLight
                      ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className={`text-[11px] flex items-center gap-1.5 ${mutedText}`}>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Proteksi Margin HPP Aktif (Harga promo dikunci minimal +3% di atas modal)</span>
          </div>
        </div>
      </div>

      {/* 2-COLUMN WORKSPACE: LEFT = CANDIDATE SCANNER, RIGHT = AI OUTPUT & PREVIEW */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN (7/12): REAL-TIME INVENTORY CANDIDATE TABLE */}
        <div className={`xl:col-span-7 rounded-xl border overflow-hidden ${panelSurface}`}>
          <div
            className={`px-4 py-3 border-b space-y-2.5 ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800 bg-[#0d1117]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-cyan-500" />
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  Deteksi Otomatis Kandidat Barang Promo
                </h3>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={handleSelectTop3}
                  className={`font-semibold cursor-pointer hover:underline ${
                    isLight ? 'text-cyan-700' : 'text-cyan-400'
                  }`}
                >
                  Pilih Top 3 Prioritas
                </button>
                <span className={mutedText}>·</span>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className={`font-medium cursor-pointer hover:underline ${mutedText}`}
                >
                  Reset ({selectedIds.length})
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'ALL', label: `Semua (${allCandidates.length})` },
                    { id: 'NEAR_EXPIRED', label: `Near-Expired (${nearExpiredCount})` },
                    { id: 'OVERSTOCK', label: `Overstock (${overstockCount})` },
                  ] as const
                ).map((tab) => {
                  const active = candidateFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCandidateFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                        active
                          ? isLight
                            ? 'bg-slate-900 text-white'
                            : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : isLight
                          ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                          : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}

                <label className={`ml-1.5 inline-flex items-center gap-1.5 text-[11px] cursor-pointer ${mutedText}`}>
                  <input
                    type="checkbox"
                    checked={includeAllActive}
                    onChange={(e) => setIncludeAllActive(e.target.checked)}
                    className="rounded border-slate-400 accent-cyan-600"
                  />
                  <span>Semua Stok Aktif</span>
                </label>
              </div>

              <div className="relative w-full sm:w-48">
                <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedText}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari produk / SKU..."
                  className={`w-full pl-8 pr-2.5 py-1 rounded-md text-xs border outline-none ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-900 focus:border-cyan-500'
                      : 'bg-[#11161d] border-slate-700 text-slate-100 focus:border-cyan-500'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
            {filteredCandidates.length === 0 ? (
              <div className="py-12 px-6 text-center">
                <p className="text-sm font-semibold">Tidak ada kandidat produk yang cocok.</p>
                <p className={`text-xs mt-1 ${mutedText}`}>
                  Aktifkan opsi &ldquo;Semua Stok Aktif&rdquo; untuk memilih produk inventaris lain
                  secara manual.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead
                  className={`sticky top-0 z-10 text-[10px] font-semibold uppercase tracking-wider border-b ${
                    isLight
                      ? 'bg-slate-50 text-slate-500 border-slate-200'
                      : 'bg-[#161c24] text-slate-400 border-slate-800'
                  }`}
                >
                  <tr>
                    <th className="py-2.5 px-3 w-9">
                      <input
                        type="checkbox"
                        checked={
                          filteredCandidates.length > 0 &&
                          filteredCandidates
                            .slice(0, 8)
                            .every((c) => selectedIds.includes(c.productId))
                        }
                        onChange={handleToggleSelectAllVisible}
                        title="Pilih hingga 8 produk teratas"
                        className="rounded accent-cyan-600 cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 px-2">Produk &amp; Varian</th>
                    <th className="py-2.5 px-2 text-right">Stok</th>
                    <th className="py-2.5 px-2 text-right">Sisa Exp</th>
                    <th className="py-2.5 px-2 text-right">HPP</th>
                    <th className="py-2.5 px-3 text-right">Harga Normal</th>
                  </tr>
                </thead>
                <tbody className={`divide-y text-xs ${isLight ? 'divide-slate-100' : 'divide-slate-800/70'}`}>
                  {filteredCandidates.map((cand) => {
                    const isChecked = selectedIds.includes(cand.productId);
                    return (
                      <tr
                        key={cand.productId}
                        onClick={() => toggleSelect(cand.productId)}
                        className={`cursor-pointer transition-colors ${
                          isChecked
                            ? isLight
                              ? 'bg-cyan-50/70'
                              : 'bg-cyan-500/10'
                            : isLight
                            ? 'hover:bg-slate-50'
                            : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <td
                          className="py-2.5 px-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelect(cand.productId)}
                            className="rounded accent-cyan-600 cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-semibold leading-snug">{cand.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]">
                            <span className={mutedText}>{cand.variantUnit}</span>
                            <span className={mutedText}>·</span>
                            {renderUrgencyLabel(cand)}
                            {cand.maxSafeDiscountPercent > 0 && (
                              <>
                                <span className={mutedText}>·</span>
                                <span className={`font-mono text-[10px] ${mutedText}`}>
                                  Maks disc {cand.maxSafeDiscountPercent}%
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold">{cand.stock}</div>
                          <div className={`text-[10px] ${mutedText}`}>
                            30h: {cand.soldLast30Days} terjual
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {cand.daysToExpiry !== null ? (
                            <span
                              className={`font-semibold ${
                                cand.daysToExpiry <= 7
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : cand.daysToExpiry <= 14
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : cand.daysToExpiry <= 30
                                  ? 'text-amber-500'
                                  : mutedText
                              }`}
                            >
                              {cand.daysToExpiry} hr
                            </span>
                          ) : (
                            <span className={mutedText}>—</span>
                          )}
                        </td>
                        <td className={`py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap ${mutedText}`}>
                          {formatRp(cand.hpp)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                          {formatRp(cand.normalPrice)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5/12): INTERACTIVE SHELF-TALKER & WHATSAPP PREVIEW */}
        <div className={`xl:col-span-5 rounded-xl border overflow-hidden ${panelSurface}`}>
          {/* Right Header Switcher */}
          <div
            className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
              isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800 bg-[#0d1117]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRightTab('shelf')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  rightTab === 'shelf'
                    ? isLight
                      ? 'bg-slate-900 text-white'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : isLight
                    ? 'text-slate-600 hover:bg-slate-200/70'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                Label Rak &amp; Harga
              </button>
              <button
                type="button"
                onClick={() => setRightTab('whatsapp')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  rightTab === 'whatsapp'
                    ? isLight
                      ? 'bg-emerald-700 text-white'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : isLight
                    ? 'text-slate-600 hover:bg-slate-200/70'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Broadcast WhatsApp
              </button>
            </div>

            {generatedBundle && (
              <button
                type="button"
                onClick={handleApplyAllToPos}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer whitespace-nowrap"
              >
                Terapkan Semua ke POS
              </button>
            )}
          </div>

          <div className="p-4 max-h-[530px] overflow-y-auto space-y-3.5">
            {/* Error Banner */}
            {errorMsg && (
              <div
                className={`rounded-lg border p-3 text-xs flex items-start gap-2.5 ${
                  isLight
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Generasi AI Gagal</div>
                  <p className="mt-0.5 leading-relaxed">{errorMsg}</p>
                </div>
              </div>
            )}

            {/* Empty / Loading State */}
            {!generatedBundle ? (
              <div className="py-12 px-4 text-center space-y-2">
                {isGenerating ? (
                  <>
                    <Loader2 className="w-7 h-7 text-cyan-500 animate-spin mx-auto" />
                    <p className="text-sm font-semibold">
                      AI Engine sedang menghitung margin aman &amp; menyusun materi promo...
                    </p>
                    <p className={`text-xs ${mutedText}`}>
                      Menggunakan {aiStatusBadge.label}
                    </p>
                  </>
                ) : (
                  <>
                    <Sparkles className={`w-7 h-7 mx-auto ${mutedText}`} />
                    <p className="text-sm font-semibold">
                      Belum Ada Draf Promo AI
                    </p>
                    <p className={`text-xs max-w-xs mx-auto leading-relaxed ${mutedText}`}>
                      Centang 1–8 produk kandidat di kolom kiri, pilih gaya promo di atas, lalu klik{' '}
                      <strong>Generate Promo AI</strong> untuk menghasilkan harga diskon aman HPP,
                      Label Rak siap cetak, dan teks Broadcast WhatsApp.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <>
                {/* Provider & Period Info Line */}
                <div
                  className={`rounded-lg border px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 ${subtleSurface}`}
                >
                  <div className="flex items-center gap-1.5 font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>
                      {generatedBundle.providerDisplayName} ({generatedBundle.modelUsed})
                      {generatedBundle.usedFailover ? ' · Auto-Failover' : ''}
                    </span>
                  </div>
                  <div className={`flex items-center gap-1 font-mono ${mutedText}`}>
                    <Clock className="w-3 h-3" />
                    <span>{generatedBundle.validityLabel}</span>
                  </div>
                </div>

                {/* RIGHT TAB 1: SHELF-TALKER & SAFE PRICING */}
                {rightTab === 'shelf' && (
                  <div className="space-y-3">
                    {/* Print Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                        Preview Label Rak ({generatedBundle.items.length} Kartu)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePrintShelf('A4_PDF')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 border transition cursor-pointer ${
                            isLight
                              ? 'border-slate-300 text-slate-700 hover:bg-slate-50'
                              : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Cetak PDF/A4
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintShelf('THERMAL_58')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 border transition cursor-pointer ${
                            isLight
                              ? 'border-slate-300 text-slate-700 hover:bg-slate-50'
                              : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          Thermal 58mm
                        </button>
                      </div>
                    </div>

                    {/* Shelf-Talker Cards */}
                    {generatedBundle.items.map((item) => {
                      const appliedCode = appliedProductIds[item.productId];
                      return (
                        <div
                          key={item.productId}
                          className={`rounded-xl border overflow-hidden ${
                            isLight ? 'border-slate-300 bg-white' : 'border-slate-700 bg-[#0d1117]'
                          }`}
                        >
                          {/* Shelf-Talker Top Banner */}
                          <div className="bg-slate-900 text-white px-3.5 py-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider truncate">
                              {item.shelfHeadline}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-[10px] font-extrabold shrink-0">
                              {item.shelfBadge}
                            </span>
                          </div>

                          {/* Shelf-Talker Body */}
                          <div className="p-3.5 space-y-2.5">
                            <div>
                              <div className="text-sm font-bold leading-snug">{item.productName}</div>
                              <div className={`text-[11px] mt-0.5 ${mutedText}`}>
                                {item.variantUnit} · SKU {item.sku} · Stok {item.stock}
                              </div>
                            </div>

                            {/* Price Block */}
                            <div className="flex items-end justify-between gap-2">
                              <div>
                                <div className={`text-xs font-mono line-through ${mutedText}`}>
                                  {formatRp(item.normalPrice)}
                                </div>
                                <div className="text-2xl font-black font-mono tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
                                  {formatRp(item.promoPrice)}
                                </div>
                              </div>
                              <div className="text-right font-mono tabular-nums text-[11px]">
                                <div className="font-bold text-rose-600 dark:text-rose-400">
                                  Hemat {formatRp(item.savingsRp)} ({item.recommendedDiscountPercent}%)
                                </div>
                                <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  Margin Aman +{formatRp(item.marginRp)} ({item.marginPercent}%)
                                </div>
                              </div>
                            </div>

                            <div className={`text-[11px] leading-relaxed ${mutedText}`}>
                              <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>
                                {item.mechanicSummary}
                              </strong>{' '}
                              — {item.rationale}
                            </div>

                            {/* Footer: Validity + Apply to POS */}
                            <div
                              className={`pt-2.5 border-t flex items-center justify-between gap-2 ${
                                isLight ? 'border-slate-200' : 'border-slate-800'
                              }`}
                            >
                              <span className={`text-[10px] font-mono ${mutedText}`}>
                                Berlaku {generatedBundle.validityLabel}
                              </span>

                              {appliedCode ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 font-mono">
                                  <Check className="w-3.5 h-3.5" />
                                  Aktif di POS ({appliedCode})
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleApplySingleToPos(item)}
                                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition cursor-pointer whitespace-nowrap"
                                >
                                  Terapkan ke Modul Promo POS
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* RIGHT TAB 2: WHATSAPP BROADCAST BUBBLE PREVIEW */}
                {rightTab === 'whatsapp' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                        Preview Bubble Chat WhatsApp
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditingWa((v) => !v)}
                        className={`text-[11px] font-semibold cursor-pointer hover:underline ${
                          isLight ? 'text-cyan-700' : 'text-cyan-400'
                        }`}
                      >
                        {isEditingWa ? 'Selesai Edit' : 'Edit Teks WA'}
                      </button>
                    </div>

                    {/* WhatsApp Chat Surface */}
                    <div
                      className={`rounded-xl border p-3.5 ${
                        isLight
                          ? 'bg-[#efeae2] border-slate-300'
                          : 'bg-[#0b141a] border-slate-800'
                      }`}
                    >
                      <div className="flex justify-end">
                        <div
                          className={`max-w-[94%] rounded-xl rounded-tr-none px-3.5 py-2.5 shadow-sm text-xs leading-relaxed ${
                            isLight
                              ? 'bg-[#d9fdd3] text-slate-900'
                              : 'bg-[#005c4b] text-slate-100'
                          }`}
                        >
                          <div className="text-[10px] font-bold opacity-80 mb-1">
                            {storeName} · Broadcast Resmi
                          </div>
                          {isEditingWa ? (
                            <textarea
                              value={waDraftText}
                              onChange={(e) => setWaDraftText(e.target.value)}
                              rows={10}
                              className={`w-full rounded-lg p-2 text-xs font-sans border outline-none ${
                                isLight
                                  ? 'bg-white border-emerald-400 text-slate-900'
                                  : 'bg-[#0b141a] border-emerald-500/50 text-slate-100'
                              }`}
                            />
                          ) : (
                            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed m-0">
                              {waDraftText}
                            </pre>
                          )}
                          <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] opacity-75 font-mono">
                            <span>
                              {new Date().toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            <span>✓✓</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* WhatsApp Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyWa}
                        className={`flex-1 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                            : 'bg-slate-900 border-slate-700 text-slate-100 hover:bg-slate-800'
                        }`}
                      >
                        {copiedWa ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            Teks WA Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Salin Teks WA
                          </>
                        )}
                      </button>

                      <a
                        href={waShareHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white transition whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Buka WhatsApp Web
                      </a>
                    </div>

                    {/* Quick Re-Generate Button */}
                    <button
                      type="button"
                      onClick={handleGeneratePromo}
                      disabled={isGenerating}
                      className={`w-full px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                        isLight
                          ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          : 'border-slate-800 text-slate-400 hover:text-white hover:bg-slate-900'
                      }`}
                    >
                      <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} />
                      Buat Ulang Variasi Copywriting AI
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
