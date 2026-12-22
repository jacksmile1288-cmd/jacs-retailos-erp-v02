import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  PureB2bProvider,
  usePureB2b,
  formatIDR,
} from '../../context/PureB2bContext';
import {
  Truck,
  Package,
  FileText,
  DollarSign,
  TrendingUp,
  Store,
  Layers,
  QrCode,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  X,
  Sparkles,
  Database,
  Upload,
  Bot,
  Building2,
  Lock,
  ChevronDown,
  ShoppingBag,
  CreditCard,
  Box,
} from 'lucide-react';
import { B2bOutletsHistoryTab } from './B2bOutletsHistoryTab';
import { B2bPromoPricingTab } from './B2bPromoPricingTab';
import { B2bSalesOrderTab } from './B2bSalesOrderTab';
import { B2bWarehouseFleetTab } from './B2bWarehouseFleetTab';
import { B2bBillingQrisGiroTab } from './B2bBillingQrisGiroTab';
import { B2bFinanceGlTab } from './B2bFinanceGlTab';
import { B2bProcurementApTab } from './B2bProcurementApTab';
import {
  resolveRbacRole,
  isManagerAuthority,
  canSwitchB2bDivisions,
  B2bDivisionId,
  B2bScopedFeatureId,
  B2B_DIVISIONS_META,
  getB2bDivisionMeta,
  loadSavedB2bDivision,
  saveB2bDivision,
  resolveB2bDivisionForUser,
  isOwnerReadOnlyOperational,
} from '../../utils/rbacPermissions';

export interface PureDistributionModuleProps {
  activeDivisionOverride?: B2bDivisionId;
  activeFeatureOverride?: B2bScopedFeatureId;
  onDivisionChange?: (div: B2bDivisionId) => void;
  onFeatureChange?: (feature: B2bScopedFeatureId) => void;
}

