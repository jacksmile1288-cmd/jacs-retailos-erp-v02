import React, { useState, useMemo } from 'react';
import {
  Layers,
  Tag,
  Search,
  Plus,
  Percent,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Calculator,
  X,
  TrendingUp,
  Send,
  Gift,
  Boxes,
  DollarSign,
  Sliders,
  Check,
  XCircle,
  Eye,
  Filter,
  Sparkles,
  Calendar,
  Printer,
  Download,
  MessageCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  usePureB2b,
  formatIDR,
  calcMarginPct,
  hasBelowFloor,
  B2bPriceTier,
  PromoMechanism,
  PromoStatus,
  TradePromoScheme,
  B2bPriceMatrixItem,
  TierPrices,
} from '../../context/PureB2bContext';
import {
  B2bDocumentPrintModal,
  B2bPrintableDocument,
  buildPrincipalPoPrintDoc,
  downloadB2bDocumentPdf,
  shareB2bDocumentWhatsApp,
} from './B2bDocumentPrintModal';

export type { PromoMechanism, PromoStatus, TradePromoScheme, B2bPriceMatrixItem, TierPrices };

const ALL_TIERS: B2bPriceTier[] = ['Grosir Besar', 'Semi-Grosir', 'Warung', 'Horeka'];
const ALL_MECHANISMS: PromoMechanism[] = [
  'Diskon Bertingkat',
  'Bonus Barang',
  'Rebate',
  'Bundling',
];

