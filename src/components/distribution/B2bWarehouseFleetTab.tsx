import React, { useState, useMemo, useEffect } from 'react';
import {
  Truck,
  Package,
  Boxes,
  Search,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
  User,
  Printer,
  FileCheck2,
  ArrowRightLeft,
  ShieldAlert,
  Navigation,
  X,
  ClipboardList,
  Calendar,
  Building2,
  Car,
  Ban,
  Check,
  Sparkles,
  FileText,
  ArrowRight,
  Download,
  MessageCircle,
  PackagePlus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  usePureB2b,
  formatIDR,
  WarehouseCode,
  DeliveryStatus,
  FefoBatchRecord,
  DeliveryOrderRecord,
  PrincipalPoRecord,
  PrincipalPoStatus,
} from '../../context/PureB2bContext';
import {
  B2bDocumentPrintModal,
  B2bPrintableDocument,
  buildDeliveryOrderPrintDoc,
  buildFleetManifestPrintDoc,
  buildSupplierPoPrintDoc,
  buildGrnPrintDoc,
  buildCreditNotePrintDoc,
  downloadB2bDocumentPdf,
  shareB2bDocumentWhatsApp,
} from './B2bDocumentPrintModal';
import { B2bCreditNoteModal } from './B2bCreditNoteModal';
import {
  resolveRbacRole,
  canSwitchB2bDivisions,
} from '../../utils/rbacPermissions';

export interface B2bWarehouseFleetTabProps {
  onNavigateToBilling?: (invoiceNo: string) => void;
  forcedSubTab?: 'fefo' | 'fleet_do' | 'grn_karantina' | 'po_grn';
  hideSubTabSwitcher?: boolean;
}

const WAREHOUSE_META: Record<
  WarehouseCode,
  {
    code: WarehouseCode;
    title: string;
    subtitle: string;
    pic: string;
    accentBg: string;
    accentText: string;
    accentBorder: string;
  }
> = {
  MAIN_WH: {
    code: 'MAIN_WH',
    title: 'Gudang Induk Utama',
    subtitle: 'Kawasan Industri KIMA Makassar • Stok Utama & Bulk',
    pic: 'H. Rahmat (Kepala Gudang)',
    accentBg: 'bg-cyan-500/15',
    accentText: 'text-cyan-600 dark:text-cyan-400',
    accentBorder: 'border-cyan-500/35',
  },
  DEPO_WH: {
    code: 'DEPO_WH',
    title: 'Depo Satelit Regional',
    subtitle: 'Cabang Gowa & Maros • Pengiriman Cepat Zona Selatan',
    pic: 'Syaiful Anwar',
    accentBg: 'bg-indigo-500/15',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    accentBorder: 'border-indigo-500/35',
  },
  VAN_WH: {
    code: 'VAN_WH',
    title: 'Gudang Berjalan (Kanvaser)',
    subtitle: 'Stok Mobil Box Kanvaser • Auto-Settlement Harian',
    pic: 'Darmawan & Tim Kanvas',
    accentBg: 'bg-emerald-500/15',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    accentBorder: 'border-emerald-500/35',
  },
  QUARANTINE_WH: {
    code: 'QUARANTINE_WH',
    title: 'Gudang Karantina / Retur',
    subtitle: 'Barang Rusak, Mendekati ED & Retur Prinsipal',
    pic: 'QC & Retur Supervisor',
    accentBg: 'bg-rose-500/15',
    accentText: 'text-rose-600 dark:text-rose-400',
    accentBorder: 'border-rose-500/35',
  },
};

