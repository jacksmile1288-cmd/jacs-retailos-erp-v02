import React, { useState, useMemo } from 'react';
import {
  Store,
  Search,
  Plus,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Unlock,
  MapPin,
  Phone,
  User,
  FileText,
  CreditCard,
  Clock,
  X,
  Edit,
  Eye,
  Calendar,
  Navigation,
  ArrowRight,
  Calculator,
  Filter,
  Landmark,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  usePureB2b,
  formatIDR,
  B2bOutletMaster,
  B2bPriceTier,
  B2bTopOption,
  B2bOutletStatus,
} from '../../context/PureB2bContext';
import {
  resolveRbacRole,
  canOverrideB2bCreditLimit,
} from '../../utils/rbacPermissions';

export type { B2bOutletMaster as B2bOutletRecord, B2bPriceTier, B2bTopOption, B2bOutletStatus };

export interface B2bOutletsHistoryTabProps {
  onCreateSalesOrder: (outlet: B2bOutletMaster) => void;
}

export const B2bOutletsHistoryTab: React.FC<B2bOutletsHistoryTabProps> = ({
  onCreateSalesOrder,
}) => {
  const { showToast, currentUser, isSuperAdminAuthenticated } = useApp();
  const canOverrideCreditLimit = canOverrideB2bCreditLimit(
    resolveRbacRole(currentUser, isSuperAdminAuthenticated)
  );
  const {
    state,
    getOutletCreditMetrics,
    saveOutlet,
    toggleOutletCreditLock,
    recordSalesVisit,
  } = usePureB2b();

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | B2bOutletStatus>('ALL');
  const [tierFilter, setTierFilter] = useState<'ALL' | B2bPriceTier>('ALL');

  // Detail 360 Drawer
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'orders' | 'invoices' | 'visits'>('orders');

  // Quick Visit Form inside Drawer
  const [visitSalesman, setVisitSalesman] = useState('Rizal Pratama');
  const [visitOutcome, setVisitOutcome] = useState<'EFFECTIVE_CALL' | 'COLLECTION_VISIT' | 'NO_ORDER'>('COLLECTION_VISIT');
  const [visitNotes, setVisitNotes] = useState('');

  // Add / Edit Outlet Modal
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingOutletId, setEditingOutletId] = useState<string | null>(null);
  const [formState, setFormState] = useState<{
    code: string;
    name: string;
    ownerName: string;
    phone: string;
    address: string;
    routeDay: string;
    region: string;
    gpsLat: string;
    gpsLng: string;
    priceTier: B2bPriceTier;
    top: B2bTopOption;
    creditLimit: number;
    creditNote: number;
    manualCreditLock: boolean;
    bankName: string;
    bankAccountNumber: string;
    bankAccountHolder: string;
  }>({
    code: '',
    name: '',
    ownerName: '',
    phone: '',
    address: '',
    routeDay: 'Senin & Kamis',
    region: 'Makassar Timur',
    gpsLat: '-5.1477',
    gpsLng: '119.4327',
    priceTier: 'Semi-Grosir',
    top: '14 Hari',
    creditLimit: 25000000,
    creditNote: 0,
    manualCreditLock: false,
    bankName: 'Bank BCA',
    bankAccountNumber: '',
    bankAccountHolder: '',
  });

  const selectedOutlet = useMemo(
    () => state.outlets.find((o) => o.id === selectedOutletId) || null,
    [state.outlets, selectedOutletId]
  );

  // Enrich outlets with live computed credit exposure from SO, DO, INV, PDC/QRIS
  const enrichedOutlets = useMemo(() => {
    return state.outlets.map((outlet) => ({
      outlet,
      metrics: getOutletCreditMetrics(outlet.id),
    }));
  }, [state.outlets, getOutletCreditMetrics]);

  // 4 Live KPI Cards
  const kpi = useMemo(() => {
    const totalOutlets = enrichedOutlets.length;
    const activeCount = enrichedOutlets.filter((e) => e.metrics.computedStatus === 'AKTIF').length;
    const totalLimit = enrichedOutlets.reduce((acc, e) => acc + e.outlet.creditLimit, 0);
    const totalExposure = enrichedOutlets.reduce((acc, e) => acc + e.metrics.creditExposure, 0);
    const totalActiveAr = enrichedOutlets.reduce((acc, e) => acc + e.metrics.openInvoice, 0);
    const overdueLockedCount = enrichedOutlets.filter(
      (e) =>
        e.metrics.computedStatus === 'LOCKED' ||
        e.metrics.computedStatus === 'WARNING' ||
        e.metrics.hasOverdue
    ).length;
    const lockedCount = enrichedOutlets.filter((e) => e.metrics.computedStatus === 'LOCKED').length;
    const utilPct =
      totalLimit > 0 ? Math.min(100, Math.round((totalExposure / totalLimit) * 100)) : 0;

    return {
      totalOutlets,
      activeCount,
      totalLimit,
      totalExposure,
      totalActiveAr,
      overdueLockedCount,
      lockedCount,
      utilPct,
    };
  }, [enrichedOutlets]);

  // Filtered table rows
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedOutlets.filter(({ outlet, metrics }) => {
      if (statusFilter !== 'ALL' && metrics.computedStatus !== statusFilter) return false;
      if (tierFilter !== 'ALL' && outlet.priceTier !== tierFilter) return false;
      if (!q) return true;
      return (
        outlet.code.toLowerCase().includes(q) ||
        outlet.name.toLowerCase().includes(q) ||
        outlet.ownerName.toLowerCase().includes(q) ||
        outlet.region.toLowerCase().includes(q) ||
        outlet.routeDay.toLowerCase().includes(q) ||
        outlet.phone.toLowerCase().includes(q) ||
        outlet.bankName.toLowerCase().includes(q) ||
        outlet.bankAccountNumber.toLowerCase().includes(q)
      );
    });
  }, [enrichedOutlets, searchQuery, statusFilter, tierFilter]);

  const openAddModal = () => {
    const nextNum = String(state.outlets.length + 1).padStart(3, '0');
    setEditingOutletId(null);
    setFormState({
      code: `OUT-B2B-${nextNum}`,
      name: '',
      ownerName: '',
      phone: '',
      address: '',
      routeDay: 'Senin & Kamis',
      region: 'Makassar Timur',
      gpsLat: '-5.1477',
      gpsLng: '119.4327',
      priceTier: 'Semi-Grosir',
      top: '14 Hari',
      creditLimit: 25000000,
      creditNote: 0,
      manualCreditLock: false,
      bankName: 'Bank BCA',
      bankAccountNumber: '',
      bankAccountHolder: '',
    });
    setIsFormModalOpen(true);
  };

  const openEditModal = (outlet: B2bOutletMaster) => {
    setEditingOutletId(outlet.id);
    setFormState({
      code: outlet.code,
      name: outlet.name,
      ownerName: outlet.ownerName,
      phone: outlet.phone,
      address: outlet.address,
      routeDay: outlet.routeDay,
      region: outlet.region,
      gpsLat: outlet.gpsLat,
      gpsLng: outlet.gpsLng,
      priceTier: outlet.priceTier,
      top: outlet.top,
      creditLimit: outlet.creditLimit,
      creditNote: outlet.creditNote,
      manualCreditLock: outlet.manualCreditLock,
      bankName: outlet.bankName,
      bankAccountNumber: outlet.bankAccountNumber,
      bankAccountHolder: outlet.bankAccountHolder,
    });
    setIsFormModalOpen(true);
  };

  const handleSaveOutlet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.code.trim()) {
      showToast('Kode dan Nama Outlet B2B wajib diisi.', 'warning');
      return;
    }

    saveOutlet({
      id: editingOutletId || undefined,
      code: formState.code.trim(),
      name: formState.name.trim(),
      ownerName: formState.ownerName.trim() || 'Pemilik Toko',
      phone: formState.phone.trim() || '0812-0000-0000',
      address: formState.address.trim() || 'Makassar',
      routeDay: formState.routeDay.trim() || 'Senin & Kamis',
      region: formState.region.trim() || 'Makassar',
      gpsLat: formState.gpsLat.trim() || '-5.1477',
      gpsLng: formState.gpsLng.trim() || '119.4327',
      priceTier: formState.priceTier,
      top: formState.top,
      creditLimit: Math.max(0, Number(formState.creditLimit) || 0),
      creditNote: Math.max(0, Number(formState.creditNote) || 0),
      manualCreditLock: formState.manualCreditLock,
      bankName: formState.bankName.trim() || 'Bank BCA',
      bankAccountNumber: formState.bankAccountNumber.trim() || '000-000-0000',
      bankAccountHolder:
        formState.bankAccountHolder.trim() || formState.ownerName.trim() || formState.name.trim(),
    });
    setIsFormModalOpen(false);
  };

  const handleAddQuickVisit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOutlet || !visitNotes.trim()) {
      showToast('Catatan kunjungan wajib diisi.', 'warning');
      return;
    }
    recordSalesVisit(selectedOutlet.id, {
      dateTime: '17 Des 2026, Live',
      salesmanName: visitSalesman.trim() || 'Rizal Pratama',
      gpsCheckIn: `${selectedOutlet.gpsLat}, ${selectedOutlet.gpsLng} (Check-In GPS)`,
      outcome: visitOutcome,
      orderValue: 0,
      notes: visitNotes.trim(),
    });
    setVisitNotes('');
  };

  const getTierBadgeClass = (tier: B2bPriceTier) => {
    switch (tier) {
      case 'Grosir Besar':
        return 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30';
      case 'Semi-Grosir':
        return 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30';
      case 'Horeka':
        return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30';
      case 'Warung':
      default:
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    }
  };

  const getStatusBadge = (status: B2bOutletStatus) => {
    if (status === 'LOCKED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/35">
          <Lock className="w-3 h-3" />
          Locked
        </span>
      );
    }
    if (status === 'WARNING') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
          <AlertTriangle className="w-3 h-3" />
          Warning
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
        <CheckCircle2 className="w-3 h-3" />
        Aktif
      </span>
    );
  };

  // Live linked history for Selected Outlet 360° Drawer
  const drawerSalesOrders = useMemo(
    () =>
      selectedOutlet
        ? state.salesOrders.filter((so) => so.outletId === selectedOutlet.id)
        : [],
    [selectedOutlet, state.salesOrders]
  );

  const drawerInvoices = useMemo(
    () =>
      selectedOutlet
        ? state.invoices.filter((inv) => inv.outletId === selectedOutlet.id)
        : [],
    [selectedOutlet, state.invoices]
  );

  const drawerMetrics = useMemo(
    () => (selectedOutlet ? getOutletCreditMetrics(selectedOutlet.id) : null),
    [selectedOutlet, getOutletCreditMetrics]
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* 1. HEADER AKSI & 4 KARTU KPI RINGKAS */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h3 className="font-bold text-base flex items-center gap-2 text-slate-900 dark:text-white">
            <Store className="w-5 h-5 text-cyan-500" />
            Master Outlet B2B, Kontrol Kredit &amp; Histori Customer 360°
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Credit Exposure dihitung otomatis secara real-time dari Faktur AR, DO belum terfaktur, SO aktif, dan Giro/QRIS Pending.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>+ Tambah Outlet B2B</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Outlet B2B</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {kpi.totalOutlets} Toko
            </h3>
            <span className="text-[11px] text-cyan-600 dark:text-cyan-400 font-semibold mt-1 block">
              {kpi.activeCount} Aktif • 4 Tier Harga
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-500">
            <Store className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Plafon Kredit Terpakai</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-indigo-600 dark:text-indigo-400 truncate">
              {formatIDR(kpi.totalExposure)}
            </h3>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    kpi.utilPct >= 85 ? 'bg-rose-500' : kpi.utilPct >= 65 ? 'bg-amber-500' : 'bg-indigo-500'
                  }`}
                  style={{ width: `${kpi.utilPct}%` }}
                />
              </div>
              <span className="text-[10.5px] font-mono font-bold text-slate-600 dark:text-slate-300">
                {kpi.utilPct}%
              </span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-500 shrink-0">
            <Calculator className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Outlet Overdue / Locked</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-rose-500">
              {kpi.overdueLockedCount} Outlet
            </h3>
            <span className="text-[11px] text-rose-500 dark:text-rose-400 font-semibold mt-1 block">
              {kpi.lockedCount} Credit Locked • Smart Lock
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Piutang Aktif (Open INV)</p>
            <h3 className="text-xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
              {formatIDR(kpi.totalActiveAr)}
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-1 block">
              Dari Total Plafon {formatIDR(kpi.totalLimit)}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Customer 360° Search & Filter Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari Customer 360° (Kode, Nama Outlet, Pemilik, Wilayah, No. Rekening Toko)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Tier:</span>
          </div>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as 'ALL' | B2bPriceTier)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="ALL">Semua Tier</option>
            <option value="Grosir Besar">Grosir Besar</option>
            <option value="Semi-Grosir">Semi-Grosir</option>
            <option value="Warung">Warung</option>
            <option value="Horeka">Horeka</option>
          </select>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            {(['ALL', 'AKTIF', 'WARNING', 'LOCKED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  statusFilter === st
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st === 'ALL' ? 'Semua' : st === 'AKTIF' ? 'Aktif' : st === 'WARNING' ? 'Warning' : 'Locked'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. TABEL MASTER OUTLET B2B & CREDIT EXPOSURE */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Daftar Master Outlet B2B ({filteredRows.length} dari {state.outlets.length} outlet)
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 hidden md:block">
            Live Exposure = Open INV + Unbilled DO + Open SO + Pending Giro/QRIS - Credit Note
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Kode / Nama Outlet &amp; Rekening</th>
                <th className="py-3.5 px-3">Price Tier</th>
                <th className="py-3.5 px-3">TOP</th>
                <th className="py-3.5 px-3 text-right">Plafon Kredit</th>
                <th className="py-3.5 px-3 text-right">Credit Exposure</th>
                <th className="py-3.5 px-3 text-right">Sisa Limit</th>
                <th className="py-3.5 px-3 text-center">Status</th>
                <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    Tidak ada outlet B2B yang cocok dengan kriteria pencarian Anda.
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ outlet, metrics }) => {
                  const isOverLimit = metrics.remainingLimit < 0;

                  return (
                    <tr
                      key={outlet.id}
                      onClick={() => {
                        setSelectedOutletId(outlet.id);
                        setDrawerTab('orders');
                      }}
                      className="hover:bg-cyan-50/50 dark:hover:bg-slate-800/50 transition cursor-pointer group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 font-mono text-[10px] font-bold">
                            {outlet.code.slice(-3)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10.5px] font-bold text-cyan-600 dark:text-cyan-400">
                                {outlet.code}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700">•</span>
                              <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                                {outlet.region} ({outlet.routeDay})
                              </span>
                            </div>
                            <div className="font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition truncate">
                              {outlet.name}
                            </div>
                            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                              <span>{outlet.ownerName}</span>
                              <span>•</span>
                              <span className="font-mono inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                                <Landmark className="w-3 h-3" /> {outlet.bankName} {outlet.bankAccountNumber}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold border ${getTierBadgeClass(
                            outlet.priceTier
                          )}`}
                        >
                          {outlet.priceTier}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap font-mono font-semibold text-slate-700 dark:text-slate-300">
                        {outlet.top}
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatIDR(outlet.creditLimit)}
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {formatIDR(metrics.creditExposure)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          INV {formatIDR(metrics.openInvoice)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div
                          className={`font-mono tabular-nums font-bold ${
                            isOverLimit
                              ? 'text-rose-500'
                              : metrics.utilizationPct >= 80
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isOverLimit
                            ? `-${formatIDR(Math.abs(metrics.remainingLimit))}`
                            : formatIDR(metrics.remainingLimit)}
                        </div>
                        <div className="w-24 ml-auto mt-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isOverLimit || metrics.utilizationPct >= 90
                                ? 'bg-rose-500'
                                : metrics.utilizationPct >= 75
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, metrics.utilizationPct))}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        {getStatusBadge(metrics.computedStatus)}
                      </td>

                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(outlet)}
                            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            title="Edit Profil & Rekening Outlet"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOutletId(outlet.id);
                              setDrawerTab('orders');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 text-cyan-700 dark:text-cyan-300 hover:text-slate-950 border border-cyan-500/35 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail 360°</span>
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

      {/* 3. DRAWER / PANEL DETAIL CUSTOMER 360° */}
      {selectedOutlet && drawerMetrics && (
        <div
          className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-sm flex justify-end animate-fadeIn"
          onClick={() => setSelectedOutletId(null)}
        >
          <div
            className="w-full max-w-2xl h-full bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-900 to-cyan-950 text-white border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-mono text-[10.5px] font-bold">
                    {selectedOutlet.code}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-200 text-[10.5px] font-semibold">
                    {selectedOutlet.priceTier} • TOP {selectedOutlet.top}
                  </span>
                  {getStatusBadge(drawerMetrics.computedStatus)}
                </div>
                <h3 className="text-lg font-bold tracking-tight truncate">{selectedOutlet.name}</h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3 h-3 text-cyan-400" /> {selectedOutlet.ownerName}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="w-3 h-3 text-cyan-400" /> {selectedOutlet.phone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-cyan-400" /> Rute {selectedOutlet.routeDay}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOutletId(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Action Bar */}
            <div className="px-6 py-3 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                  <span className="truncate">{selectedOutlet.address}</span>
                </div>
                <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-mono text-[10.5px]">
                  <Landmark className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Rekening Asal Toko: {selectedOutlet.bankName} • {selectedOutlet.bankAccountNumber} (a.n.{' '}
                    {selectedOutlet.bankAccountHolder})
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!canOverrideCreditLimit}
                  onClick={() => toggleOutletCreditLock(selectedOutlet.id)}
                  title={
                    !canOverrideCreditLimit
                      ? 'Kunci / Buka Kunci Kredit Outlet khusus otoritas MANAGER'
                      : undefined
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition ${
                    !canOverrideCreditLimit
                      ? 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                      : selectedOutlet.manualCreditLock
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 cursor-pointer'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25 cursor-pointer'
                  }`}
                >
                  {selectedOutlet.manualCreditLock ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" /> Buka Kunci Manual
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" /> Kunci Kredit
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCreateSalesOrder(selectedOutlet);
                    setSelectedOutletId(null);
                  }}
                  className="px-4 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Buat Sales Order</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Credit Exposure Calculator Breakdown */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Calculator className="w-4 h-4 text-cyan-500" />
                    Kalkulator Credit Exposure Real-Time
                  </h4>
                  <span
                    className={`text-xs font-mono font-bold ${
                      drawerMetrics.remainingLimit < 0
                        ? 'text-rose-500'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    Sisa Limit:{' '}
                    {drawerMetrics.remainingLimit < 0
                      ? `-${formatIDR(Math.abs(drawerMetrics.remainingLimit))}`
                      : formatIDR(drawerMetrics.remainingLimit)}
                  </span>
                </div>

                {drawerMetrics.overdueDetail && (
                  <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px] font-semibold flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{drawerMetrics.overdueDetail}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">+ Open Invoice</div>
                    <div className="font-mono font-bold mt-0.5">{formatIDR(drawerMetrics.openInvoice)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">+ Unbilled DO</div>
                    <div className="font-mono font-bold mt-0.5">{formatIDR(drawerMetrics.unbilledDO)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">+ Open SO</div>
                    <div className="font-mono font-bold mt-0.5">{formatIDR(drawerMetrics.openSO)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">+ Pending Giro/QRIS</div>
                    <div className="font-mono font-bold mt-0.5 text-amber-600 dark:text-amber-400">
                      {formatIDR(drawerMetrics.pendingGiroQris)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-500">- Credit Note</div>
                    <div className="font-mono font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">
                      -{formatIDR(drawerMetrics.creditNote)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                    <div className="text-[10px] text-cyan-700 dark:text-cyan-300 font-bold">
                      = Total Exposure
                    </div>
                    <div className="font-mono font-bold mt-0.5 text-cyan-700 dark:text-cyan-300">
                      {formatIDR(drawerMetrics.creditExposure)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Drawer Sub-Tabs */}
              <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
                {[
                  { id: 'orders', label: `Riwayat Order / SO (${drawerSalesOrders.length})` },
                  { id: 'invoices', label: `Faktur & Aging AR (${drawerInvoices.length})` },
                  { id: 'visits', label: `Kunjungan Salesman (${selectedOutlet.visits.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDrawerTab(t.id as 'orders' | 'invoices' | 'visits')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      drawerTab === t.id
                        ? 'bg-cyan-500 text-slate-950 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Drawer Tab 1: Live Sales Orders */}
              {drawerTab === 'orders' && (
                <div className="space-y-3">
                  {drawerSalesOrders.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                      Belum ada riwayat Sales Order untuk outlet ini.
                    </div>
                  ) : (
                    drawerSalesOrders.map((so) => (
                      <div
                        key={so.id}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-cyan-600 dark:text-cyan-400">
                              {so.soNumber}
                            </span>
                            <span className="text-[11px] text-slate-500">{so.date}</span>
                            {so.doNumber && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-bold">
                                {so.doNumber}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {so.items.map((i) => `${i.productName} (${i.qty} ${i.uom})`).join(', ')}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Sales: {so.salesmanName} • TOP {so.top}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                            {formatIDR(so.totalAmount)}
                          </div>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              so.status === 'COMPLETED'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : so.status === 'CREDIT_LOCKED'
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                            }`}
                          >
                            {so.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Drawer Tab 2: Live AR Invoices */}
              {drawerTab === 'invoices' && (
                <div className="space-y-3">
                  {drawerInvoices.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                      Belum ada faktur piutang AR untuk outlet ini.
                    </div>
                  ) : (
                    drawerInvoices.map((inv) => {
                      const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
                      return (
                        <div
                          key={inv.id}
                          className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                                {inv.invoiceNo}
                              </span>
                              <span className="text-[10.5px] font-mono text-slate-500">
                                ({inv.doNumber} / {inv.soNumber})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-2">
                              <Clock className="w-3 h-3" />
                              <span>
                                Terbit: {inv.issueDate} • Jatuh Tempo: {inv.dueDate}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono font-bold text-sm">
                              {formatIDR(inv.totalAmount)}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              Sisa: {formatIDR(remaining)}
                            </div>
                            <span
                              className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                inv.status === 'LUNAS'
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : inv.status === 'OVERDUE'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                  : inv.status === 'PENDING_GIRO'
                                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                  : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                              }`}
                            >
                              {inv.status}
                              {inv.agingDays > 0 && inv.status !== 'LUNAS'
                                ? ` (+${inv.agingDays} Hari)`
                                : ''}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Drawer Tab 3: Visits + Quick Log Visit */}
              {drawerTab === 'visits' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleAddQuickVisit}
                    className="p-4 rounded-xl bg-cyan-500/5 border border-cyan-500/25 space-y-2.5"
                  >
                    <div className="text-xs font-bold text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5" /> Catat Kunjungan Salesman / Penagihan (Sync ke Command Center)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={visitSalesman}
                        onChange={(e) => setVisitSalesman(e.target.value)}
                        placeholder="Nama Salesman / Kolektor"
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                      <select
                        value={visitOutcome}
                        onChange={(e) => setVisitOutcome(e.target.value as any)}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                      >
                        <option value="EFFECTIVE_CALL">Effective Call</option>
                        <option value="COLLECTION_VISIT">Kunjungan Penagihan</option>
                        <option value="NO_ORDER">No Order</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={visitNotes}
                        onChange={(e) => setVisitNotes(e.target.value)}
                        placeholder="Ringkasan hasil kunjungan / janji bayar..."
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                      >
                        Simpan Log
                      </button>
                    </div>
                  </form>

                  {selectedOutlet.visits.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                      Belum ada riwayat kunjungan salesman.
                    </div>
                  ) : (
                    selectedOutlet.visits.map((v) => (
                      <div
                        key={v.visitId}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                              {v.visitId}
                            </span>
                            <span className="text-xs font-bold">{v.salesmanName}</span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              v.outcome === 'EFFECTIVE_CALL'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : v.outcome === 'COLLECTION_VISIT'
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {v.outcome === 'EFFECTIVE_CALL'
                              ? 'Effective Call'
                              : v.outcome === 'COLLECTION_VISIT'
                              ? 'Penagihan'
                              : 'No Order'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          <span>{v.dateTime}</span>
                          <span>•</span>
                          <span className="font-mono">{v.gpsCheckIn}</span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300">{v.notes}</p>
                        {v.orderValue > 0 && (
                          <div className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            Nilai Order: {formatIDR(v.orderValue)}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. MODAL TAMBAH / EDIT OUTLET B2B (TERMASUK REKENING BANK TOKO) */}
      {isFormModalOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsFormModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Store className="w-5 h-5 text-cyan-400" />
                {editingOutletId ? 'Edit Master Outlet B2B' : 'Tambah Master Outlet B2B Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOutlet} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Kode Outlet
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.code}
                    onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono font-bold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Nama Outlet / Toko B2B
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Toko Grosir Makmur Sentosa"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Nama Pemilik / PIC
                  </label>
                  <input
                    type="text"
                    value={formState.ownerName}
                    onChange={(e) => setFormState({ ...formState, ownerName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    No. WhatsApp / Telepon
                  </label>
                  <input
                    type="text"
                    value={formState.phone}
                    onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Wilayah &amp; Hari Rute
                  </label>
                  <input
                    type="text"
                    value={formState.region}
                    onChange={(e) => setFormState({ ...formState, region: e.target.value })}
                    placeholder="Makassar Timur"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Alamat Lengkap Pengiriman Armada
                </label>
                <input
                  type="text"
                  value={formState.address}
                  onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
              </div>

              {/* Tier, TOP, Limit */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Price Tier (Sync ke SO)
                  </label>
                  <select
                    value={formState.priceTier}
                    onChange={(e) =>
                      setFormState({ ...formState, priceTier: e.target.value as B2bPriceTier })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="Grosir Besar">Grosir Besar</option>
                    <option value="Semi-Grosir">Semi-Grosir</option>
                    <option value="Warung">Warung</option>
                    <option value="Horeka">Horeka</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Termin Pembayaran (TOP)
                  </label>
                  <select
                    value={formState.top}
                    onChange={(e) =>
                      setFormState({ ...formState, top: e.target.value as B2bTopOption })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="COD">COD</option>
                    <option value="7 Hari">7 Hari</option>
                    <option value="14 Hari">14 Hari</option>
                    <option value="30 Hari">30 Hari</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Plafon Kredit (Rp){editingOutletId && !canOverrideCreditLimit ? ' • Khusus MANAGER' : ''}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500000}
                    disabled={Boolean(editingOutletId) && !canOverrideCreditLimit}
                    value={formState.creditLimit}
                    onChange={(e) =>
                      setFormState({ ...formState, creditLimit: Number(e.target.value) })
                    }
                    className={`w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold ${
                      editingOutletId && !canOverrideCreditLimit
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                        : 'bg-white dark:bg-slate-900'
                    }`}
                  />
                </div>
              </div>

              {/* Outlet Source Bank Account (Syncs to Billing & Giro Recon) */}
              <div className="p-3.5 rounded-2xl bg-indigo-500/5 border border-indigo-500/25 space-y-2.5">
                <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                  <Landmark className="w-4 h-4" />
                  Rekening Bank Asal Toko (Terhubung Otomatis ke Tab Tagihan &amp; Rekonsiliasi Giro/Transfer)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                      Nama Bank Toko
                    </label>
                    <input
                      type="text"
                      placeholder="Bank BCA / Mandiri / BRI"
                      value={formState.bankName}
                      onChange={(e) => setFormState({ ...formState, bankName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                      Nomor Rekening Toko
                    </label>
                    <input
                      type="text"
                      placeholder="118-092-4410"
                      value={formState.bankAccountNumber}
                      onChange={(e) =>
                        setFormState({ ...formState, bankAccountNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                      Atas Nama Pemilik Rekening
                    </label>
                    <input
                      type="text"
                      placeholder="Nama Pemilik / CV"
                      value={formState.bankAccountHolder}
                      onChange={(e) =>
                        setFormState({ ...formState, bankAccountHolder: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow cursor-pointer"
                >
                  {editingOutletId ? 'Simpan Perubahan Outlet' : 'Simpan & Sinkronkan Outlet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