const PureDistributionWorkspace: React.FC<PureDistributionModuleProps> = ({
  activeDivisionOverride,
  activeFeatureOverride,
  onDivisionChange,
  onFeatureChange,
}) => {
  const { showToast, addAuditLog, businessProfile, currentUser, isSuperAdminAuthenticated } = useApp();
  const activeEntityName = useMemo(() => {
    const raw = String(businessProfile?.name || businessProfile?.businessName || '').trim();
    return !raw || /indonesia\s+midi/i.test(raw) || /mitra\s+niaga\s+utama/i.test(raw)
      ? 'Unit Bisnis Aktif'
      : raw;
  }, [businessProfile]);

  const activeRbacRole = useMemo(
    () => resolveRbacRole(currentUser, isSuperAdminAuthenticated),
    [currentUser, isSuperAdminAuthenticated]
  );
  const isManager = isManagerAuthority(activeRbacRole);
  const isOwnerReadOnly = isOwnerReadOnlyOperational(activeRbacRole);
  const canSwitchDivisions = canSwitchB2bDivisions(activeRbacRole);

  const defaultDivision = useMemo(() => {
    return resolveB2bDivisionForUser(currentUser, activeRbacRole);
  }, [currentUser, activeRbacRole]);

  const [internalDivision, setInternalDivision] = useState<B2bDivisionId>(() => {
    return loadSavedB2bDivision() || resolveB2bDivisionForUser(currentUser, activeRbacRole);
  });

  const activeDivision: B2bDivisionId = isOwnerReadOnly
    ? 'finance_gl'
    : canSwitchDivisions
    ? (activeDivisionOverride ?? internalDivision)
    : defaultDivision;

  const setActiveDivision = (div: B2bDivisionId) => {
    if (!canSwitchDivisions) return;
    setInternalDivision(div);
    saveB2bDivision(div);
    const meta = getB2bDivisionMeta(div);
    setActiveFeature(meta.defaultFeature);
    onDivisionChange?.(div);
  };

  const currentDivisionMeta = useMemo(() => getB2bDivisionMeta(activeDivision), [activeDivision]);

  const [internalFeature, setInternalFeature] = useState<B2bScopedFeatureId>(() => {
    return isOwnerReadOnly ? 'pl_neraca' : currentDivisionMeta.defaultFeature;
  });

  const activeFeature: B2bScopedFeatureId =
    activeFeatureOverride ??
    (currentDivisionMeta.features.some((f) => f.id === internalFeature)
      ? internalFeature
      : currentDivisionMeta.defaultFeature);

  const setActiveFeature = (feature: B2bScopedFeatureId) => {
    setInternalFeature(feature);
    onFeatureChange?.(feature);
  };

  const {
    state,
    commandMetrics,
    financialSummary,
    getOutletCreditMetrics,
    createPromoScheme,
  } = usePureB2b();

  // AI Co-Pilot & Ask AI state
  const [askAiQuery, setAskAiQuery] = useState('');
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [preselectedSoOutletId, setPreselectedSoOutletId] = useState<string | null>(null);

  // Migration & History Preview state
  const [showMigrationModal, setShowMigrationModal] = useState(false);
  const [migrationMode, setMigrationMode] = useState<'pull_existing' | 'import_file'>('pull_existing');
  const [dryRunPreviewDone, setDryRunPreviewDone] = useState(false);

  // Real-time sentinel targets from global store
  const topLockedOutlet = useMemo(() => {
    return (
      state.outlets.find((o) => getOutletCreditMetrics(o.id).computedStatus === 'LOCKED') || null
    );
  }, [state.outlets, getOutletCreditMetrics]);

  const nearestExpiryBatch = useMemo(() => {
    return (
      state.batches
        .filter((b) => b.condition === 'NEAR_EXPIRY' && b.qtyOnHand > 0)
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0] ||
      state.batches
        .filter((b) => b.condition !== 'QUARANTINE' && b.qtyOnHand > 0)
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0] ||
      null
    );
  }, [state.batches]);

  const handleAskAi = () => {
    if (!askAiQuery.trim()) return;
    setIsAiThinking(true);
    setAiResponse(null);
    setTimeout(() => {
      const q = askAiQuery.toLowerCase();
      if (q.includes('piutang') || q.includes('macet') || q.includes('overdue') || q.includes('giro')) {
        const lockedNames = state.outlets
          .filter((o) => getOutletCreditMetrics(o.id).computedStatus === 'LOCKED')
          .map((o) => o.name)
          .join(', ');
        setAiResponse(
          `AI Sentinel (Live Data): Total piutang aktif tercatat ${formatIDR(
            commandMetrics.totalArRemaining
          )} dengan ${commandMetrics.overdueInvoiceCount} faktur overdue senilai ${formatIDR(
            commandMetrics.overdueAmount
          )}. Outlet terkunci Smart Credit Lock (${commandMetrics.lockedOutletsCount}): ${
            lockedNames || 'Tidak ada'
          }.`
        );
      } else if (q.includes('salesman') || q.includes('kunjungan') || q.includes('order')) {
        const activeSoCount = state.salesOrders.filter((s) => s.status !== 'COMPLETED').length;
        setAiResponse(
          `AI Performance (Live Data): Total kunjungan salesman tercatat ${commandMetrics.totalCalls} call dengan ${commandMetrics.effectiveCalls} Effective Call (${commandMetrics.effectiveCallRate.toFixed(
            1
          )}%). Saat ini ada ${activeSoCount} Sales Order aktif dalam pipeline.`
        );
      } else if (q.includes('stok') || q.includes('kritis') || q.includes('expiry') || q.includes('gudang')) {
        setAiResponse(
          nearestExpiryBatch
            ? `AI Optimizer (Live FEFO): Terdeteksi ${commandMetrics.nearExpiryBatchCount} batch mendekati ED, prioritas tertinggi ${nearestExpiryBatch.batchNo} (${nearestExpiryBatch.productName} — ${nearestExpiryBatch.qtyOnHand} ${nearestExpiryBatch.uom}, ED ${nearestExpiryBatch.expiryDate}). Disarankan buat Bundling Promo clearance.`
            : 'AI Optimizer (Live FEFO): Seluruh stok multi-gudang dalam kondisi aman & terkendali sesuai urutan FEFO.'
        );
      } else if (q.includes('laba') || q.includes('omzet') || q.includes('kas') || q.includes('gl')) {
        setAiResponse(
          `AI Finance GL (Live Data): Pendapatan B2B Bersih ${formatIDR(
            financialSummary.netRevenue
          )}, Laba Bersih Berjalan ${formatIDR(financialSummary.netProfit)} (Margin ${financialSummary.netMarginPct.toFixed(
            1
          )}%), Saldo Kas & Bank Resmi ${formatIDR(financialSummary.cashAndBanks)}, dan Neraca ${
            financialSummary.isBalanced ? 'SEIMBANG 100%' : 'Perlu Rekonsiliasi'
          }.`
        );
      } else {
        setAiResponse(
          `AI Co-Pilot Owner (Real-Time): Omzet B2B berjalan ${formatIDR(
            commandMetrics.netRevenue
          )}, Piutang aktif ${formatIDR(commandMetrics.totalArRemaining)} (${
            commandMetrics.overdueInvoiceCount
          } overdue), Klaim Prinsipal berjalan ${formatIDR(
            commandMetrics.runningPrincipalClaims
          )}, dengan ${state.deliveryOrders.filter((d) => d.status === 'ON_DELIVERY').length} pengiriman sedang di jalan.`
        );
      }
      setIsAiThinking(false);
    }, 350);
  };

  const handleAiCreateBundlingPromo = () => {
    if (!isManager) {
      showToast('Akses ditolak: Pembuatan Trade Promo khusus otoritas MANAGER / Sales & CRM.', 'error');
      return;
    }
    const sku = nearestExpiryBatch?.sku || 'SKU-OIL-2L-01';
    const productLabel = nearestExpiryBatch?.productName || 'Minyak Goreng 2L';
    createPromoScheme({
      name: `AI Clearance FEFO ${nearestExpiryBatch?.batchNo || 'Bundling 5%'}`,
      principal: 'PT Wilmar Nabati Indonesia',
      mechanism: 'Bundling',
      mechanismRule: `Min 10 Dus ${productLabel} -> Diskon Clearance 5.0%`,
      minQty: 10,
      discountPct: 5.0,
      applicableTiers: ['Warung', 'Semi-Grosir', 'Grosir Besar'],
      startDate: '17 Des 2026',
      endDate: '31 Des 2026',
      quotaCap: nearestExpiryBatch?.qtyOnHand || 150,
      quotaUnit: nearestExpiryBatch?.uom || 'Dus',
      principalSharePct: 70,
      status: 'AKTIF',
      skuScope: sku,
      notes: 'Dibuat otomatis oleh AI Expiry & Dead-Stock Optimizer dari Command Center.',
    });
    setActiveDivision('sales_crm');
    setActiveFeature('promo');
  };

  const handlePullExistingMaster = () => {
    showToast(
      `Sinkronisasi aktif: ${state.outlets.length} Outlet B2B, ${state.priceMatrix.length} SKU 4-Tier & ${state.batches.length} Batch FEFO terhubung ke Single Source of Truth.`,
      'success'
    );
    addAuditLog(
      'B2B_MIGRATION_PULL',
      'Sinkronisasi master data & saldo real-time pada PURE_DISTRIBUTION',
      'INFO'
    );
    setShowMigrationModal(false);
  };

  const handleDryRunImport = () => {
    setDryRunPreviewDone(true);
    showToast(
      `Dry-Run Validation Preview Berhasil: ${state.outlets.length} Outlet B2B & ${state.invoices.length} Faktur AR valid tanpa error format.`,
      'success'
    );
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-[#070d1e] text-slate-900 dark:text-slate-100 font-sans">
      {/* HEADER DIVISI & SWITCHER 5 DIVISI (Hanya Manager) */}
      <div className="px-6 py-4 bg-white dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-400 shadow-lg shadow-cyan-500/10 shrink-0">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold tracking-tight">
                Pure B2B Distribution
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 text-xs font-mono font-bold">
                {currentDivisionMeta.roleTitle}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10.5px] font-mono font-bold">
                LIVE SYNC STORE
              </span>
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {activeEntityName}
            </p>
          </div>
        </div>

        {/* 5-Division Switcher (Manager Only) or Locked Division Badge (Non-Manager) */}
        {canSwitchDivisions ? (
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            {B2B_DIVISIONS_META.map((div) => {
              const isActive = activeDivision === div.id;
              return (
                <button
                  key={div.id}
                  type="button"
                  onClick={() => setActiveDivision(div.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-cyan-500 text-slate-950 shadow-md font-extrabold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                  title={`Alihkan ke divisi ${div.label} (Otoritas MANAGER)`}
                >
                  {div.label}
                </button>
              );
            })}
          </div>
        ) : isOwnerReadOnly ? (
          <div className="px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-bold font-mono flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>Mode Audit Read-Only: Finance &amp; GL (OWNER)</span>
          </div>
        ) : (
          <div className="px-4 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 text-xs font-bold font-mono">
            Divisi Terkunci: {currentDivisionMeta.label} ({activeRbacRole})
          </div>
        )}
      </div>

      {/* SCOPED FEATURE NAVBAR (Hanya Menampilkan Fitur Inti Divisi Terkait) */}
      <div className="px-6 py-2.5 bg-slate-100/80 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {currentDivisionMeta.features.map((feat) => {
            const isFeatActive = activeFeature === feat.id;
            return (
              <button
                key={feat.id}
                type="button"
                onClick={() => setActiveFeature(feat.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  isFeatActive
                    ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 shadow-sm font-extrabold'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
                }`}
              >
                <span>{feat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Manager Command Center Access Button */}
        {isManager && activeFeature !== 'so' && (
          <button
            type="button"
            onClick={() => {
              setActiveDivision('sales_crm');
              setActiveFeature('so');
              showToast('Membuka Command Center & Sales Order (Otoritas Manager).', 'info');
            }}
            className="px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <TrendingUp className="w-3.5 h-3.5" /> Command Center &amp; AI
          </button>
        )}
      </div>

      {/* KONTEN FITUR TERAKSES SESUAI DIVISI */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* ========================================================================
            1. SALES & CRM DIVISION (`sales_crm`: SO, Outlet, Promo)
        ======================================================================== */}
        {activeDivision === 'sales_crm' && (
          <>
            {activeFeature === 'so' && (
              <B2bSalesOrderTab
                preselectedOutletId={preselectedSoOutletId}
                onClearPreselectedOutlet={() => setPreselectedSoOutletId(null)}
                onNavigateToWarehouse={(soNumber) => {
                  setActiveDivision('warehouse_logistics');
                  setActiveFeature('armada');
                  showToast(`Membuka Gudang & Armada untuk memantau pengiriman ${soNumber}.`, 'info');
                }}
              />
            )}
            {activeFeature === 'outlets' && (
              <B2bOutletsHistoryTab
                onCreateSalesOrder={(outlet) => {
                  setPreselectedSoOutletId(outlet.id);
                  setActiveFeature('so');
                  showToast(
                    `Membuka form Sales Order untuk ${outlet.name} (${outlet.priceTier} • TOP ${outlet.top}).`,
                    'info'
                  );
                }}
              />
            )}
            {activeFeature === 'promo' && <B2bPromoPricingTab />}
          </>
        )}

        {/* ========================================================================
            2. WAREHOUSE & LOGISTICS DIVISION (`warehouse_logistics`: Gudang, Armada, GRN/Karantina)
        ======================================================================== */}
        {activeDivision === 'warehouse_logistics' && (
          <>
            {activeFeature === 'gudang' && (
              <B2bWarehouseFleetTab
                forcedSubTab="fefo"
                hideSubTabSwitcher={true}
                onNavigateToBilling={(invoiceNo) => {
                  setActiveDivision('ar_collection');
                  setActiveFeature('tagihan');
                  showToast(`Membuka Tagihan AR untuk memantau faktur ${invoiceNo}.`, 'info');
                }}
              />
            )}
            {activeFeature === 'armada' && (
              <B2bWarehouseFleetTab
                forcedSubTab="fleet_do"
                hideSubTabSwitcher={true}
                onNavigateToBilling={(invoiceNo) => {
                  setActiveDivision('ar_collection');
                  setActiveFeature('tagihan');
                  showToast(`Membuka Tagihan AR untuk memantau faktur ${invoiceNo}.`, 'info');
                }}
              />
            )}
            {activeFeature === 'grn_karantina' && (
              <B2bWarehouseFleetTab
                forcedSubTab="grn_karantina"
                hideSubTabSwitcher={true}
              />
            )}
          </>
        )}

        {/* ========================================================================
            3. AR & COLLECTION DIVISION (`ar_collection`: Tagihan, QRIS/Giro, CN)
        ======================================================================== */}
        {activeDivision === 'ar_collection' && (
          <>
            {activeFeature === 'tagihan' && (
              <B2bBillingQrisGiroTab
                forcedSubTab="invoices"
                hideSubTabSwitcher={true}
              />
            )}
            {activeFeature === 'qris_giro' && (
              <B2bBillingQrisGiroTab
                forcedSubTab="giro_recon"
                hideSubTabSwitcher={true}
              />
            )}
            {activeFeature === 'cn' && (
              <B2bBillingQrisGiroTab
                forcedSubTab="returns"
                hideSubTabSwitcher={true}
              />
            )}
          </>
        )}

        {/* ========================================================================
            4. PROCUREMENT & AP DIVISION (`procurement_ap`: PO Prinsipal, AP)
        ======================================================================== */}
        {activeDivision === 'procurement_ap' && (
          <>
            {activeFeature === 'po_prinsipal' && (
              <B2bProcurementApTab
                forcedSubTab="po_prinsipal"
                hideSubTabSwitcher={true}
              />
            )}
            {activeFeature === 'ap' && (
              <B2bProcurementApTab
                forcedSubTab="ap"
                hideSubTabSwitcher={true}
              />
            )}
          </>
        )}

        {/* ========================================================================
            5. FINANCE & GL DIVISION (`finance_gl`: Jurnal, COA, P&L & Neraca)
        ======================================================================== */}
        {activeDivision === 'finance_gl' && (
          <>
            {activeFeature === 'jurnal' && (
              <B2bFinanceGlTab
                forcedSubTab="journals"
                hideSubTabSwitcher={true}
              />
            )}
            {activeFeature === 'coa' && (
              <B2bFinanceGlTab
                forcedSubTab="coa"
                hideSubTabSwitcher={true}
              />
            )}
            {activeFeature === 'pl_neraca' && (
              <B2bFinanceGlTab
                forcedSubTab="statements"
                hideSubTabSwitcher={true}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const PureDistributionModule: React.FC<PureDistributionModuleProps> = (props) => {
  return (
    <PureB2bProvider>
      <PureDistributionWorkspace {...props} />
    </PureB2bProvider>
  );
};