export const B2bPromoPricingTab: React.FC = () => {
  const { showToast } = useApp();
  const {
    state,
    createPromoScheme,
    togglePromoStatus,
    submitPrincipalClaim,
    submitPriceRevision,
    approvePriceRevision,
    rejectPriceRevision,
  } = usePureB2b();

  // Sub-tab switch
  const [activeSubTab, setActiveSubTab] = useState<'promos' | 'price_matrix'>('promos');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PromoStatus>('ALL');
  const [mechanismFilter, setMechanismFilter] = useState<'ALL' | PromoMechanism>('ALL');

  // Detail modal & Universal Print Preview
  const [detailPromo, setDetailPromo] = useState<TradePromoScheme | null>(null);
  const [printDoc, setPrintDoc] = useState<B2bPrintableDocument | null>(null);

  // Create Promo Modal
  const [showCreatePromoModal, setShowCreatePromoModal] = useState(false);
  const [promoForm, setPromoForm] = useState<{
    name: string;
    principal: string;
    mechanism: PromoMechanism;
    mechanismRule: string;
    minQty: number;
    discountPct: number;
    applicableTiers: B2bPriceTier[];
    startDate: string;
    endDate: string;
    quotaCap: number;
    quotaUnit: string;
    principalSharePct: number;
    status: PromoStatus;
    skuScope: string;
    notes: string;
  }>({
    name: '',
    principal: 'PT Indofood CBP Sukses Makmur',
    mechanism: 'Diskon Bertingkat',
    mechanismRule: 'Min 25 Dus -> Diskon Volume 4.0%',
    minQty: 25,
    discountPct: 4.0,
    applicableTiers: ['Grosir Besar', 'Semi-Grosir'],
    startDate: '17 Des 2026',
    endDate: '31 Jan 2027',
    quotaCap: 500,
    quotaUnit: 'Dus',
    principalSharePct: 80,
    status: 'AKTIF',
    skuScope: 'Seluruh SKU',
    notes: '',
  });

  // Price Revision & Simulation Modal
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [selectedSkuId, setSelectedSkuId] = useState<string>('');
  const [simBaseCost, setSimBaseCost] = useState<number>(0);
  const [simPrices, setSimPrices] = useState<TierPrices>({
    grosirBesar: 0,
    semiGrosir: 0,
    warung: 0,
    horeka: 0,
  });
  const [revisionReason, setRevisionReason] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('22 Des 2026');

  // 4 Live KPI Cards
  const kpi = useMemo(() => {
    const activePromos = state.promoSchemes.filter(
      (p) => p.status === 'AKTIF' || p.status === 'KUOTA_KRITIS'
    ).length;
    const criticalPromos = state.promoSchemes.filter((p) => p.status === 'KUOTA_KRITIS').length;

    const totalRunningClaims = state.promoSchemes
      .filter((p) => p.claimStatus !== 'TERKLAIM')
      .reduce((acc, p) => acc + p.claimValue, 0);
    const readyClaimCount = state.promoSchemes.filter((p) => p.claimStatus === 'SIAP_TAGIH').length;

    const margins: number[] = [];
    state.priceMatrix.forEach((item) => {
      margins.push(calcMarginPct(item.currentPrices.grosirBesar, item.baseCost));
      margins.push(calcMarginPct(item.currentPrices.semiGrosir, item.baseCost));
      margins.push(calcMarginPct(item.currentPrices.warung, item.baseCost));
      margins.push(calcMarginPct(item.currentPrices.horeka, item.baseCost));
    });
    const avgMarginB2b =
      margins.length > 0 ? margins.reduce((a, b) => a + b, 0) / margins.length : 0;

    const pendingRevisions = state.priceMatrix.filter(
      (i) => i.status === 'PENDING_APPROVAL'
    ).length;

    return {
      activePromos,
      criticalPromos,
      totalRunningClaims,
      readyClaimCount,
      avgMarginB2b,
      pendingRevisions,
    };
  }, [state.promoSchemes, state.priceMatrix]);

  const filteredPromos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.promoSchemes.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (mechanismFilter !== 'ALL' && p.mechanism !== mechanismFilter) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.principal.toLowerCase().includes(q) ||
        p.mechanism.toLowerCase().includes(q) ||
        p.skuScope.toLowerCase().includes(q)
      );
    });
  }, [state.promoSchemes, searchQuery, statusFilter, mechanismFilter]);

  const filteredMatrix = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.priceMatrix.filter((item) => {
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        item.principal.toLowerCase().includes(q)
      );
    });
  }, [state.priceMatrix, searchQuery]);

  const selectedSkuItem = useMemo(
    () => state.priceMatrix.find((i) => i.id === selectedSkuId) || state.priceMatrix[0],
    [state.priceMatrix, selectedSkuId]
  );

  const openPriceRevisionModal = (item?: B2bPriceMatrixItem) => {
    const target = item || state.priceMatrix[0];
    if (!target) return;
    setSelectedSkuId(target.id);
    setSimBaseCost(target.proposedBaseCost ?? target.baseCost);
    setSimPrices({ ...(target.proposedPrices ?? target.currentPrices) });
    setRevisionReason(target.revisionReason || '');
    setEffectiveDate(target.effectiveDate || '22 Des 2026');
    setShowPriceModal(true);
  };

  const handleSelectSkuInModal = (id: string) => {
    const target = state.priceMatrix.find((i) => i.id === id);
    if (!target) return;
    setSelectedSkuId(id);
    setSimBaseCost(target.proposedBaseCost ?? target.baseCost);
    setSimPrices({ ...(target.proposedPrices ?? target.currentPrices) });
    setRevisionReason(target.revisionReason || '');
    setEffectiveDate(target.effectiveDate || '22 Des 2026');
  };

  const handleApplyMarkupPreset = (pctAdd: number) => {
    const base = Math.max(1000, simBaseCost);
    setSimPrices({
      grosirBesar: Math.round((base * (1 + (5 + pctAdd) / 100)) / 500) * 500,
      semiGrosir: Math.round((base * (1 + (7 + pctAdd) / 100)) / 500) * 500,
      horeka: Math.round((base * (1 + (8.2 + pctAdd) / 100)) / 500) * 500,
      warung: Math.round((base * (1 + (10 + pctAdd) / 100)) / 500) * 500,
    });
  };

  const handleCreatePromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoForm.name.trim()) {
      showToast('Nama skema promo wajib diisi.', 'warning');
      return;
    }
    if (promoForm.applicableTiers.length === 0) {
      showToast('Pilih minimal 1 Tier Harga untuk skema promo.', 'warning');
      return;
    }
    createPromoScheme({
      name: promoForm.name.trim(),
      principal: promoForm.principal.trim(),
      mechanism: promoForm.mechanism,
      mechanismRule:
        promoForm.mechanismRule.trim() ||
        `Min ${promoForm.minQty} ${promoForm.quotaUnit} -> Diskon ${promoForm.discountPct}%`,
      minQty: Math.max(1, Number(promoForm.minQty) || 1),
      discountPct: Math.max(0.5, Math.min(50, Number(promoForm.discountPct) || 0)),
      applicableTiers: promoForm.applicableTiers,
      startDate: promoForm.startDate,
      endDate: promoForm.endDate,
      quotaCap: Math.max(10, Number(promoForm.quotaCap) || 100),
      quotaUnit: promoForm.quotaUnit,
      principalSharePct: Math.min(100, Math.max(0, Number(promoForm.principalSharePct) || 80)),
      status: promoForm.status,
      skuScope: promoForm.skuScope,
      notes: promoForm.notes.trim() || 'Tersinkron langsung ke form Sales Order B2B.',
    });
    setShowCreatePromoModal(false);
    setPromoForm((prev) => ({ ...prev, name: '', notes: '' }));
  };

  const toggleTierCheckbox = (tier: B2bPriceTier) => {
    setPromoForm((prev) => ({
      ...prev,
      applicableTiers: prev.applicableTiers.includes(tier)
        ? prev.applicableTiers.filter((t) => t !== tier)
        : [...prev.applicableTiers, tier],
    }));
  };

  const getMechanismBadge = (mech: PromoMechanism) => {
    switch (mech) {
      case 'Diskon Bertingkat':
        return 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30';
      case 'Bonus Barang':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
      case 'Rebate':
        return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30';
      case 'Bundling':
      default:
        return 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30';
    }
  };

  const getPromoStatusBadge = (status: PromoStatus) => {
    switch (status) {
      case 'AKTIF':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
            <CheckCircle2 className="w-3 h-3" /> Aktif
          </span>
        );
      case 'KUOTA_KRITIS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
            <AlertTriangle className="w-3 h-3" /> Kuota Kritis
          </span>
        );
      case 'DRAFT':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
            <Clock className="w-3 h-3" /> Draft
          </span>
        );
      case 'BERAKHIR':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/35">
            <XCircle className="w-3 h-3" /> Berakhir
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
            <Layers className="w-5 h-5 text-cyan-500" />
            Trade Promotion Scheme Engine, Klaim Prinsipal &amp; Price Matrix 4-Tier
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Skema promo aktif &amp; revisi harga 4-Tier yang disetujui otomatis memotong harga &amp; menghitung klaim prinsipal di form Sales Order B2B.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => openPriceRevisionModal()}
            className="px-4 py-2.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Sliders className="w-4 h-4" />
            <span>+ Revisi Harga</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreatePromoModal(true)}
            className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Buat Skema Promo</span>
          </button>
        </div>
      </div>

      {/* 4 KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Skema Promo Aktif</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {kpi.activePromos} Skema
            </h3>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1 block">
              {kpi.criticalPromos} Kuota Kritis (&ge;80%)
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-500">
            <Gift className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Klaim Prinsipal Berjalan</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-purple-600 dark:text-purple-400">
              {formatIDR(kpi.totalRunningClaims)}
            </h3>
            <span className="text-[11px] text-purple-600 dark:text-purple-300 font-semibold mt-1 block">
              {kpi.readyClaimCount} skema siap cair ke Finance GL
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-500">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Rata-Rata Margin B2B</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
              {kpi.avgMarginB2b.toFixed(1)}%
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-1 block">
              Lintas {state.priceMatrix.length} SKU &amp; 4 Tier Harga
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
            <Percent className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Revisi Harga Menunggu Approval</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
              {kpi.pendingRevisions} SKU
            </h3>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1 block">
              {kpi.pendingRevisions > 0 ? 'Perlu simulasi & persetujuan' : 'Semua tier harga tersinkron'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* SUB-TAB SWITCH & SEARCH/FILTER */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveSubTab('promos')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeSubTab === 'promos'
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Trade Promotion Engine ({state.promoSchemes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('price_matrix')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeSubTab === 'price_matrix'
                ? 'bg-cyan-500 text-slate-950 shadow'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Price Matrix 4-Tier ({state.priceMatrix.length})</span>
            {kpi.pendingRevisions > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-mono font-extrabold">
                {kpi.pendingRevisions}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-[260px] justify-end flex-wrap">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeSubTab === 'promos'
                  ? 'Cari kode promo, prinsipal, mekanisme, SKU...'
                  : 'Cari kode SKU, nama produk, prinsipal...'
              }
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {activeSubTab === 'promos' && (
            <>
              <select
                value={mechanismFilter}
                onChange={(e) => setMechanismFilter(e.target.value as 'ALL' | PromoMechanism)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="ALL">Semua Mekanisme</option>
                {ALL_MECHANISMS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PromoStatus)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="ALL">Semua Status</option>
                <option value="AKTIF">Aktif</option>
                <option value="KUOTA_KRITIS">Kuota Kritis</option>
                <option value="DRAFT">Draft</option>
                <option value="BERAKHIR">Berakhir</option>
              </select>
            </>
          )}
        </div>
      </div>

      {/* 2. TABEL TRADE PROMOTION SCHEME ENGINE & KLAIM PRINSIPAL */}
      {activeSubTab === 'promos' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Kode / Nama Promo &amp; Prinsipal</th>
                  <th className="py-3.5 px-3">Mekanisme &amp; Aturan SO</th>
                  <th className="py-3.5 px-3">Tier Berlaku</th>
                  <th className="py-3.5 px-3">Periode &amp; Kuota</th>
                  <th className="py-3.5 px-3 text-right">Klaim Prinsipal</th>
                  <th className="py-3.5 px-3 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredPromos.map((p) => {
                  const pct = Math.min(100, Math.round((p.quotaUsed / Math.max(1, p.quotaCap)) * 100));
                  return (
                    <tr
                      key={p.id}
                      className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[10.5px] font-bold text-cyan-600 dark:text-cyan-400">
                          {p.code} • <span className="text-slate-500">{p.skuScope}</span>
                        </div>
                        <div className="font-bold text-slate-900 dark:text-white mt-0.5">{p.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.principal}</div>
                      </td>

                      <td className="py-3.5 px-3 max-w-[230px]">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${getMechanismBadge(
                            p.mechanism
                          )}`}
                        >
                          {p.mechanism} (-{p.discountPct}% • Min {p.minQty})
                        </span>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                          {p.mechanismRule}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex flex-wrap gap-1 max-w-[160px]">
                          {p.applicableTiers.map((t) => (
                            <span
                              key={t}
                              className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {p.startDate} - {p.endDate}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="w-24 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                pct >= 85 ? 'bg-rose-500' : pct >= 60 ? 'bg-amber-500' : 'bg-cyan-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10.5px] font-bold">
                            {p.quotaUsed}/{p.quotaCap} {p.quotaUnit}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="font-mono font-bold text-purple-600 dark:text-purple-400">
                          {formatIDR(p.claimValue)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Share {p.principalSharePct}% •{' '}
                          <span
                            className={`font-bold ${
                              p.claimStatus === 'TERKLAIM'
                                ? 'text-emerald-500'
                                : p.claimStatus === 'SIAP_TAGIH'
                                ? 'text-amber-500'
                                : 'text-slate-400'
                            }`}
                          >
                            {p.claimStatus}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        {getPromoStatusBadge(p.status)}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailPromo(p)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                            title="Detail Skema Promo"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintDoc(buildPrincipalPoPrintDoc(p))}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            title="Cetak PO & Klaim Prinsipal"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              downloadB2bDocumentPdf(buildPrincipalPoPrintDoc(p), 'A4');
                              showToast(`PDF PO & Klaim ${p.code} berhasil diunduh.`, 'success');
                            }}
                            className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-600 dark:text-indigo-300 hover:text-white transition cursor-pointer"
                            title="Download PDF PO & Klaim Prinsipal"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => shareB2bDocumentWhatsApp(buildPrincipalPoPrintDoc(p), showToast)}
                            className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-300 hover:text-slate-950 transition cursor-pointer"
                            title="Kirim PO & Klaim via WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>

                          {p.status !== 'BERAKHIR' && (
                            <button
                              type="button"
                              onClick={() => togglePromoStatus(p.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              {p.status === 'DRAFT' ? 'Aktifkan' : 'Jeda'}
                            </button>
                          )}

                          {p.claimStatus !== 'TERKLAIM' && p.claimValue > 0 && (
                            <button
                              type="button"
                              onClick={() => submitPrincipalClaim(p.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500 text-purple-700 dark:text-purple-300 hover:text-white border border-purple-500/35 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                            >
                              <Send className="w-3 h-3" /> Cairkan Klaim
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

      {/* 3. PANEL REVISI HARGA TERKONTROL (PRICE MATRIX 4 TIER) */}
      {activeSubTab === 'price_matrix' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Matriks Harga 4-Tier Aktif &amp; Antrean Approval Revisi Harga
            </div>
            <div className="text-[11px] text-slate-500">
              Setiap approval harga langsung mengganti harga jual otomatis pada form Sales Order B2B.
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">SKU &amp; Produk B2B</th>
                  <th className="py-3.5 px-3 text-right">HPP Dasar</th>
                  <th className="py-3.5 px-3 text-right">Grosir Besar</th>
                  <th className="py-3.5 px-3 text-right">Semi-Grosir</th>
                  <th className="py-3.5 px-3 text-right">Horeka</th>
                  <th className="py-3.5 px-3 text-right">Warung</th>
                  <th className="py-3.5 px-3 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                    Simulasi &amp; Approval
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredMatrix.map((item) => {
                  const isPending = item.status === 'PENDING_APPROVAL';
                  const marginGB = calcMarginPct(item.currentPrices.grosirBesar, item.baseCost);
                  const marginSG = calcMarginPct(item.currentPrices.semiGrosir, item.baseCost);
                  const marginHR = calcMarginPct(item.currentPrices.horeka, item.baseCost);
                  const marginWR = calcMarginPct(item.currentPrices.warung, item.baseCost);

                  return (
                    <tr key={item.id} className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[10.5px] font-bold text-cyan-600 dark:text-cyan-400">
                          {item.sku} • Floor &ge;{item.marginFloorPct}%
                        </div>
                        <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                          {item.productName}
                        </div>
                        <div className="text-[11px] text-slate-500">{item.principal}</div>
                        {isPending && item.revisionReason && (
                          <div className="mt-1 text-[10.5px] text-amber-600 dark:text-amber-400 font-semibold">
                            Usulan ({item.effectiveDate}): {item.revisionReason}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                        <div className="font-bold">{formatIDR(item.baseCost)}</div>
                        {isPending && item.proposedBaseCost && (
                          <div className="text-[10.5px] text-amber-600 dark:text-amber-400 font-bold">
                            &rarr; {formatIDR(item.proposedBaseCost)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                        <div className="font-bold">{formatIDR(item.currentPrices.grosirBesar)}</div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          +{marginGB.toFixed(1)}%
                        </div>
                        {isPending && item.proposedPrices && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                            &rarr; {formatIDR(item.proposedPrices.grosirBesar)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                        <div className="font-bold">{formatIDR(item.currentPrices.semiGrosir)}</div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          +{marginSG.toFixed(1)}%
                        </div>
                        {isPending && item.proposedPrices && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                            &rarr; {formatIDR(item.proposedPrices.semiGrosir)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                        <div className="font-bold">{formatIDR(item.currentPrices.horeka)}</div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          +{marginHR.toFixed(1)}%
                        </div>
                        {isPending && item.proposedPrices && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                            &rarr; {formatIDR(item.proposedPrices.horeka)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono whitespace-nowrap">
                        <div className="font-bold">{formatIDR(item.currentPrices.warung)}</div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          +{marginWR.toFixed(1)}%
                        </div>
                        {isPending && item.proposedPrices && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                            &rarr; {formatIDR(item.proposedPrices.warung)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
                            <Clock className="w-3 h-3" /> Pending Approval
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
                            <ShieldCheck className="w-3 h-3" /> Synced SO
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPriceRevisionModal(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 text-cyan-700 dark:text-cyan-300 hover:text-slate-950 border border-cyan-500/35 text-[11px] font-bold cursor-pointer transition"
                          >
                            Simulasi
                          </button>
                          {isPending && (
                            <>
                              <button
                                type="button"
                                onClick={() => approvePriceRevision(item.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => rejectPriceRevision(item.id)}
                                className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-600 dark:text-rose-400 hover:text-white cursor-pointer"
                                title="Tolak Usulan"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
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

      {/* DETAIL PROMO MODAL */}
      {detailPromo && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailPromo(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-cyan-950 text-white flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-cyan-300 font-bold">{detailPromo.code}</div>
                <h3 className="font-bold text-base">{detailPromo.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailPromo(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-500">Prinsipal</div>
                  <div className="font-bold mt-0.5">{detailPromo.principal}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-500">Aturan Diskon Otomatis SO</div>
                  <div className="font-bold mt-0.5 text-cyan-600 dark:text-cyan-400">
                    Min {detailPromo.minQty} {detailPromo.quotaUnit} &rarr; Diskon {detailPromo.discountPct}%
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500">Cakupan SKU &amp; Catatan</div>
                <div className="font-bold mt-0.5">{detailPromo.skuScope}</div>
                <p className="text-slate-500 mt-1">{detailPromo.notes}</p>
              </div>
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-purple-600 dark:text-purple-300 font-bold">
                    Saldo Akrual Klaim Prinsipal ({detailPromo.principalSharePct}%)
                  </div>
                  <div className="font-mono font-bold text-base text-purple-700 dark:text-purple-300">
                    {formatIDR(detailPromo.claimValue)}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-700 dark:text-purple-200 font-bold text-[11px]">
                  {detailPromo.claimStatus}
                </span>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 flex-wrap">
                <button
                  type="button"
                  onClick={() => setPrintDoc(buildPrincipalPoPrintDoc(detailPromo))}
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Cetak PO / Klaim
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadB2bDocumentPdf(buildPrincipalPoPrintDoc(detailPromo), 'A4');
                    showToast(`PDF PO & Klaim ${detailPromo.code} berhasil diunduh.`, 'success');
                  }}
                  className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500 text-indigo-700 dark:text-indigo-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => shareB2bDocumentWhatsApp(buildPrincipalPoPrintDoc(detailPromo), showToast)}
                  className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Kirim WA
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL + BUAT SKEMA PROMO */}
      {showCreatePromoModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowCreatePromoModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Gift className="w-5 h-5 text-cyan-400" /> Buat Skema Trade Promo Baru (Live Sync SO)
              </h3>
              <button
                type="button"
                onClick={() => setShowCreatePromoModal(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePromo} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Nama Skema Promo
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Promo Akhir Tahun Beras 25kg"
                    value={promoForm.name}
                    onChange={(e) => setPromoForm({ ...promoForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Prinsipal / Pabrik
                  </label>
                  <input
                    type="text"
                    value={promoForm.principal}
                    onChange={(e) => setPromoForm({ ...promoForm, principal: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Mekanisme Promo
                  </label>
                  <select
                    value={promoForm.mechanism}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, mechanism: e.target.value as PromoMechanism })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
                  >
                    {ALL_MECHANISMS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Cakupan SKU (Auto-Match SO)
                  </label>
                  <select
                    value={promoForm.skuScope}
                    onChange={(e) => setPromoForm({ ...promoForm, skuScope: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
                  >
                    <option value="Seluruh SKU">Seluruh SKU</option>
                    {state.priceMatrix.map((pm) => (
                      <option key={pm.id} value={pm.sku}>
                        {pm.sku} — {pm.productName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Status Awal
                  </label>
                  <select
                    value={promoForm.status}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, status: e.target.value as PromoStatus })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                  >
                    <option value="AKTIF">AKTIF (Langsung Berlaku di SO)</option>
                    <option value="DRAFT">DRAFT</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-cyan-500/5 border border-cyan-500/25">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Min Qty (SO)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={promoForm.minQty}
                    onChange={(e) => setPromoForm({ ...promoForm, minQty: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Diskon / Rebate (%)
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    max={50}
                    step={0.5}
                    value={promoForm.discountPct}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, discountPct: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Kuota Maks
                  </label>
                  <input
                    type="number"
                    min={10}
                    value={promoForm.quotaCap}
                    onChange={(e) => setPromoForm({ ...promoForm, quotaCap: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Porsi Klaim Pabrik (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={promoForm.principalSharePct}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, principalSharePct: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">
                  Berlaku Untuk Tier Harga
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_TIERS.map((tier) => {
                    const active = promoForm.applicableTiers.includes(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => toggleTierCheckbox(tier)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {tier}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreatePromoModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow cursor-pointer"
                >
                  Publikasikan Skema Promo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL SIMULASI & APPROVAL REVISI HARGA 4-TIER */}
      {showPriceModal && selectedSkuItem && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowPriceModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Sliders className="w-5 h-5 text-cyan-400" /> Simulasi &amp; Revisi Harga 4-Tier Terkontrol
              </h3>
              <button
                type="button"
                onClick={() => setShowPriceModal(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Pilih SKU Produk
                  </label>
                  <select
                    value={selectedSkuItem.id}
                    onChange={(e) => handleSelectSkuInModal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                  >
                    {state.priceMatrix.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.sku} — {pm.productName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    HPP Dasar Baru (Rp / {selectedSkuItem.uom})
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={simBaseCost}
                    onChange={(e) => setSimBaseCost(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-[11px] font-bold text-slate-500">
                  Margin Floor SKU: &ge;{selectedSkuItem.marginFloorPct}%
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyMarkupPreset(0)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
                  >
                    Auto-Tier Standar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyMarkupPreset(2)}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold cursor-pointer"
                  >
                    +2% Ekstra Margin
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    { key: 'grosirBesar', label: 'Grosir Besar' },
                    { key: 'semiGrosir', label: 'Semi-Grosir' },
                    { key: 'horeka', label: 'Horeka' },
                    { key: 'warung', label: 'Warung' },
                  ] as const
                ).map((t) => {
                  const val = simPrices[t.key];
                  const m = calcMarginPct(val, simBaseCost);
                  const breach = m < selectedSkuItem.marginFloorPct;
                  return (
                    <div
                      key={t.key}
                      className={`p-3 rounded-2xl border ${
                        breach
                          ? 'bg-rose-500/10 border-rose-500/40'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                        {t.label}
                      </label>
                      <input
                        type="number"
                        step={500}
                        value={val}
                        onChange={(e) =>
                          setSimPrices({ ...simPrices, [t.key]: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                      />
                      <div
                        className={`text-[10.5px] font-mono font-bold mt-1.5 ${
                          breach ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        Margin: {m.toFixed(1)}% {breach ? '(Di Bawah Floor!)' : ''}
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasBelowFloor(simPrices, simBaseCost, selectedSkuItem.marginFloorPct) && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2 font-semibold">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    Peringatan Margin Guard: Salah satu tier harga berada di bawah batas margin floor{' '}
                    {selectedSkuItem.marginFloorPct}%.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Alasan Revisi Harga
                  </label>
                  <input
                    type="text"
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    placeholder="Contoh: Penyesuaian HPP pabrik terbaru"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Tanggal Efektif
                  </label>
                  <input
                    type="text"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowPriceModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    submitPriceRevision(
                      selectedSkuItem.id,
                      simBaseCost,
                      simPrices,
                      revisionReason,
                      effectiveDate
                    );
                    setShowPriceModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 border border-amber-500/40 font-bold text-xs cursor-pointer"
                >
                  Ajukan Antrean Approval
                </button>
                <button
                  type="button"
                  onClick={() => {
                    approvePriceRevision(selectedSkuItem.id, {
                      baseCost: simBaseCost,
                      prices: simPrices,
                    });
                    setShowPriceModal(false);
                  }}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Approve &amp; Langsung Sync ke SO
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