export const B2bWarehouseFleetTab: React.FC<B2bWarehouseFleetTabProps> = ({
  onNavigateToBilling,
  forcedSubTab,
  hideSubTabSwitcher = false,
}) => {
  const { showToast, currentUser, isSuperAdminAuthenticated } = useApp();
  const canSwitchDivisions = canSwitchB2bDivisions(
    resolveRbacRole(currentUser, isSuperAdminAuthenticated)
  );
  const {
    state,
    dispatchSoToWarehouse,
    createManualDo,
    createFleetManifest,
    advanceDoStatus,
    confirmDoEpod,
    transferBatchStock,
    runKanvaserAutoSettlement,
    createPrincipalPo,
    confirmPrincipalPoGrn,
  } = usePureB2b();

  // Sub-tabs & filters
  const [internalSubTab, setInternalSubTab] = useState<'fefo' | 'fleet_do' | 'grn_karantina' | 'po_grn'>(
    forcedSubTab ?? 'fefo'
  );
  useEffect(() => {
    if (forcedSubTab) {
      setInternalSubTab(forcedSubTab);
    }
  }, [forcedSubTab]);

  const activeSubTab = forcedSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: 'fefo' | 'fleet_do' | 'grn_karantina' | 'po_grn') => {
    setInternalSubTab(tab);
  };
  const [selectedWhFilter, setSelectedWhFilter] = useState<'ALL' | WarehouseCode>('ALL');
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState<'ALL' | DeliveryStatus>('ALL');
  const [poStatusFilter, setPoStatusFilter] = useState<'ALL' | PrincipalPoStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Transfer Batch Modal
  const [transferBatch, setTransferBatch] = useState<FefoBatchRecord | null>(null);
  const [transferTargetWh, setTransferTargetWh] = useState<WarehouseCode>('VAN_WH');
  const [transferQty, setTransferQty] = useState<number>(20);

  // Create DO Modal (supports Dispatch Approved SO or Manual DO)
  const [showCreateDoModal, setShowCreateDoModal] = useState(false);
  const [doCreateMode, setDoCreateMode] = useState<'from_so' | 'manual'>('from_so');
  const [selectedApprovedSoId, setSelectedApprovedSoId] = useState<string>('');
  const [doForm, setDoForm] = useState<{
    soNumber: string;
    outletId: string;
    warehouseSource: WarehouseCode;
    manifestNo: string;
    sku: string;
    qty: number;
  }>({
    soNumber: '',
    outletId: state.outlets[1]?.id || state.outlets[0]?.id || '',
    warehouseSource: 'MAIN_WH',
    manifestNo: state.manifests[0]?.manifestNo || '',
    sku: state.priceMatrix[0]?.sku || 'SKU-OIL-2L-01',
    qty: 20,
  });

  // Create Manifest Modal
  const [showManifestModal, setShowManifestModal] = useState(false);
  const [manifestForm, setManifestForm] = useState({
    vehicleLabel: 'Truk Box CDD Engkel 03',
    vehiclePlate: 'DD 8821 XY',
    driverName: 'Hendrik Saputra',
    routeZone: 'Makassar Barat & Tamalate',
    mode: 'DELIVERY_TRUCK' as 'DELIVERY_TRUCK' | 'VAN_CANVASER',
    capacityKoli: 220,
  });

  // e-POD Confirmation Modal
  const [epodTargetDo, setEpodTargetDo] = useState<DeliveryOrderRecord | null>(null);
  const [epodReceiver, setEpodReceiver] = useState('');
  const [epodShortQty, setEpodShortQty] = useState(0);
  const [epodNotes, setEpodNotes] = useState('Barang diterima lengkap sesuai segel & batch FEFO.');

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

  // GRN Confirmation Modal
  const [grnTargetPo, setGrnTargetPo] = useState<PrincipalPoRecord | null>(null);
  const [grnReceivedBy, setGrnReceivedBy] = useState('H. Rahmat (Kepala Gudang MAIN_WH)');
  const [grnSupplierRef, setGrnSupplierRef] = useState('');
  const [grnBinLocation, setGrnBinLocation] = useState('RAK-MAIN-A08');
  const [grnNotes, setGrnNotes] = useState('Fisik & tanggal kedaluwarsa sesuai PO, masuk ke MAIN_WH.');

  // Retur Penjualan / Credit Note Modal (dari DO e-POD)
  const [cnTargetDo, setCnTargetDo] = useState<DeliveryOrderRecord | null>(null);

  // Universal Print / PDF Preview Modal
  const [printDoc, setPrintDoc] = useState<B2bPrintableDocument | null>(null);

  const approvedSosReady = useMemo(
    () => state.salesOrders.filter((so) => so.status === 'APPROVED'),
    [state.salesOrders]
  );

  // 4 Live KPI Cards
  const kpi = useMemo(() => {
    const pickingQueue =
      approvedSosReady.length +
      state.deliveryOrders.filter((d) => d.status === 'PICKING' || d.status === 'LOADED').length;
    const onDeliveryCount = state.deliveryOrders.filter((d) => d.status === 'ON_DELIVERY').length;
    const deliveredEpodCount = state.deliveryOrders.filter(
      (d) => d.status === 'DELIVERED_EPOD'
    ).length;
    const activeFleetCount = state.manifests.filter((m) => m.status === 'IN_TRANSIT').length;
    const nearExpiryCount = state.batches.filter(
      (b) => b.condition === 'NEAR_EXPIRY' && b.qtyOnHand > 0
    ).length;

    return {
      totalWarehouses: 4,
      pickingQueue,
      approvedSoWaiting: approvedSosReady.length,
      onDeliveryCount,
      activeFleetCount,
      deliveredEpodCount,
      nearExpiryCount,
    };
  }, [approvedSosReady.length, state.deliveryOrders, state.manifests, state.batches]);

  // Warehouse summary stats
  const warehouseSummaries = useMemo(() => {
    const codes: WarehouseCode[] = ['MAIN_WH', 'DEPO_WH', 'VAN_WH', 'QUARANTINE_WH'];
    return codes.map((code) => {
      const list = state.batches.filter((b) => b.warehouse === code);
      const totalOnHand = list.reduce((s, b) => s + b.qtyOnHand, 0);
      const totalReserved = list.reduce((s, b) => s + b.qtyReserved, 0);
      const nearExpiry = list.filter((b) => b.condition === 'NEAR_EXPIRY').length;
      return {
        meta: WAREHOUSE_META[code],
        batchCount: list.length,
        totalOnHand,
        totalReserved,
        available: Math.max(0, totalOnHand - totalReserved),
        nearExpiry,
      };
    });
  }, [state.batches]);

  // Filtered FEFO batches sorted strictly by earliest expiryDate
  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.batches]
      .filter((b) => {
        if (selectedWhFilter !== 'ALL' && b.warehouse !== selectedWhFilter) return false;
        if (!q) return true;
        return (
          b.batchNo.toLowerCase().includes(q) ||
          b.sku.toLowerCase().includes(q) ||
          b.productName.toLowerCase().includes(q) ||
          b.warehouse.toLowerCase().includes(q) ||
          b.binLocation.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }, [state.batches, selectedWhFilter, searchQuery]);

  // Filtered DO list
  const filteredDos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.deliveryOrders.filter((d) => {
      if (deliveryStatusFilter !== 'ALL' && d.status !== deliveryStatusFilter) return false;
      if (!q) return true;
      return (
        d.doNumber.toLowerCase().includes(q) ||
        d.soNumber.toLowerCase().includes(q) ||
        d.outletName.toLowerCase().includes(q) ||
        d.driverName.toLowerCase().includes(q) ||
        d.vehiclePlate.toLowerCase().includes(q) ||
        d.batchPicked.toLowerCase().includes(q)
      );
    });
  }, [state.deliveryOrders, deliveryStatusFilter, searchQuery]);

  // Filtered PO Prinsipal list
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

  const openCreateDoModal = () => {
    const defaultMode = approvedSosReady.length > 0 ? 'from_so' : 'manual';
    setDoCreateMode(defaultMode);
    setSelectedApprovedSoId(approvedSosReady[0]?.id || '');
    setDoForm((prev) => ({
      ...prev,
      outletId: state.outlets[1]?.id || state.outlets[0]?.id || '',
      manifestNo: state.manifests[0]?.manifestNo || '',
    }));
    setShowCreateDoModal(true);
  };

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
      setActiveSubTab('po_grn');
    }
  };

  const handleConfirmGrnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!grnTargetPo) return;
    confirmPrincipalPoGrn(grnTargetPo.id, {
      receivedBy: grnReceivedBy,
      supplierInvoiceRef: grnSupplierRef,
      binLocation: grnBinLocation,
      notes: grnNotes,
    });
    setGrnTargetPo(null);
  };

  const handleSubmitCreateDo = (e: React.FormEvent) => {
    e.preventDefault();
    if (doCreateMode === 'from_so' && selectedApprovedSoId) {
      dispatchSoToWarehouse(selectedApprovedSoId, {
        manifestNo: doForm.manifestNo,
        warehouseSource: doForm.warehouseSource,
      });
    } else {
      createManualDo(doForm);
    }
    setShowCreateDoModal(false);
    setActiveSubTab('fleet_do');
  };

  const handleSubmitManifest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manifestForm.vehiclePlate.trim() || !manifestForm.driverName.trim()) {
      showToast('Nomor polisi armada dan nama sopir wajib diisi.', 'warning');
      return;
    }
    createFleetManifest(manifestForm);
    setShowManifestModal(false);
  };

  const handleConfirmEpodSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!epodTargetDo) return;
    confirmDoEpod(epodTargetDo.id, {
      receiverName: epodReceiver.trim() || 'Pemilik / Kepala Gudang Toko',
      shortShippedQty: epodShortQty,
      notes: epodNotes,
    });
    setEpodTargetDo(null);
  };

  const getDeliveryStatusBadge = (status: DeliveryStatus) => {
    switch (status) {
      case 'PICKING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35">
            <Clock className="w-3 h-3" /> Picking
          </span>
        );
      case 'LOADED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/35">
            <Boxes className="w-3 h-3" /> Loaded
          </span>
        );
      case 'ON_DELIVERY':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35">
            <Truck className="w-3 h-3" /> On Delivery
          </span>
        );
      case 'DELIVERED_EPOD':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35">
            <CheckCircle2 className="w-3 h-3" /> Delivered e-POD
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
            <Truck className="w-5 h-5 text-cyan-500" />
            Multi-Gudang FEFO, Manifest Armada, Surat Jalan (DO) &amp; e-POD
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Konfirmasi &quot;e-POD Selesai&quot; otomatis memotong stok fisik FEFO, menerbitkan Faktur AR di Tab Tagihan, dan memposting Jurnal HPP &amp; Pendapatan di Finance GL.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!hideSubTabSwitcher && (
            <button
              type="button"
              onClick={openCreatePoModal}
              className="px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
            >
              <PackagePlus className="w-4 h-4" />
              <span>+ PO Prinsipal</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowManifestModal(true)}
            className="px-4 py-2.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Car className="w-4 h-4" />
            <span>+ Manifest Armada</span>
          </button>

          <button
            type="button"
            onClick={openCreateDoModal}
            className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Buat Surat Jalan (DO)</span>
          </button>
        </div>
      </div>

      {/* 4 KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Gudang Aktif</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {kpi.totalWarehouses} Lokasi
            </h3>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1 block">
              {kpi.nearExpiryCount} batch FEFO Near-Expiry
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-500">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Antrean Picking SO / Siap DO</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
              {kpi.pickingQueue} Antrean
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-1 block">
              {kpi.approvedSoWaiting} SO Approved siap terbit DO
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-500">
            <ClipboardList className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Armada Sedang Mengirim</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-indigo-600 dark:text-indigo-400">
              {kpi.onDeliveryCount} DO
            </h3>
            <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold mt-1 block">
              {kpi.activeFleetCount} Manifest In-Transit GPS
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-500">
            <Truck className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Pengiriman e-POD Selesai</p>
            <h3 className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
              {kpi.deliveredEpodCount} DO
            </h3>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">
              Terfaktur AR &amp; Auto-GL HPP
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
            <FileCheck2 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* SUB-TAB SWITCH & SEARCH BAR */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        {!hideSubTabSwitcher && (
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveSubTab('fefo')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                activeSubTab === 'fefo'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Multi-Gudang &amp; FEFO ({state.batches.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('fleet_do')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                activeSubTab === 'fleet_do'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Manifest Armada &amp; Surat Jalan DO ({state.deliveryOrders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('grn_karantina')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                activeSubTab === 'grn_karantina'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>GRN &amp; Karantina ({state.principalPos.filter(p => p.status === 'ORDERED').length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('po_grn')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                activeSubTab === 'po_grn'
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>PO Prinsipal &amp; GRN ({state.principalPos.length})</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 flex-1 min-w-[240px] justify-end flex-wrap">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeSubTab === 'fefo'
                  ? 'Cari batch FEFO, SKU, nama produk, lokasi bin...'
                  : activeSubTab === 'fleet_do'
                  ? 'Cari No. DO, No. SO, outlet, sopir, nopol...'
                  : 'Cari No. PO, No. GRN, prinsipal, batch FEFO...'
              }
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {activeSubTab === 'fleet_do' && (
            <select
              value={deliveryStatusFilter}
              onChange={(e) => setDeliveryStatusFilter(e.target.value as 'ALL' | DeliveryStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">Semua Status DO</option>
              <option value="PICKING">Picking</option>
              <option value="LOADED">Loaded</option>
              <option value="ON_DELIVERY">On Delivery</option>
              <option value="DELIVERED_EPOD">Delivered e-POD</option>
            </select>
          )}

          {activeSubTab === 'po_grn' && (
            <select
              value={poStatusFilter}
              onChange={(e) => setPoStatusFilter(e.target.value as 'ALL' | PrincipalPoStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">Semua Status PO</option>
              <option value="ORDERED">Ordered (Menunggu GRN)</option>
              <option value="RECEIVED_GRN">Diterima (GRN Selesai)</option>
            </select>
          )}
        </div>
      </div>

      {/* ====================================================================
          SUB-TAB 1: MULTI-GUDANG & FEFO
      ==================================================================== */}
      {activeSubTab === 'fefo' && (
        <div className="space-y-5">
          {/* 4 Warehouse Location Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {warehouseSummaries.map((wh) => {
              const isSelected = selectedWhFilter === wh.meta.code;
              return (
                <div
                  key={wh.meta.code}
                  onClick={() =>
                    setSelectedWhFilter(isSelected ? 'ALL' : wh.meta.code)
                  }
                  className={`p-4 rounded-2xl bg-white dark:bg-slate-900 border transition cursor-pointer ${
                    isSelected
                      ? 'border-cyan-500 ring-2 ring-cyan-500/30 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-cyan-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-[10.5px] font-bold border ${wh.meta.accentBg} ${wh.meta.accentText} ${wh.meta.accentBorder}`}
                    >
                      {wh.meta.code}
                    </span>
                    <span className="text-[10.5px] font-mono text-slate-500">
                      {wh.batchCount} Batch
                    </span>
                  </div>
                  <h4 className="font-bold text-sm mt-2">{wh.meta.title}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                    {wh.meta.subtitle}
                  </p>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Stok Fisik</span>
                      <span className="font-mono font-bold">{wh.totalOnHand} Koli</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 block">Tereservasi DO</span>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                        {wh.totalReserved} Koli
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* FEFO Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold flex items-center gap-2">
                <Package className="w-4 h-4 text-cyan-500" />
                <span>
                  Antrean Stok Batch Prioritas FEFO (First Expired, First Out) —{' '}
                  {selectedWhFilter === 'ALL' ? 'Semua Gudang' : selectedWhFilter}
                </span>
              </div>
              <button
                type="button"
                onClick={runKanvaserAutoSettlement}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Auto-Settlement Kanvaser (VAN_WH)
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Prioritas &amp; Batch No</th>
                    <th className="py-3 px-3">Produk &amp; SKU</th>
                    <th className="py-3 px-3">Lokasi Gudang / Bin</th>
                    <th className="py-3 px-3">Kedaluwarsa (ED)</th>
                    <th className="py-3 px-3 text-right">Fisik</th>
                    <th className="py-3 px-3 text-right">Reservasi DO</th>
                    <th className="py-3 px-3 text-right">Tersedia</th>
                    <th className="py-3 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                      Mutasi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {filteredBatches.map((b, idx) => {
                    const available = Math.max(0, b.qtyOnHand - b.qtyReserved);
                    return (
                      <tr key={b.id} className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono text-[10px] font-extrabold ${
                                b.condition === 'QUARANTINE'
                                  ? 'bg-rose-500/20 text-rose-500'
                                  : b.condition === 'NEAR_EXPIRY'
                                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                  : 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <div>
                              <div className="font-mono font-bold text-slate-900 dark:text-white">
                                {b.batchNo}
                              </div>
                              <div className="text-[10px] font-bold">
                                {b.condition === 'NEAR_EXPIRY' ? (
                                  <span className="text-amber-600 dark:text-amber-400">
                                    FEFO PRIORITAS (Near ED)
                                  </span>
                                ) : b.condition === 'QUARANTINE' ? (
                                  <span className="text-rose-500">KARANTINA (Terkunci)</span>
                                ) : (
                                  <span className="text-emerald-600 dark:text-emerald-400">
                                    Layak Jual
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold">{b.productName}</div>
                          <div className="font-mono text-[10.5px] text-slate-500">{b.sku}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10.5px] font-bold border ${WAREHOUSE_META[b.warehouse].accentBg} ${WAREHOUSE_META[b.warehouse].accentText} ${WAREHOUSE_META[b.warehouse].accentBorder}`}
                          >
                            {b.warehouse}
                          </span>
                          <div className="text-[10.5px] text-slate-500 mt-0.5">{b.binLocation}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono">
                          <div className="font-bold">{b.expiryLabel}</div>
                          <div
                            className={`text-[10.5px] ${
                              b.daysToExpiry <= 90 ? 'text-rose-500 font-bold' : 'text-slate-500'
                            }`}
                          >
                            Sisa {b.daysToExpiry} hari
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold">
                          {b.qtyOnHand} {b.uom}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                          {b.qtyReserved} {b.uom}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {available} {b.uom}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                          <button
                            type="button"
                            onClick={() => {
                              setTransferBatch(b);
                              setTransferTargetWh(b.warehouse === 'MAIN_WH' ? 'VAN_WH' : 'MAIN_WH');
                              setTransferQty(Math.min(20, Math.max(1, available)));
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" /> Mutasi
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 2: MANIFEST ARMADA & SURAT JALAN (DO)
      ==================================================================== */}
      {activeSubTab === 'fleet_do' && (
        <div className="space-y-5">
          {/* Manifest Fleet Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.manifests.map((m) => {
              const loadPct = Math.min(100, Math.round((m.totalKoli / Math.max(1, m.capacityKoli)) * 100));
              const linkedDos = state.deliveryOrders.filter((d) => d.manifestNo === m.manifestNo);
              const makeManifestDoc = () => buildFleetManifestPrintDoc(m, linkedDos);
              return (
                <div
                  key={m.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-cyan-600 dark:text-cyan-400">
                      {m.manifestNo}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        m.status === 'IN_TRANSIT'
                          ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                          : m.status === 'COMPLETED'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <div>
                    <div className="font-bold text-sm">
                      {m.vehicleLabel} ({m.vehiclePlate})
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                      <User className="w-3 h-3 text-cyan-500" /> {m.driverName} • {m.routeZone}
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-mono mb-1">
                      <span>{m.doCount} Surat Jalan (DO)</span>
                      <span className="font-bold">
                        {m.totalKoli}/{m.capacityKoli} Koli ({loadPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${loadPct}%` }} />
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPrintDoc(makeManifestDoc())}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-[10.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Printer className="w-3 h-3" /> Cetak
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadB2bDocumentPdf(makeManifestDoc(), 'A4');
                        showToast(`PDF Manifest ${m.manifestNo} berhasil diunduh.`, 'success');
                      }}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-700 dark:text-indigo-300 hover:text-white text-[10.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => shareB2bDocumentWhatsApp(makeManifestDoc(), showToast)}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 text-[10.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <MessageCircle className="w-3 h-3" /> WA
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Delivery Orders Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">No. DO &amp; Referensi SO</th>
                    <th className="py-3.5 px-3">Outlet Tujuan &amp; Muatan</th>
                    <th className="py-3.5 px-3">Armada / Sopir</th>
                    <th className="py-3.5 px-3">Batch FEFO &amp; Nilai</th>
                    <th className="py-3.5 px-3 text-center">Status Pengiriman</th>
                    <th className="py-3.5 px-4 text-right sticky right-0 z-20 bg-slate-50 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.08)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.4)]">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {filteredDos.map((d) => (
                    <tr key={d.id} className="group hover:bg-cyan-50/40 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                          {d.doNumber}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">Ref: {d.soNumber}</div>
                        <div className="text-[10.5px] text-slate-400">{d.date} • {d.warehouseSource}</div>
                      </td>

                      <td className="py-3.5 px-3 max-w-[260px]">
                        <div className="font-bold text-slate-900 dark:text-white">{d.outletName}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">{d.itemsSummary}</div>
                        <div className="text-[10.5px] font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
                          {d.totalKoli} Koli • Rute {d.routeArea}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-bold">{d.vehicleLabel}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {d.vehiclePlate} • {d.driverName}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                          {d.batchPicked}
                        </div>
                        <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                          {formatIDR(d.totalOrderValue)}
                        </div>
                        {d.invoiceNumber && (
                          <div className="text-[10.5px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                            Faktur: {d.invoiceNumber}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        {getDeliveryStatusBadge(d.status)}
                        {d.epodReceiver && (
                          <div className="text-[10px] text-slate-500 mt-1">
                            Diterima: {d.epodReceiver}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-cyan-50/90 dark:group-hover:bg-slate-800/95 border-l border-slate-100 dark:border-slate-800/80 shadow-[-6px_0_10px_-4px_rgba(15,23,42,0.06)] dark:shadow-[-6px_0_12px_-4px_rgba(0,0,0,0.35)]">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const outlet = state.outlets.find((o) => o.id === d.outletId);
                              setPrintDoc(buildDeliveryOrderPrintDoc(d, outlet));
                            }}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            title="Cetak / Print Preview Surat Jalan (DO)"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const outlet = state.outlets.find((o) => o.id === d.outletId);
                              downloadB2bDocumentPdf(buildDeliveryOrderPrintDoc(d, outlet), 'A4');
                              showToast(`PDF Surat Jalan ${d.doNumber} berhasil diunduh.`, 'success');
                            }}
                            className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-600 dark:text-indigo-300 hover:text-white transition cursor-pointer"
                            title="Download PDF Surat Jalan (DO)"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const outlet = state.outlets.find((o) => o.id === d.outletId);
                              shareB2bDocumentWhatsApp(buildDeliveryOrderPrintDoc(d, outlet), showToast);
                            }}
                            className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-300 hover:text-slate-950 transition cursor-pointer"
                            title="Kirim Surat Jalan via WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>

                          {(d.status === 'PICKING' || d.status === 'LOADED') && (
                            <button
                              type="button"
                              onClick={() => advanceDoStatus(d.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500 text-indigo-700 dark:text-indigo-300 hover:text-white border border-indigo-500/35 text-[11px] font-bold cursor-pointer transition"
                            >
                              {d.status === 'PICKING' ? 'Muat Truk' : 'Berangkatkan'}
                            </button>
                          )}

                          {d.status !== 'DELIVERED_EPOD' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEpodTargetDo(d);
                                setEpodReceiver('');
                                setEpodShortQty(0);
                                setEpodNotes('Barang diterima lengkap sesuai segel & batch FEFO.');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold flex items-center gap-1 shadow-sm cursor-pointer"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" /> Konfirmasi e-POD
                            </button>
                          )}

                          {d.status === 'DELIVERED_EPOD' && (
                            <button
                              type="button"
                              onClick={() => setCnTargetDo(d)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-600 dark:text-rose-300 hover:text-white border border-rose-500/35 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                              title="Ajukan Retur Penjualan / Credit Note dari DO ini"
                            >
                              <RotateCcw className="w-3 h-3" /> Retur / CN
                            </button>
                          )}

                          {d.status === 'DELIVERED_EPOD' && d.invoiceNumber && onNavigateToBilling && canSwitchDivisions && (
                            <button
                              type="button"
                              onClick={() => onNavigateToBilling(d.invoiceNumber!)}
                              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 text-cyan-700 dark:text-cyan-300 hover:text-slate-950 border border-cyan-500/35 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                            >
                              <span>Lihat Faktur AR</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 2.5: GRN & QUARANTINE_WH MONITOR (Gudang Karantina & Retur QC)
      ==================================================================== */}
      {activeSubTab === 'grn_karantina' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="font-bold text-sm flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" /> Gudang Karantina &amp; Konfirmasi GRN Inbound Prinsipal
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Konfirmasi penerimaan fisik barang dari PO Prinsipal ke MAIN_WH atau pantau stok rusak/karantina di QUARANTINE_WH.
              </p>
            </div>
          </div>

          {/* Konfirmasi GRN Queue */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-bold text-xs flex items-center gap-2">
              <PackagePlus className="w-4 h-4 text-emerald-500" />
              <span>Antrean PO Menunggu Konfirmasi GRN ({state.principalPos.filter(p => p.status === 'ORDERED').length})</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">No. PO</th>
                    <th className="py-3 px-3">Prinsipal</th>
                    <th className="py-3 px-3">Item &amp; Est. Batch</th>
                    <th className="py-3 px-3 text-right">Total Nilai</th>
                    <th className="py-3 px-4 text-right">Aksi GRN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {state.principalPos.filter(p => p.status === 'ORDERED').length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Tidak ada PO Prinsipal dalam status ORDERED (menunggu GRN).
                      </td>
                    </tr>
                  ) : (
                    state.principalPos.filter(p => p.status === 'ORDERED').map(po => (
                      <tr key={po.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-mono font-bold text-cyan-600 dark:text-cyan-400">{po.poNumber}</td>
                        <td className="py-3 px-3 font-semibold">{po.principalName}</td>
                        <td className="py-3 px-3">
                          {po.items.map(it => (
                            <div key={it.id} className="font-mono text-[11px]">
                              {it.productName} ({it.qty} {it.uom}) • Batch: {it.estimatedBatchNo}
                            </div>
                          ))}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold">{formatIDR(po.totalAmount)}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setGrnTargetPo(po);
                              setGrnSupplierRef(`SJ-PRIN-${po.poNumber}`);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] shadow cursor-pointer inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Konfirmasi GRN
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* QUARANTINE_WH Monitor */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-bold text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              <span>Gudang Karantina &amp; Retur QC ({state.batches.filter(b => b.warehouse === 'QUARANTINE_WH' || b.condition === 'QUARANTINE').length} Batch)</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Batch Karantina</th>
                    <th className="py-3 px-3">Produk &amp; SKU</th>
                    <th className="py-3 px-3">Lokasi Bin</th>
                    <th className="py-3 px-3 text-right">Qty Karantina</th>
                    <th className="py-3 px-4 text-right">Status QC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {state.batches.filter(b => b.warehouse === 'QUARANTINE_WH' || b.condition === 'QUARANTINE').length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Tidak ada stok di Gudang Karantina. Semua barang layak jual.
                      </td>
                    </tr>
                  ) : (
                    state.batches.filter(b => b.warehouse === 'QUARANTINE_WH' || b.condition === 'QUARANTINE').map(b => (
                      <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-mono font-bold text-rose-500">{b.batchNo}</td>
                        <td className="py-3 px-3">
                          <div className="font-bold">{b.productName}</div>
                          <div className="font-mono text-[10.5px] text-slate-500">{b.sku}</div>
                        </td>
                        <td className="py-3 px-3 font-mono">{b.binLocation}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold">{b.qtyOnHand} {b.uom}</td>
                        <td className="py-3 px-4 text-right">
                          <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold text-[10.5px] border border-rose-500/35">
                            KARANTINA RETUR
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 3: PO PRINSIPAL -> GRN (BATCH FEFO MAIN_WH + AP + AUTO-GL)
      ==================================================================== */}
      {activeSubTab === 'po_grn' && (
        <div className="space-y-5">
          {/* 3 Summary Cards Inbound & AP */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">PO Menunggu Kedatangan (ORDERED)</p>
                <h4 className="text-xl font-bold font-mono mt-1 text-amber-600 dark:text-amber-400">
                  {state.principalPos.filter((p) => p.status === 'ORDERED').length} PO Aktif
                </h4>
                <span className="text-[11px] text-slate-500">Siap konfirmasi GRN ke MAIN_WH</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">GRN Selesai (Batch FEFO MAIN_WH)</p>
                <h4 className="text-xl font-bold font-mono mt-1 text-emerald-600 dark:text-emerald-400">
                  {state.principalPos.filter((p) => p.status === 'RECEIVED_GRN').length} Dokumen GRN
                </h4>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                  Auto-GL Dr 1301 (+1401) / Cr 2101
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">Utang Usaha Prinsipal Tercatat (AP)</p>
                <h4 className="text-xl font-bold font-mono mt-1 text-indigo-600 dark:text-indigo-400">
                  {formatIDR(
                    state.supplierPayables.reduce(
                      (s, ap) => s + Math.max(0, ap.totalAmount - ap.paidAmount),
                      0
                    )
                  )}
                </h4>
                <span className="text-[11px] text-slate-500">
                  {state.supplierPayables.length} Faktur AP Akun 2101
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* PO Prinsipal & GRN Table */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
              <div className="font-bold text-sm flex items-center gap-2">
                <PackagePlus className="w-4 h-4 text-emerald-500" />
                Daftar Purchase Order (PO) Prinsipal &amp; Penerimaan Gudang (GRN)
              </div>
              <button
                type="button"
                onClick={openCreatePoModal}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> + Buat PO ke Prinsipal
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">No. PO &amp; Tanggal</th>
                    <th className="py-3.5 px-3">Prinsipal / Supplier &amp; TOP</th>
                    <th className="py-3.5 px-3">Produk, Batch &amp; Est. ED</th>
                    <th className="py-3.5 px-3 text-right">DPP &amp; PPN Masukan</th>
                    <th className="py-3.5 px-3 text-center">Status &amp; Ref GRN</th>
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
                          <div className="font-bold text-slate-900 dark:text-white">{po.principalName}</div>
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
                          <div className="text-[10.5px] text-slate-500">
                            DPP: {formatIDR(po.subtotal)}
                          </div>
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
                              <Clock className="w-3 h-3" /> Ordered
                            </span>
                          )}
                          {po.grnReceivedBy && (
                            <div className="text-[10px] text-slate-500 mt-1">
                              PIC: {po.grnReceivedBy}
                            </div>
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

                            {po.status === 'ORDERED' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setGrnTargetPo(po);
                                  setGrnReceivedBy('H. Rahmat (Kepala Gudang MAIN_WH)');
                                  setGrnSupplierRef('');
                                  setGrnBinLocation('RAK-MAIN-A08');
                                  setGrnNotes('Fisik lengkap & ED sesuai PO, masuk batch FEFO MAIN_WH.');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold flex items-center gap-1 shadow cursor-pointer"
                              >
                                <FileCheck2 className="w-3.5 h-3.5" /> Konfirmasi GRN
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setPrintDoc(buildGrnPrintDoc(po))}
                                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 text-cyan-700 dark:text-cyan-300 hover:text-slate-950 border border-cyan-500/35 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                                  title="Cetak Bukti Terima Barang (GRN)"
                                >
                                  <FileCheck2 className="w-3.5 h-3.5" /> Cetak GRN
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    downloadB2bDocumentPdf(buildGrnPrintDoc(po), 'A4');
                                    showToast(`PDF Bukti GRN ${po.grnNumber} berhasil diunduh.`, 'success');
                                  }}
                                  className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 transition cursor-pointer"
                                  title="Download PDF Bukti GRN"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              </>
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
        </div>
      )}

      {/* MODAL TRANSFER BATCH ANTAR GUDANG */}
      {transferBatch && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTransferBatch(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-cyan-400" /> Mutasi Batch {transferBatch.batchNo}
              </h3>
              <button
                type="button"
                onClick={() => setTransferBatch(null)}
                className="p-1 rounded-lg bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="font-bold">{transferBatch.productName}</div>
                <div className="text-slate-500 mt-0.5">
                  Asal: <strong>{transferBatch.warehouse}</strong> • Fisik: {transferBatch.qtyOnHand}{' '}
                  {transferBatch.uom}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Gudang Tujuan
                </label>
                <select
                  value={transferTargetWh}
                  onChange={(e) => setTransferTargetWh(e.target.value as WarehouseCode)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                >
                  {(['MAIN_WH', 'DEPO_WH', 'VAN_WH', 'QUARANTINE_WH'] as WarehouseCode[])
                    .filter((c) => c !== transferBatch.warehouse)
                    .map((c) => (
                      <option key={c} value={c}>
                        {c} — {WAREHOUSE_META[c].title}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Jumlah Dipindah ({transferBatch.uom})
                </label>
                <input
                  type="number"
                  min={1}
                  max={transferBatch.qtyOnHand}
                  value={transferQty}
                  onChange={(e) => setTransferQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferBatch(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    transferBatchStock(transferBatch.id, transferTargetWh, transferQty);
                    setTransferBatch(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold cursor-pointer"
                >
                  Eksekusi Mutasi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL + BUAT SURAT JALAN (DO) */}
      {showCreateDoModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowCreateDoModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <FileText className="w-5 h-5 text-cyan-400" /> Terbitkan Surat Jalan (DO) &amp; Reservasi FEFO
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateDoModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCreateDo} className="p-6 space-y-4 text-xs">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDoCreateMode('from_so')}
                  className={`flex-1 py-2 rounded-xl font-bold border transition cursor-pointer ${
                    doCreateMode === 'from_so'
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent'
                  }`}
                >
                  Dari SO Approved ({approvedSosReady.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDoCreateMode('manual')}
                  className={`flex-1 py-2 rounded-xl font-bold border transition cursor-pointer ${
                    doCreateMode === 'manual'
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent'
                  }`}
                >
                  DO Manual / Kanvaser
                </button>
              </div>

              {doCreateMode === 'from_so' ? (
                <div className="space-y-3">
                  {approvedSosReady.length === 0 ? (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">
                      Tidak ada Sales Order berstatus APPROVED saat ini. Buat &amp; Approve SO di tab Sales Order atau gunakan mode DO Manual.
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                        Pilih Sales Order Approved
                      </label>
                      <select
                        value={selectedApprovedSoId}
                        onChange={(e) => setSelectedApprovedSoId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                      >
                        {approvedSosReady.map((so) => (
                          <option key={so.id} value={so.id}>
                            {so.soNumber} — {so.outletName} ({formatIDR(so.totalAmount)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Outlet Tujuan
                    </label>
                    <select
                      value={doForm.outletId}
                      onChange={(e) => setDoForm({ ...doForm, outletId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                      {state.outlets.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.code} — {o.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                        SKU Barang
                      </label>
                      <select
                        value={doForm.sku}
                        onChange={(e) => setDoForm({ ...doForm, sku: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                      >
                        {state.priceMatrix.map((pm) => (
                          <option key={pm.id} value={pm.sku}>
                            {pm.productName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                        Qty (Koli)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={doForm.qty}
                        onChange={(e) => setDoForm({ ...doForm, qty: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Gudang Asal
                  </label>
                  <select
                    value={doForm.warehouseSource}
                    onChange={(e) =>
                      setDoForm({ ...doForm, warehouseSource: e.target.value as WarehouseCode })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  >
                    <option value="MAIN_WH">MAIN_WH (Gudang Induk)</option>
                    <option value="DEPO_WH">DEPO_WH (Depo Regional)</option>
                    <option value="VAN_WH">VAN_WH (Kanvaser)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Manifest Armada
                  </label>
                  <select
                    value={doForm.manifestNo}
                    onChange={(e) => setDoForm({ ...doForm, manifestNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  >
                    {state.manifests.map((m) => (
                      <option key={m.id} value={m.manifestNo}>
                        {m.manifestNo} — {m.vehiclePlate} ({m.driverName})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateDoModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={doCreateMode === 'from_so' && !selectedApprovedSoId}
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-bold shadow cursor-pointer"
                >
                  Terbitkan DO &amp; Reservasi FEFO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL + MANIFEST ARMADA */}
      {showManifestModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowManifestModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Car className="w-4 h-4 text-cyan-400" /> Buat Manifest Armada Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowManifestModal(false)}
                className="p-1 rounded-lg bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitManifest} className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Nama Kendaraan
                  </label>
                  <input
                    type="text"
                    value={manifestForm.vehicleLabel}
                    onChange={(e) => setManifestForm({ ...manifestForm, vehicleLabel: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Plat Nomor
                  </label>
                  <input
                    type="text"
                    value={manifestForm.vehiclePlate}
                    onChange={(e) => setManifestForm({ ...manifestForm, vehiclePlate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Sopir / Driver
                  </label>
                  <input
                    type="text"
                    value={manifestForm.driverName}
                    onChange={(e) => setManifestForm({ ...manifestForm, driverName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Kapasitas (Koli)
                  </label>
                  <input
                    type="number"
                    min={50}
                    value={manifestForm.capacityKoli}
                    onChange={(e) =>
                      setManifestForm({ ...manifestForm, capacityKoli: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Zona Rute Pengiriman
                </label>
                <input
                  type="text"
                  value={manifestForm.routeZone}
                  onChange={(e) => setManifestForm({ ...manifestForm, routeZone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManifestModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold cursor-pointer"
                >
                  Simpan Manifest
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI e-POD (SYNC STOK FEFO + TERBIT FAKTUR AR + AUTO-GL) */}
      {epodTargetDo && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEpodTargetDo(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-900 to-cyan-950 text-white flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-emerald-300 font-bold">
                  {epodTargetDo.doNumber} • {epodTargetDo.soNumber}
                </div>
                <h3 className="font-bold text-base">Konfirmasi e-POD Selesai ({epodTargetDo.outletName})</h3>
              </div>
              <button
                type="button"
                onClick={() => setEpodTargetDo(null)}
                className="p-1.5 rounded-xl bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmEpodSubmit} className="p-6 space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Otomatisasi End-to-End Saat e-POD Dikonfirmasi:
                </div>
                <ul className="list-disc pl-4 text-[11px] space-y-0.5">
                  <li>Memotong stok fisik batch FEFO ({epodTargetDo.batchPicked}) di gudang</li>
                  <li>
                    Menerbitkan Faktur AR baru senilai{' '}
                    <strong>{formatIDR(epodTargetDo.totalOrderValue)}</strong> di tab Tagihan &amp; QRIS/Giro
                  </li>
                  <li>
                    Auto-Posting Jurnal Pendapatan (Dr 1201 AR / Cr 4101)
                    {(epodTargetDo.taxAmount ??
                      state.salesOrders.find((s) => s.soNumber === epodTargetDo.soNumber)?.taxAmount ??
                      0) > 0 && (
                      <>
                        {' '}
                        &amp; Pemisahan PPN Keluaran 11% (Cr 2102)
                      </>
                    )}{' '}
                    &amp; HPP (Dr 5101 / Cr 1301) ke Finance GL
                  </li>
                </ul>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Nama Penerima di Toko (Tanda Tangan Digital)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Bpk. Budi / Kepala Gudang Outlet"
                  value={epodReceiver}
                  onChange={(e) => setEpodReceiver(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Selisih Kurang Kirim / Short-Ship (Koli)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={epodTargetDo.totalKoli}
                    value={epodShortQty}
                    onChange={(e) => setEpodShortQty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Total Muatan DO
                  </label>
                  <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono font-bold">
                    {epodTargetDo.totalKoli} Koli ({formatIDR(epodTargetDo.totalOrderValue)})
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Catatan Serah Terima e-POD
                </label>
                <input
                  type="text"
                  value={epodNotes}
                  onChange={(e) => setEpodNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEpodTargetDo(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" /> Selesaikan e-POD &amp; Terbitkan Faktur AR
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL BUAT PO PRINSIPAL / SUPPLIER */}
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

              {/* SKU Rows */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">
                    Daftar Produk, Harga Beli &amp; Estimasi Batch FEFO
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextSku = state.priceMatrix[poRows.length % state.priceMatrix.length] || state.priceMatrix[0];
                      setPoRows((prev) => [
                        ...prev,
                        {
                          sku: nextSku.sku,
                          qty: 40,
                          buyPrice: nextSku.baseCost,
                          estimatedBatchNo: `BATCH-${nextSku.sku.split('-')[1] || 'IN'}-${prev.length + 1}`,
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
                                      estimatedBatchNo: `BATCH-${skuVal.split('-')[1] || 'IN'}-${idx + 1}`,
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
                              prev.map((r, i) => (i === idx ? { ...r, qty: Number(e.target.value) } : r))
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
                              prev.map((r, i) => (i === idx ? { ...r, buyPrice: Number(e.target.value) } : r))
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
                    DPP Persediaan (1301): <strong className="font-mono text-slate-800 dark:text-slate-200">{formatIDR(poPreviewTotals.subtotal)}</strong>
                    {poIncludePpn && (
                      <>
                        {' '}• PPN Masukan (1401): <strong className="font-mono text-indigo-600 dark:text-indigo-400">{formatIDR(poPreviewTotals.taxAmount)}</strong>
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

      {/* MODAL KONFIRMASI TERIMA BARANG (GRN -> MAIN_WH FEFO + AP + AUTO-GL) */}
      {grnTargetPo && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setGrnTargetPo(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-950 via-slate-900 to-cyan-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-400" /> Konfirmasi Terima Barang (GRN):{' '}
                {grnTargetPo.poNumber}
              </h3>
              <button
                type="button"
                onClick={() => setGrnTargetPo(null)}
                className="p-1 rounded-lg bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmGrnSubmit} className="p-6 space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Otomatisasi Inbound PO &rarr; GRN Saat Dikonfirmasi:
                </div>
                <ul className="list-disc pl-4 text-[11px] space-y-0.5">
                  <li>
                    Mendaftarkan{' '}
                    <strong>{grnTargetPo.items.map((i) => i.estimatedBatchNo).join(', ')}</strong> ke
                    gudang utama <strong>MAIN_WH</strong> (urut prioritas FEFO)
                  </li>
                  <li>
                    Mencatat Utang Usaha (AP) ke {grnTargetPo.principalName} senilai{' '}
                    <strong>{formatIDR(grnTargetPo.totalAmount)}</strong>
                  </li>
                  <li>
                    {grnTargetPo.taxAmount > 0
                      ? `Auto-GL: Dr 1301 Persediaan (${formatIDR(grnTargetPo.subtotal)}) + Dr 1401 PPN Masukan 11% (${formatIDR(grnTargetPo.taxAmount)}) / Cr 2101 Utang Usaha (${formatIDR(grnTargetPo.totalAmount)})`
                      : `Auto-GL: Dr 1301 Persediaan / Cr 2101 Utang Usaha (${formatIDR(grnTargetPo.totalAmount)})`}
                  </li>
                </ul>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Nama Penerima Gudang (MAIN_WH)
                </label>
                <input
                  type="text"
                  required
                  value={grnReceivedBy}
                  onChange={(e) => setGrnReceivedBy(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    No. Surat Jalan Pabrik / Supplier
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: SJ-IND-99021"
                    value={grnSupplierRef}
                    onChange={(e) => setGrnSupplierRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    Lokasi Bin Rak MAIN_WH
                  </label>
                  <input
                    type="text"
                    required
                    value={grnBinLocation}
                    onChange={(e) => setGrnBinLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Catatan Pemeriksaan QC &amp; Penerimaan
                </label>
                <input
                  type="text"
                  value={grnNotes}
                  onChange={(e) => setGrnNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setGrnTargetPo(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" /> Konfirmasi GRN &amp; Posting AP / GL
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RETUR PENJUALAN / CREDIT NOTE (DARI DO e-POD) */}
      <B2bCreditNoteModal
        isOpen={Boolean(cnTargetDo)}
        deliveryOrder={cnTargetDo}
        onClose={() => setCnTargetDo(null)}
        onSuccess={(createdCn) => {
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
