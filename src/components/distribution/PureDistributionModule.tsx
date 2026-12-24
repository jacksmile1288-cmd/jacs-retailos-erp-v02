import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  PureB2bProvider,
  usePureB2b,
  formatIDR,
} from '../../context/PureB2bContext';
import {
  Truck,
  TrendingUp,
  AlertTriangle,
  X,
  Sparkles,
  Bot,
  Lock,
  Send,
  ShieldCheck,
  FileSearch,
  RefreshCw,
} from 'lucide-react';
import {
  askB2bManagerAssistant,
  checkB2bManagerAiStatus,
  ManagerB2bAiAvailability,
  ManagerB2bAiContext,
  ManagerB2bAiFocus,
  ManagerB2bAiResult,
} from '../../services/jacsAiAssistant';
import { loadB2bGlQueue } from '../../utils/glValidator';
import { loadPresetNamespaceConfig } from '../../utils/preflightEvaluator';
import { resolveI18nPair } from '../../utils/translations';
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
  const { showToast, addAuditLog, auditLogs, businessProfile, currentUser, isSuperAdminAuthenticated, language, t } = useApp();
  const activeEntityName = useMemo(() => {
    const raw = String(
      businessProfile?.name || businessProfile?.businessName || (businessProfile as any)?.companyName || ''
    ).trim();
    const isPlaceholder = (v: string) =>
      !v ||
      v === '-' ||
      /indonesia\s+midi|mitra\s+niaga\s+utama|grosir\s*&\s*distributor\s*demo|^jacs\s+.*\s+demo$/i.test(v) ||
      (/^jacs\s+enterprise$/i.test(v) && !businessProfile?.isConfigured);
    let nsName = '';
    let nsActivated = false;
    try {
      const ns = loadPresetNamespaceConfig('B2B_NO_POS');
      nsName = String(ns?.entityName || '').trim();
      nsActivated = Boolean(ns?.entityProfileActivated);
    } catch {}
    if (!isPlaceholder(raw)) {
      if (/^pure\s*b2b\s*distribution$/i.test(raw) && nsActivated && !isPlaceholder(nsName)) {
        return nsName;
      }
      return raw;
    }
    if (!isPlaceholder(nsName)) return nsName;
    return t('nav.title');
  }, [businessProfile, t]);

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

  // Ask AI Khusus Manager (Riil — terkunci hanya di dalam modul Manager: activeDivision === 'sales_crm')
  const isManagerAiAuthorized = isManager && !isOwnerReadOnly && activeDivision === 'sales_crm';
  const [isManagerAiOpen, setIsManagerAiOpen] = useState(false);
  const [askAiQuery, setAskAiQuery] = useState('');
  const [activeAiFocus, setActiveAiFocus] = useState<ManagerB2bAiFocus>('kpi_overview');
  const [aiAvailability, setAiAvailability] = useState<ManagerB2bAiAvailability | null>(null);
  const [aiResult, setAiResult] = useState<ManagerB2bAiResult | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [preselectedSoOutletId, setPreselectedSoOutletId] = useState<string | null>(null);

  useEffect(() => {
    if (!isManagerAiAuthorized && isManagerAiOpen) {
      setIsManagerAiOpen(false);
    }
  }, [isManagerAiAuthorized, isManagerAiOpen]);

  useEffect(() => {
    if (!isManagerAiOpen || !isManagerAiAuthorized) return;
    let cancelled = false;
    checkB2bManagerAiStatus().then((status) => {
      if (!cancelled) setAiAvailability(status);
    });
    return () => {
      cancelled = true;
    };
  }, [isManagerAiOpen, isManagerAiAuthorized]);

  const managerAiContext = useMemo<ManagerB2bAiContext>(() => {
    const pendingCnApprovals = state.creditNotes
      .filter((cn) => (cn.approvalStatus || 'APPROVED') === 'PENDING_MANAGER_APPROVAL')
      .map((cn) => ({
        cnNumber: cn.cnNumber,
        outletName: cn.outletName,
        totalCnAmount: cn.totalCnAmount,
        conditionReason: cn.conditionReason,
      }));

    const lockedOutlets = state.outlets
      .map((o) => ({ outlet: o, metrics: getOutletCreditMetrics(o.id) }))
      .filter((x) => x.metrics.computedStatus === 'LOCKED')
      .map((x) => ({
        name: x.outlet.name,
        exposure: x.metrics.creditExposure,
        creditLimit: x.outlet.creditLimit,
      }));

    const unpaidAps = state.supplierPayables.filter((ap) => ap.status !== 'LUNAS');
    const totalApRemaining = unpaidAps.reduce(
      (sum, ap) => sum + Math.max(0, ap.totalAmount - ap.paidAmount),
      0
    );

    const glQueue = loadB2bGlQueue();
    const glQueueBlockedCount = glQueue.filter((q) => q.status === 'BLOCKED_COA_MAPPING').length;
    const glQueuePendingCount = glQueue.filter((q) => q.status === 'PENDING_GL_REVIEW').length;

    return {
      entityName: activeEntityName,
      actorName: currentUser?.name || 'Manager B2B',
      actorRole: activeRbacRole,
      netRevenue: financialSummary.netRevenue,
      netProfit: financialSummary.netProfit,
      netMarginPct: financialSummary.netMarginPct,
      cashAndBanks: financialSummary.cashAndBanks,
      isBalanceSheetBalanced: financialSummary.isBalanced,
      effectiveCallRatePct: commandMetrics.effectiveCallRate,
      openSoCount: state.salesOrders.filter((s) => s.status !== 'COMPLETED').length,
      creditLockedSoCount: state.salesOrders.filter((s) => s.status === 'CREDIT_LOCKED').length,
      pendingCnApprovals,
      totalArRemaining: commandMetrics.totalArRemaining,
      overdueInvoiceCount: commandMetrics.overdueInvoiceCount,
      overdueAmount: commandMetrics.overdueAmount,
      lockedOutlets,
      totalApRemaining,
      unpaidApCount: unpaidAps.length,
      inTransitDoCount: state.deliveryOrders.filter((d) => d.status === 'ON_DELIVERY').length,
      openPoPendingGrnCount: state.principalPos.filter((p) => p.status === 'ORDERED').length,
      nearExpiryBatchCount: commandMetrics.nearExpiryBatchCount,
      quarantineBatchCount: state.batches.filter(
        (b) => b.condition === 'QUARANTINE' && b.qtyOnHand > 0
      ).length,
      glQueueBlockedCount,
      glQueuePendingCount,
      recentAuditLogs: (auditLogs || []).slice(0, 8).map((l) => ({
        timestamp: l.timestamp,
        action: l.action,
        details: l.details,
        level: l.level,
        user: l.user,
      })),
    };
  }, [
    state.creditNotes,
    state.outlets,
    state.supplierPayables,
    state.salesOrders,
    state.deliveryOrders,
    state.principalPos,
    state.batches,
    getOutletCreditMetrics,
    activeEntityName,
    currentUser?.name,
    activeRbacRole,
    financialSummary,
    commandMetrics,
    auditLogs,
  ]);

  const handleRunManagerAi = async (focus: ManagerB2bAiFocus, presetPrompt?: string) => {
    if (!isManagerAiAuthorized) {
      showToast('Ask AI hanya tersedia di dalam workspace Manager.', 'error');
      return;
    }
    const q = (presetPrompt !== undefined ? presetPrompt : askAiQuery).trim();
    if (!q) return;

    setActiveAiFocus(focus);
    if (presetPrompt !== undefined) {
      setAskAiQuery(presetPrompt);
    }
    setIsAiThinking(true);
    try {
      const result = await askB2bManagerAssistant({
        focus,
        question: q,
        context: managerAiContext,
      });
      setAiResult(result);
      addAuditLog(
        'MANAGER_AI_QUERY',
        `Ask AI Manager (${focus}) diproses via ${result.usedCloudAi ? result.providerLabel : 'Fallback Diagnostik Lokal'}.`,
        'INFO'
      );
    } finally {
      setIsAiThinking(false);
    }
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
                {t('nav.title')}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 text-xs font-mono font-bold">
                {currentDivisionMeta.roleTitle}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10.5px] font-mono font-bold">
                {t('b2b_live_sync')}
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
                  title={resolveI18nPair(
                    language,
                    `Alihkan ke divisi ${div.label} (Otoritas MANAGER)`,
                    `Switch to ${div.label} division (MANAGER authority)`,
                    div.id
                  )}
                >
                  {div.label}
                </button>
              );
            })}
          </div>
        ) : isOwnerReadOnly ? (
          <div className="px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-bold font-mono flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>
              {resolveI18nPair(
                language,
                'Mode Audit Read-Only: Finance & GL (OWNER)',
                'Read-Only Audit Mode: Finance & GL (OWNER)',
                'b2b_readonly_audit'
              )}
            </span>
          </div>
        ) : (
          <div className="px-4 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 text-xs font-bold font-mono">
            {resolveI18nPair(
              language,
              `Divisi Terkunci: ${currentDivisionMeta.label} (${activeRbacRole})`,
              `Locked Division: ${currentDivisionMeta.label} (${activeRbacRole})`,
              currentDivisionMeta.id
            )}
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

        {/* Manager Workspace Ask AI Trigger (Terkunci khusus Manager di workspace Manager) */}
        <div className="flex items-center gap-2 shrink-0">
          {isManagerAiAuthorized ? (
            <button
              type="button"
              id="btn-manager-ask-ai"
              onClick={() => setIsManagerAiOpen((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shadow-sm ${
                isManagerAiOpen
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-extrabold shadow-cyan-500/20'
                  : 'bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-200 border-indigo-500/40'
              }`}
              title={t('b2b_ask_ai_sub')}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('manager.askAi')}</span>
            </button>
          ) : isManager && !isOwnerReadOnly ? (
            <button
              type="button"
              onClick={() => {
                setActiveDivision('sales_crm');
                setActiveFeature('so');
                showToast(
                  resolveI18nPair(
                    language,
                    'Membuka Workspace Manager (Sales/CRM & Ask AI Manager).',
                    'Opening Manager Workspace (Sales/CRM & Manager Ask AI).',
                    'b2b_workspace_manager'
                  ),
                  'info'
                );
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" /> {t('b2b_workspace_manager')}
            </button>
          ) : null}
        </div>
      </div>

      {/* PANEL ASK AI KHUSUS MANAGER (Riil & Terkunci di Balik Akses Manager) */}
      {isManagerAiAuthorized && isManagerAiOpen && (
        <div
          id="manager-ask-ai-panel"
          className="mx-6 mt-5 rounded-2xl border-2 border-indigo-500/50 bg-white dark:bg-slate-900/95 shadow-[0_0_24px_rgba(99,102,241,0.18)] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/40 text-indigo-500 dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-['Plus_Jakarta_Sans'] text-sm font-bold text-slate-900 dark:text-white">
                    {t('b2b_ask_ai_title')}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                      aiAvailability?.aiServiceActive
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {aiAvailability?.aiServiceActive
                      ? `${resolveI18nPair(language, 'AI Aktif', 'AI Active', 'b2b_ai_active')}: ${aiAvailability.providerLabel}`
                      : t('b2b_ask_ai_fallback_badge')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {t('b2b_ask_ai_sub')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsManagerAiOpen(false)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              title={t('close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 5 Metrik Konteks Riil Manager */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-mono text-slate-500">
                {resolveI18nPair(language, 'KPI LINTAS-DIVISI', 'CROSS-DIVISION KPI', 'kpi_cross_div')}
              </div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                {formatIDR(managerAiContext.netRevenue)}
              </div>
              <div className="text-[10.5px] text-emerald-600 dark:text-emerald-400">
                Margin {managerAiContext.netMarginPct.toFixed(1)}% • {managerAiContext.openSoCount} SO
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-mono text-slate-500">
                {resolveI18nPair(language, 'APPROVAL CN / RETUR', 'CN / RETURN APPROVAL', 'cn_approval')}
              </div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {managerAiContext.pendingCnApprovals.length} Pending
              </div>
              <div className="text-[10.5px] text-amber-600 dark:text-amber-400">
                {resolveI18nPair(language, 'Menunggu otorisasi Manager', 'Awaiting Manager approval', 'await_mgr')}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-mono text-slate-500">
                {resolveI18nPair(language, 'RISIKO AR / AP', 'AR / AP CREDIT RISK', 'ar_ap_risk')}
              </div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                {managerAiContext.overdueInvoiceCount} Overdue
              </div>
              <div className="text-[10.5px] text-rose-600 dark:text-rose-400 truncate">
                {managerAiContext.lockedOutlets.length} Lock • {managerAiContext.unpaidApCount} AP
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-mono text-slate-500">
                {resolveI18nPair(language, 'ANOMALI GRN & DO', 'GRN & DO ANOMALIES', 'grn_do_anomaly')}
              </div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {managerAiContext.nearExpiryBatchCount + managerAiContext.quarantineBatchCount} Batch
              </div>
              <div className="text-[10.5px] text-cyan-600 dark:text-cyan-400">
                {managerAiContext.inTransitDoCount} DO • {managerAiContext.glQueueBlockedCount + managerAiContext.glQueuePendingCount} GL
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-mono text-slate-500">
                {resolveI18nPair(language, 'JEJAK AUDIT LOG', 'AUDIT LOG TRAIL', 'audit_trail')}
              </div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1">
                <FileSearch className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {managerAiContext.recentAuditLogs.length}{' '}
                  {resolveI18nPair(language, 'Entri Terbaru', 'Recent Entries', 'recent_entries')}
                </span>
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                {resolveI18nPair(language, 'POS Terkunci Penuh (0 loket)', 'POS Hard-Locked (0 counters)', 'pos_locked_0')}
              </div>
            </div>
          </div>

          {/* 5 Tombol Analisis Cepat Manager */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  focus: 'kpi_overview',
                  label: resolveI18nPair(language, 'Ringkasan KPI Lintas-Divisi', 'Cross-Division KPI Summary', 'kpi_overview'),
                  prompt: resolveI18nPair(
                    language,
                    'Analisis ringkasan KPI lintas-divisi B2B saat ini beserta prioritas keputusan Manager.',
                    'Analyze the current B2B cross-division KPI summary and top Manager action priorities.',
                    'kpi_prompt'
                  ),
                },
                {
                  focus: 'cn_approval',
                  label: resolveI18nPair(language, 'Antrean Approval CN/Retur', 'CN / Return Approval Queue', 'cn_approval'),
                  prompt: resolveI18nPair(
                    language,
                    'Tinjau antrean approval Credit Note & retur barang yang menunggu otorisasi Manager.',
                    'Review the Credit Note and sales return queue awaiting Manager authorization.',
                    'cn_prompt'
                  ),
                },
                {
                  focus: 'credit_aging',
                  label: resolveI18nPair(language, 'Risiko Kredit & Aging AR-AP', 'AR-AP Credit & Aging Risk', 'credit_aging'),
                  prompt: resolveI18nPair(
                    language,
                    'Evaluasi risiko kredit outlet terkunci, faktur AR overdue, dan jatuh tempo AP prinsipal.',
                    'Evaluate credit-locked outlets, overdue AR invoices, and upcoming principal AP maturities.',
                    'credit_prompt'
                  ),
                },
                {
                  focus: 'grn_do_anomaly',
                  label: resolveI18nPair(language, 'Anomali GRN, DO-B2B & Re-Run GL', 'GRN, DO-B2B & Re-Run GL Anomalies', 'grn_do_anomaly'),
                  prompt: resolveI18nPair(
                    language,
                    'Deteksi anomali penerimaan GRN, pengiriman DO-B2B, batch FEFO/karantina, dan antrean Re-Run GL.',
                    'Detect GRN receipt anomalies, DO-B2B deliveries, FEFO/quarantine batches, and Re-Run GL queue items.',
                    'grn_prompt'
                  ),
                },
                {
                  focus: 'audit_trail',
                  label: resolveI18nPair(language, 'Jejak Audit Log Terbaru', 'Recent Audit Log Trail', 'audit_trail'),
                  prompt: resolveI18nPair(
                    language,
                    'Rangkum jejak Audit Log keamanan dan aktivitas operasional terbaru.',
                    'Summarize recent security Audit Log events and operational activity trail.',
                    'audit_prompt'
                  ),
                },
              ] as Array<{ focus: ManagerB2bAiFocus; label: string; prompt: string }>
            ).map((preset) => (
              <button
                key={preset.focus}
                type="button"
                disabled={isAiThinking}
                onClick={() => handleRunManagerAi(preset.focus, preset.prompt)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition disabled:opacity-50 ${
                  activeAiFocus === preset.focus && aiResult
                    ? 'bg-indigo-600 text-white border-indigo-500'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Form Pertanyaan Kustom Manager */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleRunManagerAi('custom');
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              id="input-manager-ask-ai"
              type="text"
              value={askAiQuery}
              onChange={(e) => setAskAiQuery(e.target.value)}
              placeholder={t('b2b_ask_ai_placeholder')}
              disabled={isAiThinking}
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
            />
            <button
              id="btn-submit-manager-ask-ai"
              type="submit"
              disabled={isAiThinking || !askAiQuery.trim()}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              {isAiThinking ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('b2b_ask_ai_thinking')}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('b2b_ask_ai_submit')}</span>
                </>
              )}
            </button>
          </form>

          {/* Peringatan Fallback Jelas Bila API Key / Layanan AI Belum Aktif */}
          {aiAvailability && !aiAvailability.aiServiceActive && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">
                  {resolveI18nPair(
                    language,
                    'Layanan AI Cloud / API Key belum aktif.',
                    'Cloud AI Service / API Key is not active.',
                    'b2b_ai_inactive_head'
                  )}
                </span>{' '}
                {aiAvailability.reason}{' '}
                {resolveI18nPair(
                  language,
                  'Anda tetap bisa menganalisis data operasional riil lewat mode Fallback Lokal atau mengonfigurasi API Key di SuperAdmin → AI & Smart Tools.',
                  'You can still analyze live operational metrics via Local Fallback Mode or configure an API Key under SuperAdmin → AI & Smart Tools.',
                  'b2b_ai_inactive_body'
                )}
              </div>
            </div>
          )}

          {/* Output Analisis */}
          {aiResult && (
            <div
              id="manager-ask-ai-output"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/90 p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    aiResult.usedCloudAi
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {aiResult.providerLabel}
                </span>
                <span className="text-slate-500">
                  {resolveI18nPair(language, 'Diperbarui', 'Updated', 'updated')} {aiResult.generatedAt}
                </span>
              </div>
              {aiResult.fallbackReason && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1.5">
                  Fallback Info: {aiResult.fallbackReason}
                </p>
              )}
              <div className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {aiResult.answer}
              </div>
            </div>
          )}
        </div>
      )}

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
