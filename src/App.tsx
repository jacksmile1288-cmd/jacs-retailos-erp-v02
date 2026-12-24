import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  LogOut,
  Sun,
  Moon,
  ShieldAlert,
  Lock,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  RefreshCw,
  Wrench,
  Store,
  Layers,
  ChevronDown,
  Briefcase,
  CreditCard,
  ShoppingBag,
  Boxes,
  Users,
  Database,
  ShieldCheck,
  Coffee,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Sparkles,
  UserCog,
  BookOpen,
  MessageSquare,
  Truck,
} from 'lucide-react';
import { AuditProvider } from './AuditProvider';
import { AppProvider, useApp } from './context/AppContext';
import { DualBackendStatusWidget } from './components/DualBackendStatusWidget';
import { PublicGateway } from './components/auth/PublicGateway';
import { MasterDataModule } from './components/master/MasterDataModule';
import SuperAdminModule from './components/admin/SuperAdminModule';
import POSModule from './components/pos/PosModule';
import { PureDistributionModule } from './components/distribution/PureDistributionModule';
import { ReceiptModal } from './components/pos/ReceiptModal';
import { ModuleErrorBoundary } from './components/common/ModuleErrorBoundary';
import { isUnreadRealTeamChatMessage } from './utils/chatMessageFilters';
import { SupervisorPinModal } from './components/common/SupervisorPinModal';
import { OperationalSopGuide, SopTargetRole } from './components/common/OperationalSopGuide';
import { DivisionSopHandbookTab } from './components/executive/DivisionSopHandbookTab';
import { ExecutiveAuditLogTab } from './components/executive/ExecutiveAuditLogTab';
import { WorkspaceHub } from './components/common/WorkspaceHub';
import { JacsAiAssistantDrawer } from './components/ai/JacsAiAssistantDrawer';
import SystemHealthNotificationBanner from './components/common/SystemHealthNotificationBanner';
import { ActiveNavModule, User } from './types';
import {
  resolvePresetIdFromRoute,
  WorkspaceHubCardDef,
} from './utils/workspaceHubResolver';
import { loadPresetNamespaceConfig } from './utils/preflightEvaluator';
import { getTranslatedText } from './utils/translations';
import {
  generatePosStations,
  normalizeStationCode,
} from './utils/terminalConfigUtils';
import {
  ACCESS_DENIED_HEADLINE,
  TEAM_CHAT_ACCESS_DENIED_HEADLINE,
  B2B_DIVISIONS_META,
  B2B_DIVISION_UPDATED_EVENT,
  B2bDivisionId,
  RBAC_POLICY_UPDATED_EVENT,
  RBAC_ROLE_LIST,
  RBAC_ROLE_META,
  RbacRole,
  SupervisorApprovalResult,
  buildSupervisorAuditMessage,
  canAccessInternalTeamChat,
  canAccessModule,
  canAccessPrivateChatDivision,
  canManageGovernance,
  canSwitchB2bDivisions,
  canUseExecutiveAi,
  canUseRoleSwitcher,
  createRoleProfileUser,
  getAllowedModulesForRbacRole,
  getB2bDivisionMeta,
  getDivisionKeyFromThreadId,
  isManagerAuthority,
  isOwnerReadOnlyOperational,
  loadSavedB2bDivision,
  requiresRoleEscalationPin,
  resolveB2bDivisionForUser,
  resolveRbacRole,
  saveActiveRoleOverride,
  saveB2bDivision,
} from './utils/rbacPermissions';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 350));
      return await importer();
    }
  });
}

const ExecutiveModule = lazyWithRetry(() => import('./components/executive/ExecutiveModule'));
const WarehouseModule = lazyWithRetry(() => import('./components/warehouse/WarehouseModule'));
const PurchasingModule = lazyWithRetry(() => import('./components/purchasing/PurchasingModule'));
const FinanceModule = lazyWithRetry(() => import('./components/finance/FinanceModule'));
const HRModule = lazyWithRetry(() => import('./components/hr/HrModule'));
const InternalTeamChatModule = lazyWithRetry(() => import('./components/chat/InternalTeamChatModule'));

const IS_CLIENT_TRIAL_MODE = import.meta.env.VITE_CLIENT_TRIAL_MODE === 'true';

function getAllowedModulesForUser(
  user: User | null,
  isSuperAdmin: boolean
): ActiveNavModule[] {
  if (!user) return [];
  if (IS_CLIENT_TRIAL_MODE) {
    return ['pos', 'admin'];
  }
  const role = resolveRbacRole(user, isSuperAdmin);
  return getAllowedModulesForRbacRole(role) as ActiveNavModule[];
}

const HYBRID_MANAGEMENT_PILLARS: Array<{
  id: ActiveNavModule;
  label: string;
  labelEn: string;
  shortLabel: string;
  shortLabelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'executive', label: 'Executive & Management', labelEn: 'Executive & Management', shortLabel: 'Executive', shortLabelEn: 'Executive', icon: Briefcase },
  { id: 'finance', label: 'Finance & Accounting', labelEn: 'Finance & Accounting', shortLabel: 'Finance', shortLabelEn: 'Finance', icon: CreditCard },
  { id: 'purchasing', label: 'Purchasing', labelEn: 'Purchasing', shortLabel: 'Purchasing', shortLabelEn: 'Purchasing', icon: ShoppingBag },
  { id: 'pos', label: 'Point of Sale (Kasir)', labelEn: 'Point of Sale (Cashier)', shortLabel: 'Kasir POS', shortLabelEn: 'POS Cashier', icon: Store },
  { id: 'warehouse', label: 'Warehouse & Inventory', labelEn: 'Warehouse & Inventory', shortLabel: 'Warehouse', shortLabelEn: 'Warehouse', icon: Boxes },
  { id: 'hr', label: 'Human Resources (HR)', labelEn: 'Human Resources (HR)', shortLabel: 'HR', shortLabelEn: 'HR', icon: Users },
  { id: 'master-data', label: 'Master Data Katalog', labelEn: 'Master Data Catalog', shortLabel: 'Master Data', shortLabelEn: 'Master Data', icon: Database },
  { id: 'team-chat', label: 'Chat Tim', labelEn: 'Team Chat', shortLabel: 'Chat Tim', shortLabelEn: 'Team Chat', icon: MessageSquare },
];



const ToastOverlay: React.FC = () => {
  const { toastMessage, toastType, clearToast } = useApp();
  if (!toastMessage) return null;

  const toneClass =
    toastType === 'error'
      ? 'bg-rose-950/95 border-rose-500/60 text-rose-100'
      : toastType === 'warning'
      ? 'bg-amber-950/95 border-amber-500/60 text-amber-100'
      : toastType === 'success'
      ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
      : 'bg-slate-900/95 border-cyan-500/60 text-cyan-100';

  const Icon =
    toastType === 'error' || toastType === 'warning'
      ? AlertTriangle
      : toastType === 'success'
      ? CheckCircle2
      : Info;

  return (
    <div className="fixed bottom-6 right-6 z-[70] max-w-sm animate-fadeIn">
      <div className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-2xl backdrop-blur-md text-xs font-semibold ${toneClass}`}>
        <Icon className="w-4 h-4 shrink-0" />
        <span className="flex-1">{toastMessage}</span>
        <button
          type="button"
          onClick={clearToast}
          className="opacity-70 hover:opacity-100 cursor-pointer p-0.5"
          aria-label="Tutup notifikasi"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

const MainLayout: React.FC = () => {
  const {
    currentUser,
    setCurrentUser,
    users,
    isSuperAdminAuthenticated,
    activeNav,
    setActiveNav,
    entryRoute,
    isWorkspaceHubOpen,
    openWorkspaceHub,
    closeWorkspaceHub,
    workspaceHubConfig,
    contextualProfile,
    logout,
    theme,
    toggleTheme,
    language,
    toggleLanguage,
    t,
    showToast,
    remoteMaintenanceLock,
    activeBranchId,
    triggerManualHeartbeatPoll,
    recordSystemError,
    businessDomainConfig,
    businessProfile,
    activeCashierQuota,
    boundStation,
    activeTerminal,
    cashierShifts,
    setIsCashierWorkspaceActive,
    verifyManagementAuthPin,
    verifyDivisionAccessPin,
    isDivisionUsingDefaultPin,
    pinFailedAttempts,
    pinLockoutUntil,
    addAuditLog,
    isIdleLocked,
    idleLockedAt,
    idleLockReason,
    idleAutoLockMinutes,
    unlockIdleScreen,
    openAiAssistant,
    internalChatMessages,
    activeInternalChatRoom,
    setActiveInternalChatRoom,
  } = useApp();

  const [moduleResetCounter, setModuleResetCounter] = useState(0);
  const [posEntrySignal, setPosEntrySignal] = useState(0);
  const [isHubAuditLogOpen, setIsHubAuditLogOpen] = useState(false);
  const [pendingHubCard, setPendingHubCard] = useState<WorkspaceHubCardDef | null>(null);
  const [hubPinInput, setHubPinInput] = useState('');
  const [hubPinError, setHubPinError] = useState<string | null>(null);
  const [showHubPin, setShowHubPin] = useState(false);
  const [isVerifyingHubPin, setIsVerifyingHubPin] = useState(false);
  const [hubLockoutNow, setHubLockoutNow] = useState(() => Date.now());

  const [selectedBusinessUnit, setSelectedBusinessUnit] = useState<string>(() => {
    try {
      return (
        sessionStorage.getItem('jacs_selected_business_unit') ||
        localStorage.getItem('jacs_selected_business_unit') ||
        ''
      );
    } catch {
      return '';
    }
  });
  const [activeB2bDivisionId, setActiveB2bDivisionId] = useState<B2bDivisionId>(() => {
    return loadSavedB2bDivision() || 'sales_crm';
  });
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [isCashierStatusMenuOpen, setIsCashierStatusMenuOpen] = useState(false);
  const [isRoleSwitcherOpen, setIsRoleSwitcherOpen] = useState(false);
  const [isSopModalOpen, setIsSopModalOpen] = useState(false);
  const [isTeamChatOpen, setIsTeamChatOpen] = useState(false);
  const [globalSopTab, setGlobalSopTab] = useState<'features' | 'divisions'>('features');
  const [pendingRoleEscalation, setPendingRoleEscalation] = useState<RbacRole | null>(null);
  const [rbacRevision, setRbacRevision] = useState(0);

  const [pendingAuthTarget, setPendingAuthTarget] = useState<{
    moduleId: ActiveNavModule;
    label: string;
  } | null>(null);
  const [mgmtPinInput, setMgmtPinInput] = useState('');
  const [mgmtPinError, setMgmtPinError] = useState<string | null>(null);
  const [showMgmtPin, setShowMgmtPin] = useState(false);

  const [idleUnlockPin, setIdleUnlockPin] = useState('');
  const [idleUnlockError, setIdleUnlockError] = useState<string | null>(null);
  const [isUnlockingIdle, setIsUnlockingIdle] = useState(false);

  const cashierStatusMenuRef = useRef<HTMLDivElement>(null);
  const workspaceMenuRef = useRef<HTMLDivElement>(null);
  const roleSwitcherMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPolicyUpdate = () => setRbacRevision((r) => r + 1);
    window.addEventListener(RBAC_POLICY_UPDATED_EVENT, onPolicyUpdate);
    return () => window.removeEventListener(RBAC_POLICY_UPDATED_EVENT, onPolicyUpdate);
  }, []);

  useEffect(() => {
    const syncUnit = () => {
      try {
        setSelectedBusinessUnit(
          sessionStorage.getItem('jacs_selected_business_unit') ||
            localStorage.getItem('jacs_selected_business_unit') ||
            ''
        );
      } catch {}
    };
    const syncDivision = () => {
      const saved = loadSavedB2bDivision();
      if (saved) setActiveB2bDivisionId(saved);
    };
    const handleOpenB2bRerunGl = () => {
      try {
        sessionStorage.setItem('jacs_b2b_gl_focus_tab', 'rerun_gl');
        sessionStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
        localStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
      } catch {}
      setSelectedBusinessUnit('pure_distribution');
      setActiveB2bDivisionId('finance_gl');
      saveB2bDivision('finance_gl');
      setIsCashierWorkspaceActive(false);
      setActiveNav('pure_distribution');
    };
    window.addEventListener('jacs_business_unit_changed', syncUnit);
    window.addEventListener(B2B_DIVISION_UPDATED_EVENT, syncDivision);
    window.addEventListener('jacs_open_b2b_rerun_gl', handleOpenB2bRerunGl);
    window.addEventListener('storage', syncUnit);
    return () => {
      window.removeEventListener('jacs_business_unit_changed', syncUnit);
      window.removeEventListener(B2B_DIVISION_UPDATED_EVENT, syncDivision);
      window.removeEventListener('jacs_open_b2b_rerun_gl', handleOpenB2bRerunGl);
      window.removeEventListener('storage', syncUnit);
    };
  }, [setActiveNav, setIsCashierWorkspaceActive]);

  useEffect(() => {
    try {
      const unit =
        sessionStorage.getItem('jacs_selected_business_unit') ||
        localStorage.getItem('jacs_selected_business_unit') ||
        '';
      setSelectedBusinessUnit(unit);
    } catch {}
    if (currentUser) {
      const resolvedDiv = loadSavedB2bDivision() || resolveB2bDivisionForUser(currentUser);
      setActiveB2bDivisionId(resolvedDiv);
    }
  }, [activeNav, currentUser]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        isCashierStatusMenuOpen &&
        cashierStatusMenuRef.current &&
        !cashierStatusMenuRef.current.contains(target)
      ) {
        setIsCashierStatusMenuOpen(false);
      }
      if (
        isWorkspaceMenuOpen &&
        workspaceMenuRef.current &&
        !workspaceMenuRef.current.contains(target)
      ) {
        setIsWorkspaceMenuOpen(false);
      }
      if (
        isRoleSwitcherOpen &&
        roleSwitcherMenuRef.current &&
        !roleSwitcherMenuRef.current.contains(target)
      ) {
        setIsRoleSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isCashierStatusMenuOpen, isWorkspaceMenuOpen, isRoleSwitcherOpen]);

  const activeRbacRole = useMemo<RbacRole>(
    () => resolveRbacRole(currentUser, isSuperAdminAuthenticated),
    [currentUser, isSuperAdminAuthenticated, rbacRevision]
  );

  useEffect(() => {
    if (!canAccessInternalTeamChat(activeRbacRole)) {
      setIsTeamChatOpen(false);
      setActiveInternalChatRoom(null);
    }
  }, [activeRbacRole, setActiveInternalChatRoom]);

  const allowedModules = useMemo(
    () => getAllowedModulesForUser(currentUser, isSuperAdminAuthenticated),
    [currentUser, isSuperAdminAuthenticated, rbacRevision]
  );

  const activeStationCount = Math.max(
    1,
    Math.min(
      10,
      Number(activeCashierQuota ?? businessDomainConfig?.activeStationCount ?? businessProfile?.posUnitCount ?? 2) || 2
    )
  );

  const registeredStations = useMemo(
    () =>
      generatePosStations(
        activeStationCount,
        businessDomainConfig?.activePosTypes,
        businessDomainConfig?.primaryBusinessModel
      ),
    [
      activeStationCount,
      businessDomainConfig?.activePosTypes,
      businessDomainConfig?.primaryBusinessModel,
    ]
  );

  const activeDeviceStationCode = useMemo(() => {
    const candidate = normalizeStationCode(
      boundStation?.stationCode ||
        activeTerminal?.stationCode ||
        activeTerminal?.id ||
        registeredStations[0]?.stationCode ||
        'POS-01'
    );
    return registeredStations.some((s) => s.stationCode === candidate)
      ? candidate
      : registeredStations[0]?.stationCode || 'POS-01';
  }, [boundStation?.stationCode, activeTerminal?.stationCode, activeTerminal?.id, registeredStations]);

  const stationStatusList = useMemo(() => {
    return registeredStations.map((st) => {
      const openShift = (cashierShifts || []).find(
        (s) =>
          s.status === 'OPEN' &&
          normalizeStationCode(s.stationCode || s.terminalId || s.terminalName) === st.stationCode
      );
      const status: 'ONLINE' | 'ISTIRAHAT' | 'BELUM_BUKA' = openShift
        ? openShift.isPaused
          ? 'ISTIRAHAT'
          : 'ONLINE'
        : 'BELUM_BUKA';
      return {
        stationCode: st.stationCode,
        displayName: st.displayName,
        posTypeLabel: st.posTypeLabel,
        status,
        cashierName: openShift?.cashierName || null,
        openedAt: openShift?.openedAt || null,
        pausedAt: openShift?.pausedAt || null,
      };
    });
  }, [registeredStations, cashierShifts]);

  const onlineCashierCount = useMemo(
    () => stationStatusList.filter((s) => s.status === 'ONLINE').length,
    [stationStatusList]
  );
  const pausedCashierCount = useMemo(
    () => stationStatusList.filter((s) => s.status === 'ISTIRAHAT').length,
    [stationStatusList]
  );
  const unopenedCashierCount = useMemo(
    () => stationStatusList.filter((s) => s.status === 'BELUM_BUKA').length,
    [stationStatusList]
  );
  const totalStationCount = stationStatusList.length;

  // Jika browser berada di rute workspace aktif (mis. /b2b/dashboard), aktifkan sesi MANAGER Hub otomatis
  // sehingga layar "Selamat Datang" tidak pernah muncul di atas rute workspace aktif.
  const activeRoutePreset =
    typeof window !== 'undefined' ? resolvePresetIdFromRoute(window.location.pathname) : null;

  const [isHubPrivacyActive, setIsHubPrivacyActive] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('jacs_hub_privacy_mode_v1') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncPrivacy = () => {
      try {
        setIsHubPrivacyActive(sessionStorage.getItem('jacs_hub_privacy_mode_v1') === 'true');
      } catch {}
    };
    window.addEventListener('jacs_hub_privacy_mode_changed', syncPrivacy);
    return () => window.removeEventListener('jacs_hub_privacy_mode_changed', syncPrivacy);
  }, []);

  const activeEntityDisplayName = useMemo(() => {
    const isPlaceholderEntityName = (candidate: string, configuredFlag?: boolean): boolean => {
      const cleaned = candidate.trim();
      if (!cleaned || cleaned === '-') return true;
      if (
        /grosir\s*&\s*distributor\s*demo/i.test(cleaned) ||
        /^jacs\s+.*\s+demo$/i.test(cleaned) ||
        /indonesia\s+midi/i.test(cleaned) ||
        /mitra\s+niaga\s+utama/i.test(cleaned)
      ) {
        return true;
      }
      if (/^jacs\s+enterprise$/i.test(cleaned) && !configuredFlag) {
        return true;
      }
      return false;
    };

    const activePresetForTitle =
      workspaceHubConfig.presetId || activeRoutePreset || 'B2B_NO_POS';
    const isB2bTitleScope =
      entryRoute === '/b2b/dashboard' ||
      activeRoutePreset === 'B2B_NO_POS' ||
      activePresetForTitle === 'B2B_NO_POS';

    let nsEntityName = '';
    let nsActivated = false;
    try {
      const ns = loadPresetNamespaceConfig(activePresetForTitle);
      nsEntityName = String(ns?.entityName || '').trim();
      nsActivated = Boolean(ns?.entityProfileActivated);
    } catch {}

    const readSavedName = (): { name: string; configured: boolean } => {
      try {
        const raw =
          localStorage.getItem('jacs_active_business_profile_v1') ||
          localStorage.getItem('jacs_business_profile_v1');
        if (!raw) return { name: '', configured: false };
        const parsed = JSON.parse(raw);
        return {
          name: String(
            parsed?.name || parsed?.businessName || parsed?.storeName || parsed?.companyName || ''
          ).trim(),
          configured: Boolean(parsed?.isConfigured),
        };
      } catch {
        return { name: '', configured: false };
      }
    };

    const profileName = String(
      businessProfile?.name ||
        businessProfile?.businessName ||
        (businessProfile as any)?.storeName ||
        businessProfile?.companyName ||
        ''
    ).trim();
    const savedProfile = readSavedName();
    const configured = Boolean(businessProfile?.isConfigured || savedProfile.configured || nsActivated);

    const candidates = [
      profileName,
      savedProfile.name,
      nsEntityName,
    ];
    for (const candidate of candidates) {
      if (!isPlaceholderEntityName(candidate, configured)) {
        // If fallback string stored previously while namespace has custom entity name, prefer custom entity name
        if (
          /^pure\s*b2b\s*distribution$/i.test(candidate) &&
          nsActivated &&
          nsEntityName &&
          !isPlaceholderEntityName(nsEntityName, true) &&
          !/^pure\s*b2b\s*distribution$/i.test(nsEntityName)
        ) {
          return nsEntityName;
        }
        return candidate;
      }
    }

    return isB2bTitleScope
      ? t('nav.title')
      : 'Unit Bisnis Belum Dikonfigurasi';
  }, [businessProfile, entryRoute, activeRoutePreset, workspaceHubConfig.presetId, t, language]);

  useEffect(() => {
    if (!pendingHubCard || pinLockoutUntil <= Date.now()) return;
    const timer = window.setInterval(() => setHubLockoutNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [pendingHubCard, pinLockoutUntil]);

  useEffect(() => {
    if (!currentUser && (activeRoutePreset || isWorkspaceHubOpen)) {
      const targetRole: RbacRole = 'MANAGER';
      saveActiveRoleOverride(targetRole);
      const nextUser = createRoleProfileUser(targetRole, users || []);
      setCurrentUser(nextUser);
      setIsCashierWorkspaceActive(false);
      openWorkspaceHub();
      setRbacRevision((r) => r + 1);
    }
  }, [
    currentUser,
    activeRoutePreset,
    isWorkspaceHubOpen,
    users,
    setCurrentUser,
    setIsCashierWorkspaceActive,
    openWorkspaceHub,
  ]);

  // Jika belum login & bukan di rute preset aktif, tampilkan PublicGateway ("Selamat Datang")
  if (!currentUser && !activeRoutePreset && !isWorkspaceHubOpen) {
    return (
      <>
        <ToastOverlay />
        <PublicGateway
          onLoginSuccess={(payload) => {
            const targetRoute = payload?.targetRoute;
            if (
              targetRoute !== '/b2b/dashboard' &&
              targetRoute !== '/workspace/switcher' &&
              targetRoute !== '/pos/workspace'
            ) {
              return;
            }
            const targetRole: RbacRole = 'MANAGER';

            if (targetRoute === '/b2b/dashboard') {
              try {
                sessionStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
                localStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
              } catch {}
              setSelectedBusinessUnit('pure_distribution');
            } else {
              try {
                if (sessionStorage.getItem('jacs_selected_business_unit') === 'pure_distribution') {
                  sessionStorage.removeItem('jacs_selected_business_unit');
                }
                if (localStorage.getItem('jacs_selected_business_unit') === 'pure_distribution') {
                  localStorage.removeItem('jacs_selected_business_unit');
                }
              } catch {}
              setSelectedBusinessUnit('');
            }

            saveActiveRoleOverride(targetRole);
            const nextUser = createRoleProfileUser(targetRole, users || []);
            setCurrentUser(nextUser);
            setIsCashierWorkspaceActive(false);
            setIsHubAuditLogOpen(false);
            openWorkspaceHub();
            setRbacRevision((r) => r + 1);
            try {
              if (window.location.pathname !== targetRoute) {
                window.history.replaceState(null, '', targetRoute);
              }
            } catch {}
          }}
        />
      </>
    );
  }

  // Fallback render instan saat auto-bootstrap MANAGER sedang selesai (mencegah kedipan "Selamat Datang")
  if (!currentUser) {
    return (
      <div
        className={`min-h-screen w-full flex flex-col items-center justify-center p-6 ${
          theme === 'light' ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
        }`}
      >
        <ToastOverlay />
        <WorkspaceHub
          config={workspaceHubConfig}
          entityName={activeEntityDisplayName}
          activeRoleLabel="MANAGER"
          isLight={theme === 'light'}
          onSelectCard={() => {}}
          isCardUsingDefaultPin={(card) => isDivisionUsingDefaultPin(card.b2bDivision || card.targetNav)}
          canAccessPos={workspaceHubConfig.presetId !== 'B2B_NO_POS' && workspaceHubConfig.hasPos}
        />
      </div>
    );
  }

  const activeRoleMeta = RBAC_ROLE_META[activeRbacRole];
  const isOwnerGovernanceSession = canManageGovernance(activeRbacRole);
  const isManagerSession = isManagerAuthority(activeRbacRole);
  const isOwnerReadOnly = isOwnerReadOnlyOperational(activeRbacRole);
  const canSwitchDivisions = canSwitchB2bDivisions(activeRbacRole);
  const canAccessOpsPortal = isManagerSession || isOwnerGovernanceSession || allowedModules.length > 1;

  const isB2bNoPosPreset =
    entryRoute === '/b2b/dashboard' || !workspaceHubConfig.hasPos || workspaceHubConfig.posLocked;
  const isRetailPosPreset =
    entryRoute === '/pos/workspace' && workspaceHubConfig.hasPos && !workspaceHubConfig.posLocked;
  const isHybridControlledPreset = entryRoute === '/workspace/switcher';
  const entryRouteModule: ActiveNavModule =
    isB2bNoPosPreset
      ? 'pure_distribution'
      : isHybridControlledPreset
      ? 'executive'
      : entryRoute === '/pos/workspace'
      ? 'pos'
      : (activeRoleMeta.defaultModule as ActiveNavModule) || allowedModules[0];
  const requestedModule: ActiveNavModule =
    activeNav === 'home' ? entryRouteModule : activeNav;
  const currentModule: ActiveNavModule =
    isB2bNoPosPreset && requestedModule === 'pos'
      ? 'pure_distribution'
      : requestedModule;
  const isPureB2bMode =
    isB2bNoPosPreset ||
    (!isRetailPosPreset &&
      (currentModule === 'pure_distribution' ||
        (!isHybridControlledPreset &&
          (selectedBusinessUnit.toLowerCase() === 'pure_distribution' ||
            String(currentUser?.division || '').toUpperCase() === 'PURE_DISTRIBUTION' ||
            String(currentUser?.division || '').toUpperCase().startsWith('B2B_') ||
            Boolean(currentUser?.b2bDivision)))));
  const isAuthorized =
    allowedModules.includes(currentModule) || (isPureB2bMode && currentModule === 'pure_distribution');
  const isLight = theme === 'light';
  // Bar navigasi lintas-divisi tampil untuk MANAGER pada Pure B2B, atau terkunci aktif pada HYBRID_CONTROLLED
  const isHybridWorkspaceSwitcherVisible = isHybridControlledPreset
    ? allowedModules.length > 0
    : isPureB2bMode
    ? canSwitchDivisions
    : allowedModules.length > 1;
  // Fitur Tanya AI & Ask AI Manager HANYA aktif di dalam modul/workspace Manager (bukan di navbar umum, Hub, atau POS Kasir)
  const effectiveB2bDivisionId: B2bDivisionId = isOwnerReadOnly
    ? 'finance_gl'
    : canSwitchDivisions
    ? activeB2bDivisionId
    : resolveB2bDivisionForUser(currentUser, activeRbacRole);
  const isAiFeatureAuthorized = isB2bNoPosPreset || isPureB2bMode
    ? Boolean(
        !isWorkspaceHubOpen &&
          currentModule === 'pure_distribution' &&
          effectiveB2bDivisionId === 'sales_crm' &&
          isManagerSession &&
          !isOwnerReadOnly
      )
    : Boolean(!isWorkspaceHubOpen && currentModule !== 'pos' && canUseExecutiveAi(activeRbacRole));
  const activePillarMeta = HYBRID_MANAGEMENT_PILLARS.find((p) => p.id === currentModule);
  const activeB2bDivision = getB2bDivisionMeta(effectiveB2bDivisionId);

  const handleSelectB2bDivision = (divId: B2bDivisionId) => {
    if (!canSwitchDivisions) {
      showToast('Perpindahan antar divisi hanya tersedia untuk otoritas MANAGER.', 'warning');
      return;
    }
    setActiveB2bDivisionId(divId);
    saveB2bDivision(divId);
    try {
      sessionStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
      localStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
    } catch {}
    setIsCashierWorkspaceActive(false);
    if (currentModule !== 'pure_distribution') {
      setActiveNav('pure_distribution');
    }
    setIsWorkspaceMenuOpen(false);
    showToast(`Berpindah ke Divisi ${getB2bDivisionMeta(divId).label} (Pure B2B Distribution).`, 'info');
  };



  const executeRoleSwitch = (
    targetRole: RbacRole,
    approval?: SupervisorApprovalResult
  ) => {
    const prevRole = activeRbacRole;
    saveActiveRoleOverride(targetRole);
    const nextUser = createRoleProfileUser(targetRole, users || []);
    setCurrentUser(nextUser);
    setIsCashierWorkspaceActive(false);
    setActiveNav(
      isPureB2bMode
        ? 'pure_distribution'
        : (RBAC_ROLE_META[targetRole].defaultModule as ActiveNavModule)
    );
    setIsRoleSwitcherOpen(false);
    setIsWorkspaceMenuOpen(false);
    setIsCashierStatusMenuOpen(false);
    setRbacRevision((r) => r + 1);

    const msg = approval
      ? buildSupervisorAuditMessage({
          actionType: 'GANTI_PERAN',
          cashierName: currentUser?.name || 'Pengguna Aktif',
          amount: 0,
          approverName: approval.approverName,
          approverRole: approval.approverRole,
          reason: approval.reason,
          detail: `${prevRole} -> ${targetRole}`,
          timestamp: approval.timestamp,
        })
      : `Ganti Peran RBAC: ${prevRole} -> ${targetRole} (${nextUser.name})`;

    addAuditLog('RBAC_ROLE_SWITCH', msg, approval ? 'WARNING' : 'INFO');
    showToast(
      `Peran aktif beralih ke ${RBAC_ROLE_META[targetRole].label} (${targetRole})`,
      'success'
    );
  };

  const handleRequestRoleSwitch = (targetRole: RbacRole) => {
    setIsRoleSwitcherOpen(false);
    if (targetRole === activeRbacRole) return;
    if (requiresRoleEscalationPin(activeRbacRole, targetRole)) {
      setPendingRoleEscalation(targetRole);
      return;
    }
    executeRoleSwitch(targetRole);
  };

  const handleSafeLogout = () => {
    saveActiveRoleOverride(null);
    logout();
  };

  const handleWorkspaceSwitch = (targetMod: ActiveNavModule) => {
    setIsWorkspaceMenuOpen(false);
    setIsCashierStatusMenuOpen(false);
    setIsHubAuditLogOpen(false);
    closeWorkspaceHub();

    if (targetMod === 'team-chat' && canAccessInternalTeamChat(activeRbacRole)) {
      setIsTeamChatOpen(true);
      return;
    }

    if (targetMod === 'admin' && !canManageGovernance(activeRbacRole)) {
      showToast(
        'Akses ditolak: Konsol Tata Kelola & Konfigurasi Cloud hanya untuk otoritas OWNER.',
        'error'
      );
      return;
    }

    if (targetMod !== 'home' && !canAccessModule(activeRbacRole, targetMod)) {
      showToast(
        `Akses ditolak: Peran ${activeRbacRole} tidak memiliki izin membuka modul ${String(targetMod).toUpperCase()}.`,
        'warning'
      );
      return;
    }

    if (targetMod === 'pos') {
      if (isB2bNoPosPreset || isPureB2bMode) {
        showToast(
          isB2bNoPosPreset
            ? 'Preset B2B_NO_POS aktif (hasPos=false, quotaLoket=0): Modul Kasir POS dikunci penuh.'
            : 'POS Hard-Locked (enablePOS: false): Modul Kasir POS dinonaktifkan pada Pure B2B Distribution.',
          'warning'
        );
        return;
      }
      setPendingAuthTarget(null);
      setIsCashierWorkspaceActive(false);
      setPosEntrySignal((prev) => prev + 1);
      setActiveNav('pos');
      if (typeof window !== 'undefined') {
        try {
          window.history.replaceState(
            {},
            '',
            isHybridControlledPreset ? '/workspace/switcher' : '/pos/workspace'
          );
        } catch {}
      }
      return;
    }

    if (IS_CLIENT_TRIAL_MODE) {
      setPendingAuthTarget(null);
      setIsCashierWorkspaceActive(false);
      setActiveNav(targetMod);
      return;
    }

    if (currentModule === 'pos') {
      const targetMeta = HYBRID_MANAGEMENT_PILLARS.find((p) => p.id === targetMod);
      const targetLabel =
        targetMeta?.label || (targetMod === 'admin' ? 'Konsol SuperAdmin' : String(targetMod).toUpperCase());
      setMgmtPinInput('');
      setMgmtPinError(null);
      setShowMgmtPin(false);
      setPendingAuthTarget({ moduleId: targetMod, label: targetLabel });
      return;
    }

    if (targetMod === 'pure_distribution') {
      setIsCashierWorkspaceActive(false);
      setActiveNav('pure_distribution');
      if (typeof window !== 'undefined') {
        try {
          window.history.replaceState(
            {},
            '',
            isHybridControlledPreset ? '/workspace/switcher' : '/b2b/dashboard'
          );
        } catch {}
      }
      return;
    }

    if (isPureB2bMode && targetMod !== 'admin' && targetMod !== 'team-chat') {
      const b2bFallbackMap: Partial<Record<ActiveNavModule, B2bDivisionId>> = {
        executive: 'sales_crm',
        purchasing: 'procurement_ap',
        warehouse: 'warehouse_logistics',
        finance: 'finance_gl',
      };
      const matchedDiv = b2bFallbackMap[targetMod] || 'sales_crm';
      handleSelectB2bDivision(matchedDiv);
      return;
    }

    setIsCashierWorkspaceActive(false);
    setActiveNav(targetMod);
  };

  const executeOpenHubCard = (card: WorkspaceHubCardDef) => {
    if (card.targetNav === 'audit_log') {
      setIsHubAuditLogOpen(true);
      closeWorkspaceHub();
      return;
    }

    if (
      card.targetNav === 'pos' &&
      (workspaceHubConfig.posLocked || isB2bNoPosPreset || !workspaceHubConfig.hasPos)
    ) {
      showToast(
        language === 'en'
          ? 'B2B_NO_POS preset active (hasPos=false, quotaLoket=0): POS Cashier module is fully locked.'
          : 'Preset B2B_NO_POS aktif (hasPos=false, quotaLoket=0): Modul POS & kasir dikunci penuh.',
        'warning'
      );
      return;
    }

    if (!canAccessModule(activeRbacRole, card.targetNav)) {
      const deniedMsg =
        language === 'en'
          ? `Access denied: Role ${activeRbacRole} cannot open ${card.title}.`
          : `Akses ditolak: Peran ${activeRbacRole} tidak memiliki izin membuka modul ${card.title}.`;
      addAuditLog('RBAC_ACCESS_DENIED', deniedMsg, 'WARNING');
      showToast(deniedMsg, 'warning');
      return;
    }

    setIsHubAuditLogOpen(false);
    closeWorkspaceHub();
    setIsCashierWorkspaceActive(false);

    if (card.targetNav === 'pure_distribution') {
      const nextDiv: B2bDivisionId = card.b2bDivision || 'sales_crm';
      setActiveB2bDivisionId(nextDiv);
      saveB2bDivision(nextDiv);
      try {
        sessionStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
        localStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
      } catch {}
      setSelectedBusinessUnit('pure_distribution');
      setActiveNav('pure_distribution');
      return;
    }

    try {
      if (sessionStorage.getItem('jacs_selected_business_unit') === 'pure_distribution') {
        sessionStorage.removeItem('jacs_selected_business_unit');
      }
      if (localStorage.getItem('jacs_selected_business_unit') === 'pure_distribution') {
        localStorage.removeItem('jacs_selected_business_unit');
      }
    } catch {}
    setSelectedBusinessUnit('');

    if (card.targetNav === 'pos') {
      setPosEntrySignal((prev) => prev + 1);
      setActiveNav('pos');
      return;
    }

    setActiveNav(card.targetNav);
  };

  const handleSelectWorkspaceHubCard = (card: WorkspaceHubCardDef) => {
    if (
      card.targetNav === 'pos' &&
      (workspaceHubConfig.posLocked || isB2bNoPosPreset || !workspaceHubConfig.hasPos)
    ) {
      showToast(
        language === 'en'
          ? 'B2B_NO_POS preset active (hasPos=false, quotaLoket=0): POS Cashier module is fully locked.'
          : 'Preset B2B_NO_POS aktif (hasPos=false, quotaLoket=0): Modul POS & kasir dikunci penuh.',
        'warning'
      );
      return;
    }
    if (card.targetNav !== 'audit_log' && !canAccessModule(activeRbacRole, card.targetNav)) {
      const deniedMsg =
        language === 'en'
          ? `Access denied: Role ${activeRbacRole} does not have permission to open ${card.title}.`
          : `Akses ditolak: Peran ${activeRbacRole} tidak memiliki izin membuka modul ${card.title}.`;
      addAuditLog('RBAC_ACCESS_DENIED', deniedMsg, 'WARNING');
      showToast(deniedMsg, 'warning');
      return;
    }
    setPendingHubCard(card);
    setHubPinInput('');
    setHubPinError(null);
    setShowHubPin(false);
    setHubLockoutNow(Date.now());
  };

  const handleConfirmHubPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingHubCard || isVerifyingHubPin) return;
    setIsVerifyingHubPin(true);
    setHubPinError(null);
    const pinKey = pendingHubCard.b2bDivision || pendingHubCard.targetNav;
    const res = await verifyDivisionAccessPin(pinKey, hubPinInput);
    setIsVerifyingHubPin(false);
    if (!res.allowed) {
      setHubLockoutNow(Date.now());
      setHubPinError(res.error || 'PIN divisi tidak valid.');
      return;
    }
    const approvedCard = pendingHubCard;
    setPendingHubCard(null);
    setHubPinInput('');
    setHubPinError(null);
    setShowHubPin(false);
    executeOpenHubCard(approvedCard);
  };

  const handleConfirmMgmtPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAuthTarget) return;
    if (!verifyManagementAuthPin(mgmtPinInput)) {
      setMgmtPinError('PIN Otorisasi Manajemen salah! Periksa kembali PIN 6 digit dari SuperAdmin.');
      addAuditLog(
        'MANAGEMENT_PIN_AUTH_FAILED',
        `Gagal verifikasi PIN Otorisasi Manajemen saat akses ke ${pendingAuthTarget.label} dari Kasir POS.`,
        'WARNING'
      );
      showToast('PIN Otorisasi Manajemen salah! Akses ditolak.', 'error');
      return;
    }

    const approvedMod = pendingAuthTarget.moduleId;
    const approvedLabel = pendingAuthTarget.label;
    setPendingAuthTarget(null);
    setMgmtPinInput('');
    setMgmtPinError(null);
    setIsCashierWorkspaceActive(false);
    setActiveNav(approvedMod);
    addAuditLog(
      'MANAGEMENT_PIN_AUTH_SUCCESS',
      `Verifikasi PIN Otorisasi Manajemen berhasil untuk membuka ${approvedLabel}.`,
      'INFO'
    );
    showToast(`Otorisasi berhasil. Membuka ${approvedLabel}...`, 'success');
  };

  return (
    <div
      className={`h-screen w-full flex flex-col overflow-hidden font-sans selection:bg-cyan-500 selection:text-slate-950 transition-colors duration-200 ${
        isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      <ToastOverlay />
      {isAiFeatureAuthorized && <JacsAiAssistantDrawer />}



      {/* Top Header 3-Zona: Identitas (Kiri) · Navigasi & Status Inti (Tengah) · Utilitas & Profil (Kanan) */}
      <header
        id="app-topbar"
        className={`sticky top-0 z-40 shrink-0 h-[58px] w-full max-w-full px-3 sm:px-4 lg:px-5 border-b backdrop-blur-md flex flex-nowrap items-center justify-between gap-2 sm:gap-3 lg:gap-4 ${
          isLight
            ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
            : 'bg-slate-950/95 border-slate-800/90 text-slate-100'
        }`}
      >
        {/* ZONA KIRI: Identitas Entitas / Perusahaan Aktif */}
        {(() => {
          const isEn = language === 'en';
          const storeName = activeEntityDisplayName;
          const stationNumber = String(activeDeviceStationCode || 'POS-01').replace(/^POS-/i, '').padStart(2, '0');
          const subIdentityLabel =
            isPureB2bMode
              ? isOwnerReadOnly
                ? 'Pure B2B • Audit Read-Only (OWNER)'
                : t('nav.title')
              : isOwnerGovernanceSession
              ? 'Owner • Tata Kelola & Audit Read-Only'
              : isManagerSession
              ? 'Manager Operasional'
              : currentModule === 'pos'
              ? `${isEn ? 'Cashier' : 'Kasir'} ${stationNumber}`
              : `${(isEn ? activePillarMeta?.shortLabelEn : activePillarMeta?.shortLabel) || currentUser.division || 'Operasional'}`;
          const logoStr = typeof businessProfile?.logoUrl === 'string' ? businessProfile.logoUrl : '';
          const customLogo =
            logoStr && !logoStr.includes('logo-jacs-enterprise') ? logoStr : '';

          if (isWorkspaceHubOpen && isB2bNoPosPreset) {
            return (
              <div
                id="navbar-brand-identity"
                data-entity-title={storeName}
                title={storeName}
                className="min-w-0 flex-1"
              >
                <span className="font-['Plus_Jakarta_Sans'] font-bold text-sm sm:text-base tracking-tight truncate block text-slate-900 dark:text-white">
                  {isHubPrivacyActive ? '••••••••••' : storeName}
                </span>
              </div>
            );
          }

          return (
            <div
              id="navbar-brand-identity"
              className="flex items-center gap-2.5 min-w-0 flex-1 max-w-[205px] sm:max-w-[255px] lg:max-w-[285px] xl:max-w-[315px]"
              title={`${storeName} — ${subIdentityLabel}${currentUser?.name ? ` (${currentUser.name})` : ''}`}
            >
              <div
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center overflow-hidden shrink-0 border ${
                  isLight
                    ? 'bg-slate-900 text-white border-slate-300'
                    : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35 shadow-sm shadow-cyan-500/10'
                }`}
              >
                {customLogo ? (
                  <img
                    src={customLogo}
                    alt={`${storeName} Logo`}
                    className="w-full h-full object-contain p-0.5"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="font-bold text-xs uppercase tracking-tight">
                    {storeName.slice(0, 2)}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex flex-col justify-center leading-tight">
                <span className="font-['Plus_Jakarta_Sans'] font-bold text-[13px] sm:text-sm tracking-tight truncate text-slate-900 dark:text-white">
                  {storeName}
                </span>
                <span className="text-[10.5px] font-medium tracking-wide truncate text-slate-500 dark:text-slate-400">
                  {subIdentityLabel}
                </span>
              </div>
            </div>
          );
        })()}

        {/* ZONA TENGAH: Navigasi & Status Inti (Disembunyikan saat Hub B2B_NO_POS aktif agar tanpa navbar/dropdown ganda) */}
        {!(isWorkspaceHubOpen && isB2bNoPosPreset) && (
        <div className="flex items-center justify-center gap-1.5 sm:gap-2 shrink-0">
          {isPureB2bMode && (
            <div className="flex items-center gap-1.5 shrink-0">
              <div
                className={`h-[34px] px-2.5 sm:px-3 rounded-full border text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-not-allowed ${
                  isLight
                    ? 'bg-cyan-50 border-cyan-300 text-cyan-800'
                    : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                }`}
                title="Unit Bisnis terkunci pada Pure B2B Distribution (POS Hard-Locked)"
              >
                <Truck className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t('nav.title')}</span>
                <Lock className="w-3 h-3 shrink-0 opacity-80" />
              </div>
              {isOwnerGovernanceSession && (
                <button
                  type="button"
                  onClick={() =>
                    handleWorkspaceSwitch(currentModule === 'admin' ? 'pure_distribution' : 'admin')
                  }
                  className={`h-[34px] px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0 ${
                    currentModule === 'admin'
                      ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-700 dark:text-amber-300'
                  }`}
                  title={
                    currentModule === 'admin'
                      ? 'Buka Laporan Keuangan & Audit GL (Read-Only OWNER)'
                      : 'Buka Konsol SuperAdmin / Tata Kelola (Khusus OWNER)'
                  }
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">
                    {currentModule === 'admin' ? 'Audit Keuangan (Read-Only)' : 'Konsol SuperAdmin'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsHubAuditLogOpen(false);
                  openWorkspaceHub();
                }}
                className={`h-[34px] px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                    : 'bg-slate-800/90 hover:bg-slate-700 border-slate-700 text-slate-200'
                }`}
                title="Kembali ke Portal 6 Divisi & Pemilihan Unit Bisnis"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Portal 6 Divisi</span>
              </button>
            </div>
          )}

          {/* 1. Dropdown Ringkas Status Kasir (1/2 Online) — Executive & Owner (Disembunyikan saat Pure B2B POS Hard-Lock) */}
          {(currentModule === 'executive' || isOwnerGovernanceSession || isManagerSession) && !isPureB2bMode && (
            <div className="relative shrink-0" ref={cashierStatusMenuRef}>
              <button
                type="button"
                id="navbar-cashier-status-trigger"
                onClick={() => {
                  setIsWorkspaceMenuOpen(false);
                  setIsCashierStatusMenuOpen((prev) => !prev);
                }}
                className={`h-[34px] px-2 sm:px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  onlineCashierCount > 0
                    ? isLight
                      ? 'bg-emerald-50 hover:bg-emerald-100/90 border-emerald-200/90 text-emerald-800'
                      : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/35 text-emerald-300'
                    : isLight
                    ? 'bg-amber-50 hover:bg-amber-100/90 border-amber-200/90 text-amber-800'
                    : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/35 text-amber-300'
                }`}
                title={
                  language === 'en'
                    ? `${onlineCashierCount}/${totalStationCount} Cashiers Online — Click for station details`
                    : `${onlineCashierCount}/${totalStationCount} Kasir Online — Klik untuk rincian status loket`
                }
                aria-label={
                  language === 'en'
                    ? `${onlineCashierCount} of ${totalStationCount} Cashiers Online`
                    : `${onlineCashierCount} dari ${totalStationCount} Kasir Online`
                }
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    onlineCashierCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                <span className="font-mono tabular-nums font-bold">
                  {onlineCashierCount}/{totalStationCount}
                </span>
                <span className="hidden lg:inline font-medium">Online</span>
                <ChevronDown
                  className={`w-3 h-3 shrink-0 opacity-75 transition-transform ${
                    isCashierStatusMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isCashierStatusMenuOpen && (
                <div
                  id="navbar-cashier-status-popover"
                  className={`absolute left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 mt-2 w-80 max-w-[90vw] rounded-xl border shadow-2xl p-3 z-50 space-y-2.5 ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-900'
                      : 'bg-slate-900 border-slate-700 text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <div className="text-xs font-bold">
                        {language === 'en' ? 'Live Cashier Station Status' : 'Status Live Loket Kasir'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {language === 'en'
                          ? `${onlineCashierCount} Online · ${pausedCashierCount} On Break · ${unopenedCashierCount} Closed`
                          : `${onlineCashierCount} Online · ${pausedCashierCount} Istirahat · ${unopenedCashierCount} Belum Buka`}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30">
                      {totalStationCount} {language === 'en' ? 'STATIONS' : 'LOKET'}
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                    {stationStatusList.map((st) => {
                      const isCurrentDevice = st.stationCode === activeDeviceStationCode;
                      return (
                        <div
                          key={st.stationCode}
                          className={`px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                            isCurrentDevice
                              ? isLight
                                ? 'bg-cyan-50/70 border-cyan-300'
                                : 'bg-cyan-500/10 border-cyan-500/35'
                              : isLight
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-slate-950/70 border-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-bold">{st.stationCode}</span>
                              {isCurrentDevice && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-cyan-500/20 text-cyan-700 dark:text-cyan-300">
                                  {language === 'en' ? 'THIS PC' : 'PC INI'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {st.cashierName
                                ? `${language === 'en' ? 'Cashier' : 'Kasir'}: ${st.cashierName}`
                                : st.posTypeLabel}
                            </div>
                          </div>

                          {st.status === 'ONLINE' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Online
                            </span>
                          ) : st.status === 'ISTIRAHAT' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 shrink-0">
                              <Coffee className="w-3 h-3" />
                              {language === 'en' ? 'On Break' : 'Istirahat'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30 shrink-0">
                              <Clock className="w-3 h-3" />
                              {language === 'en' ? 'Shift Not Open' : 'Belum Buka Shift'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. Navigasi Modul Sesuai Peran RBAC (Hanya tampil jika peran memiliki >1 modul) */}
          {isHybridWorkspaceSwitcherVisible && (
            <div
              id="workspace-switcher-bar"
              ref={workspaceMenuRef}
              className={`relative h-[34px] p-0.5 rounded-full border flex items-center gap-0.5 shrink-0 ${
                isLight
                  ? 'bg-slate-100 border-slate-200/90'
                  : 'bg-slate-900/90 border-slate-800'
              }`}
            >
              {allowedModules.includes('pos') && !isPureB2bMode && (
                <button
                  type="button"
                  id="btn-workspace-switcher-pos"
                  onClick={() => handleWorkspaceSwitch('pos')}
                  title={language === 'en' ? 'POS Cashier' : 'Kasir POS'}
                  aria-label={language === 'en' ? 'POS Cashier' : 'Kasir POS'}
                  className={`h-[28px] px-2 sm:px-2.5 md:px-3 rounded-full text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                    currentModule === 'pos'
                      ? 'bg-cyan-500 text-slate-950 shadow-sm'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">{language === 'en' ? 'POS Cashier' : 'Kasir POS'}</span>
                </button>
              )}

              <div className="relative shrink-0">
                <button
                  type="button"
                  id="btn-workspace-switcher-pillars"
                  onClick={() => {
                    setIsCashierStatusMenuOpen(false);
                    setIsRoleSwitcherOpen(false);
                    setIsWorkspaceMenuOpen((prev) => !prev);
                  }}
                  title={
                    isPureB2bMode
                      ? `Divisi: ${activeB2bDivision.label} — Klik untuk pindah antar 5 Divisi Operasional Pure B2B`
                      : currentModule === 'admin'
                      ? language === 'en'
                        ? 'SuperAdmin — Click to switch module'
                        : 'SuperAdmin — Klik untuk pindah modul'
                      : activePillarMeta && currentModule !== 'pos'
                      ? `${language === 'en' ? activePillarMeta.labelEn : activePillarMeta.label} — ${
                          language === 'en' ? 'Click to switch module' : 'Klik untuk pindah modul'
                        }`
                      : language === 'en'
                      ? 'Module Navigation by Access Role'
                      : 'Navigasi Modul Sesuai Hak Akses'
                  }
                  aria-label={isPureB2bMode ? `Divisi aktif: ${activeB2bDivision.label}` : language === 'en' ? 'Module Navigation' : 'Navigasi Modul'}
                  className={`h-[28px] px-2.5 sm:px-3 rounded-full text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                    currentModule !== 'pos' || isPureB2bMode
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  {isPureB2bMode ? (
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                  ) : currentModule !== 'pos' && currentModule !== 'admin' ? (
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className={isPureB2bMode ? 'inline max-w-[205px] truncate' : 'hidden md:inline'}>
                    {isPureB2bMode
                      ? `Divisi: ${activeB2bDivision.label}`
                      : currentModule === 'admin'
                      ? 'SuperAdmin'
                      : activePillarMeta && currentModule !== 'pos'
                      ? language === 'en'
                        ? activePillarMeta.shortLabelEn
                        : activePillarMeta.shortLabel
                      : activeRbacRole === 'OWNER'
                      ? 'SuperAdmin'
                      : language === 'en'
                      ? 'Modules'
                      : 'Modul'}
                  </span>
                  <ChevronDown
                    className={`w-3 h-3 shrink-0 opacity-80 transition-transform ${
                      isWorkspaceMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isWorkspaceMenuOpen && (
                  <div
                    className={`absolute right-0 mt-2.5 w-80 max-w-[92vw] rounded-xl border shadow-2xl p-1.5 z-50 space-y-1 ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-900'
                        : 'bg-slate-900 border-slate-700 text-slate-100'
                    }`}
                  >
                    <div className="px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono uppercase tracking-wider text-amber-700 dark:text-amber-500 flex items-center justify-between">
                      <span>
                        {isPureB2bMode
                          ? '5 Divisi Operasional B2B (MANAGER)'
                          : `${language === 'en' ? 'Active Modules' : 'Modul Aktif'} • ${activeRbacRole}`}
                      </span>
                      <span
                        className={
                          isLight
                            ? 'bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded text-[9px] font-bold text-amber-900'
                            : 'px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[9px] font-bold'
                        }
                      >
                        {isPureB2bMode ? 'PURE B2B' : 'RBAC'}
                      </span>
                    </div>
                    {isPureB2bMode ? (
                      B2B_DIVISIONS_META.map((div, idx) => {
                        const isActiveDiv = activeB2bDivision.id === div.id;
                        return (
                          <button
                            key={div.id}
                            type="button"
                            onClick={() => handleSelectB2bDivision(div.id)}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition ${
                              isActiveDiv
                                ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 font-semibold cursor-pointer'
                                : isLight
                                ? 'hover:bg-slate-100 text-slate-800 cursor-pointer border border-transparent'
                                : 'hover:bg-slate-800 text-slate-200 cursor-pointer border border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono font-bold shrink-0 ${
                                  isActiveDiv
                                    ? 'bg-cyan-500 text-slate-950'
                                    : isLight
                                    ? 'bg-slate-200/80 text-slate-600'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate font-semibold leading-tight">
                                  {div.label}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  {div.subtitle}
                                </div>
                              </div>
                            </div>
                            {isActiveDiv && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <>
                        {HYBRID_MANAGEMENT_PILLARS.filter((p) => allowedModules.includes(p.id)).map((pillar) => {
                          const PIcon = pillar.icon;
                          const isActivePillar = currentModule === pillar.id;
                          return (
                            <button
                              key={pillar.id}
                              type="button"
                              onClick={() => handleWorkspaceSwitch(pillar.id)}
                              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition ${
                                isActivePillar
                                  ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/40 font-semibold'
                                  : isLight
                                  ? 'hover:bg-slate-100 text-slate-800'
                                  : 'hover:bg-slate-800 text-slate-200'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <PIcon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {language === 'en' ? pillar.labelEn : pillar.label}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                        {allowedModules.includes('admin') && (
                          <button
                            type="button"
                            onClick={() => handleWorkspaceSwitch('admin')}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition border-t mt-1 pt-2 ${
                              currentModule === 'admin'
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40'
                                : isLight
                                ? 'border-slate-200 hover:bg-slate-100 text-slate-800'
                                : 'border-slate-800 hover:bg-slate-800 text-amber-300'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {language === 'en' ? 'SuperAdmin Console (Owner)' : 'Konsol SuperAdmin (Owner)'}
                              </span>
                            </span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. Lencana Peran Aktif & Quick Role Switcher (OWNER / MANAGER) */}
          {canUseRoleSwitcher(activeRbacRole) ? (
            <div className="relative shrink-0" ref={roleSwitcherMenuRef}>
              <button
                type="button"
                id="btn-rbac-role-switcher"
                onClick={() => {
                  setIsWorkspaceMenuOpen(false);
                  setIsCashierStatusMenuOpen(false);
                  setIsRoleSwitcherOpen((prev) => !prev);
                }}
                className={`h-[34px] px-2 sm:px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0 ${
                  isLight ? activeRoleMeta.badgeLight : activeRoleMeta.badgeDark
                }`}
                title={`Peran Aktif: ${activeRoleMeta.label} (${activeRbacRole}) — Klik untuk Ganti Akun / Switch Role`}
                aria-label={`Peran aktif ${activeRbacRole}, klik untuk ganti peran`}
              >
                <UserCog className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tracking-wider">{activeRbacRole}</span>
                <ChevronDown
                  className={`w-3 h-3 shrink-0 opacity-75 transition-transform ${
                    isRoleSwitcherOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isRoleSwitcherOpen && (
                <div
                  id="rbac-role-switcher-menu"
                  className={`absolute right-0 mt-2.5 w-80 max-w-[92vw] rounded-xl border shadow-2xl p-2 z-50 space-y-1.5 ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-900'
                      : 'bg-slate-900 border-slate-700 text-slate-100'
                  }`}
                >
                  <div className="px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold">
                        {language === 'en' ? 'Switch Account / Role (RBAC)' : 'Ganti Akun / Switch Role (RBAC)'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {language === 'en'
                          ? 'Escalating to Manager / Owner requires Supervisor PIN'
                          : 'Naik ke Manager / Owner wajib PIN Supervisor'}
                      </div>
                    </div>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-500/15 font-bold">
                      RBAC
                    </span>
                  </div>
                  {RBAC_ROLE_LIST.map((roleKey) => {
                    const meta = RBAC_ROLE_META[roleKey];
                    const isCurrent = roleKey === activeRbacRole;
                    const needsPin = requiresRoleEscalationPin(activeRbacRole, roleKey);
                    return (
                      <button
                        key={roleKey}
                        type="button"
                        onClick={() => handleRequestRoleSwitch(roleKey)}
                        className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer flex items-start justify-between gap-2 ${
                          isCurrent
                            ? isLight
                              ? 'bg-cyan-50 border-cyan-300'
                              : 'bg-cyan-500/15 border-cyan-500/40'
                            : isLight
                            ? 'bg-slate-50/60 hover:bg-slate-100 border-slate-200'
                            : 'bg-slate-950/60 hover:bg-slate-800 border-slate-800'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                                isLight ? meta.badgeLight : meta.badgeDark
                              }`}
                            >
                              {meta.shortLabel}
                            </span>
                            <span className="text-xs font-bold truncate">{meta.label}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                            {meta.description}
                          </p>
                        </div>
                        <div className="shrink-0 pt-0.5">
                          {isCurrent ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          ) : needsPin ? (
                            <span
                              title={
                                language === 'en'
                                  ? 'Requires Supervisor / Owner PIN'
                                  : 'Wajib PIN Supervisor / Owner'
                              }
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[9px] font-bold"
                            >
                              <Lock className="w-2.5 h-2.5" />
                              PIN
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-medium">
                              {language === 'en' ? 'Select' : 'Pilih'}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div
              className={`h-[34px] px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                isLight ? activeRoleMeta.badgeLight : activeRoleMeta.badgeDark
              }`}
              title={`Peran Aktif: ${activeRoleMeta.label} (${activeRbacRole})`}
            >
              <UserCog className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tracking-wider">{activeRbacRole}</span>
            </div>
          )}

          {/* 4. Lencana Status Cloud Ringkas / Mode PURE B2B Terkunci */}
          <DualBackendStatusWidget isPureB2bMode={isPureB2bMode} />
        </div>
        )}

        {/* ZONA KANAN: Utilitas & Profil (Panduan SOP · Tanya AI · Bahasa ID · Tema · Keluar) */}
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <button
            type="button"
            id="btn-app-topbar-sop-center"
            onClick={() => setIsSopModalOpen(true)}
            className={`h-[34px] w-[34px] lg:w-auto lg:px-2.5 rounded-lg border text-[11.5px] font-semibold font-['Plus_Jakarta_Sans'] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
            title={t('nav_sop_title')}
            aria-label={language === 'en' ? 'SOP Guide' : 'Panduan SOP'}
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
            <span className="hidden lg:inline">{t('nav.sop')}</span>
          </button>

          <div
            className={`hidden sm:block w-px h-5 mx-0.5 shrink-0 ${
              isLight ? 'bg-slate-200' : 'bg-slate-800'
            }`}
            aria-hidden="true"
          />

          {!isWorkspaceHubOpen && canAccessOpsPortal && (
            <button
              type="button"
              id="btn-app-topbar-workspace-hub"
              onClick={() => {
                setIsHubAuditLogOpen(false);
                openWorkspaceHub();
              }}
              className={`h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                isLight
                  ? 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-800'
                  : 'bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/35 text-cyan-300'
              }`}
              title={
                workspaceHubConfig.layout === 'six_division_bars'
                  ? t('nav_back_portal_6div')
                  : t('nav_back_portal_ops')
              }
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">
                {workspaceHubConfig.layout === 'six_division_bars'
                  ? t('nav_portal_6div')
                  : t('nav_portal_ops')}
              </span>
            </button>
          )}

          <button
            type="button"
            id="btn-app-topbar-language-toggle"
            data-language={language || 'id'}
            onClick={toggleLanguage}
            className={`w-[34px] h-[34px] rounded-lg border text-[11px] font-mono font-bold uppercase flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
            }`}
            title={language === 'id' ? 'Ganti Bahasa (ID / EN)' : 'Switch Language (EN / ID)'}
            aria-label={language === 'id' ? 'Ganti Bahasa' : 'Switch Language'}
          >
            {(language || 'id').toUpperCase()}
          </button>

          <button
            type="button"
            id="btn-app-topbar-theme-toggle"
            onClick={toggleTheme}
            className={`w-[34px] h-[34px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
            title={
              theme === 'dark'
                ? language === 'en'
                  ? 'Switch to Light Mode'
                  : 'Mode Terang'
                : language === 'en'
                ? 'Switch to Dark Mode'
                : 'Mode Gelap'
            }
            aria-label={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600" />
            )}
          </button>

          <button
            type="button"
            id="btn-app-topbar-logout"
            data-stop-direct-entry="true"
            onClick={(e) => {
              e.stopPropagation();
              handleSafeLogout();
            }}
            className={`h-[34px] w-[34px] lg:w-auto lg:px-2.5 rounded-lg border text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                : 'bg-rose-950/50 hover:bg-rose-600 border-rose-800/60 text-rose-300 hover:text-white'
            }`}
            title={language === 'en' ? 'Logout & return to Login gateway' : 'Keluar & kembali ke halaman Login'}
            aria-label={language === 'en' ? 'Logout' : 'Keluar'}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">{t('nav.logout')}</span>
          </button>
        </div>
      </header>

      {/* Konten Modul Aktif */}
      <main
        className={`flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 ${
          isWorkspaceHubOpen && workspaceHubConfig.layout === 'six_division_bars'
            ? 'pt-3 pb-6'
            : 'pt-3 pb-20'
        }`}
      >
        {remoteMaintenanceLock.locked &&
          (isSuperAdminAuthenticated || currentUser?.role === 'Super Admin' || currentModule === 'admin') && (
            <div className="mb-3 px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 dark:text-rose-300 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 shrink-0" />
                <span>
                  {language === 'en'
                    ? `Remote Maintenance Lock ACTIVE for target (${remoteMaintenanceLock.targetBranchId || 'ALL_BRANCHES'}):`
                    : `Remote Maintenance Lock AKTIF untuk target (${remoteMaintenanceLock.targetBranchId || 'ALL_BRANCHES'}):`}{' '}
                  &ldquo;{remoteMaintenanceLock.message}&rdquo;
                </span>
              </div>
              <span className="text-[10px] font-mono opacity-80">
                {language === 'en' ? 'SuperAdmin console remains unlocked' : 'Konsol SuperAdmin tetap terbuka'}
              </span>
            </div>
          )}

        <SystemHealthNotificationBanner />

        {isWorkspaceHubOpen ? (
          <WorkspaceHub
            config={workspaceHubConfig}
            entityName={activeEntityDisplayName}
            activeRoleLabel={activeRoleMeta.shortLabel}
            isLight={isLight}
            onSelectCard={handleSelectWorkspaceHubCard}
            isCardUsingDefaultPin={(card) =>
              isDivisionUsingDefaultPin(card.b2bDivision || card.targetNav)
            }
            canAccessPos={canAccessModule(activeRbacRole, 'pos')}
          />
        ) : isHubAuditLogOpen ? (
          <div className="max-w-6xl mx-auto w-full space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  className={`font-['Plus_Jakarta_Sans'] text-lg font-bold ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {t('action.auditLog')} ({workspaceHubConfig.presetId})
                </h2>
                <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  {t('hub_audit_desc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsHubAuditLogOpen(false);
                  openWorkspaceHub();
                }}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>
                  {workspaceHubConfig.layout === 'six_division_bars'
                    ? t('nav_back_portal_6div')
                    : t('nav_back_portal_ops')}
                </span>
              </button>
            </div>
            <ExecutiveAuditLogTab isDark={!isLight} />
          </div>
        ) : remoteMaintenanceLock.locked &&
        !isSuperAdminAuthenticated &&
        currentUser?.role !== 'Super Admin' &&
        currentModule !== 'admin' &&
        (!remoteMaintenanceLock.targetBranchId ||
          remoteMaintenanceLock.targetBranchId === 'ALL_BRANCHES' ||
          remoteMaintenanceLock.targetBranchId === activeBranchId) ? (
          <div className="min-h-[75vh] flex items-center justify-center p-6">
            <div
              className={`max-w-lg w-full p-7 rounded-3xl border text-center space-y-5 shadow-2xl ${
                isLight
                  ? 'bg-[#F6F8FB] border-rose-300 text-slate-900'
                  : 'bg-[#161b22] border-rose-500/40 text-slate-100'
              }`}
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center">
                <Lock className="w-7 h-7 animate-pulse" />
              </div>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-[10px] font-mono font-bold text-rose-500 uppercase tracking-wider">
                  REMOTE_MAINTENANCE_LOCK • {activeBranchId}
                </div>
                <h2 className="text-lg font-black uppercase tracking-wide">
                  {language === 'en' ? 'Terminal Under Maintenance' : 'Terminal Sedang Dalam Pemeliharaan'}
                </h2>
                <p
                  className={`text-sm font-medium p-3.5 rounded-xl border ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-700'
                      : 'bg-[#0d1117] border-gray-800 text-slate-200'
                  }`}
                >
                  {remoteMaintenanceLock.message}
                </p>
                {remoteMaintenanceLock.lockedAt && (
                  <p className="text-[11px] font-mono text-slate-400">
                    {language === 'en' ? 'Locked by' : 'Dikunci oleh'}{' '}
                    {remoteMaintenanceLock.lockedBy || (language === 'en' ? 'Central SuperAdmin' : 'SuperAdmin Pusat')}{' '}
                    {language === 'en' ? 'at' : 'pada'}{' '}
                    {new Date(remoteMaintenanceLock.lockedAt).toLocaleString(language === 'en' ? 'en-US' : 'id-ID')}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await triggerManualHeartbeatPoll();
                    showToast(
                      language === 'en'
                        ? 'Maintenance status checked with central server.'
                        : 'Status pemeliharaan diperiksa ke server pusat.',
                      'info'
                    );
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Check Central Status' : 'Periksa Status Pusat'}</span>
                </button>
                <button
                  type="button"
                  data-stop-direct-entry="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    logout();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Back to Login Gateway' : 'Kembali ke Gateway Login'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : !isAuthorized ? (
          <div className="min-h-[70vh] flex items-center justify-center p-6">
            <div
              className={`max-w-lg w-full p-7 rounded-2xl border text-center space-y-4 shadow-xl ${
                isLight ? 'bg-white border-rose-300 text-slate-900' : 'bg-slate-900 border-rose-500/40 text-slate-100'
              }`}
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-500 flex items-center justify-center">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-rose-500/15 text-rose-500 border border-rose-500/30">
                  <Lock className="w-3 h-3" />
                  <span>{language === 'en' ? `RBAC • ACTIVE ROLE: ${activeRbacRole}` : `RBAC • PERAN AKTIF: ${activeRbacRole}`}</span>
                </div>
                <h2 className="text-base sm:text-lg font-black tracking-tight text-rose-500">
                  {currentModule === 'team-chat'
                    ? language === 'en'
                      ? 'Access Denied — Team Chat is for Non-Cashier Divisions Only'
                      : TEAM_CHAT_ACCESS_DENIED_HEADLINE
                    : language === 'en'
                    ? 'Access Denied — Restricted Module'
                    : ACCESS_DENIED_HEADLINE}
                </h2>
                <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  {language === 'en' ? (
                    <>
                      Your current account role is <span className="font-bold text-cyan-500">{activeRoleMeta.label} ({activeRbacRole})</span> and does not have permission to access module{' '}
                      <span className="font-mono font-bold uppercase">{currentModule}</span>.
                    </>
                  ) : (
                    <>
                      Akun Anda saat ini berstatus <span className="font-bold text-cyan-500">{activeRoleMeta.label} ({activeRbacRole})</span> dan tidak memiliki hak akses untuk membuka modul{' '}
                      <span className="font-mono font-bold uppercase">{currentModule}</span>.
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveNav(entryRouteModule)}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Back to My Module' : 'Kembali ke Modul Saya'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRoleEscalation('OWNER')}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Unlock with Owner PIN' : 'Buka dengan PIN Owner'}</span>
                </button>
                <button
                  type="button"
                  data-stop-direct-entry="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSafeLogout();
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Logout' : 'Keluar'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <ModuleErrorBoundary
            key={`${currentModule}-${moduleResetCounter}`}
            activeModule={currentModule}
            branchId={activeBranchId}
            isLight={isLight}
            onErrorCaptured={recordSystemError}
            onResetModule={() => setModuleResetCounter((c) => c + 1)}
          >
            <Suspense
              fallback={
                <div className="flex items-center justify-center h-64 text-xs font-mono text-cyan-400">
                  Memuat modul operasional...
                </div>
              }
            >
              {currentModule === 'executive' && !isPureB2bMode && <ExecutiveModule />}
              {currentModule === 'pos' && !isPureB2bMode && <POSModule returnToRegisterSignal={posEntrySignal} />}
              {currentModule === 'master-data' && !isPureB2bMode && <MasterDataModule />}
              {currentModule === 'warehouse' && !isPureB2bMode && <WarehouseModule />}
              {currentModule === 'purchasing' && !isPureB2bMode && <PurchasingModule />}
              {currentModule === 'finance' && !isPureB2bMode && <FinanceModule />}
              {currentModule === 'hr' && <HRModule />}
              {currentModule === 'team-chat' && <InternalTeamChatModule />}
              {currentModule === 'admin' && canManageGovernance(activeRbacRole) && <SuperAdminModule />}
              {(currentModule === 'pure_distribution' || (isPureB2bMode && currentModule !== 'admin' && currentModule !== 'team-chat' && currentModule !== 'hr')) && (
                <PureDistributionModule
                  activeDivisionOverride={effectiveB2bDivisionId}
                  onDivisionChange={(div) => setActiveB2bDivisionId(div)}
                />
              )}
            </Suspense>
          </ModuleErrorBoundary>
        )}
      </main>

      {/* Modal Verifikasi PIN Divisi (Default Standar/Demo: 1234 • dapat diubah di SuperAdmin) */}
      {pendingHubCard && (() => {
        const pinKey = pendingHubCard.b2bDivision || pendingHubCard.targetNav;
        const usingDefaultPin = isDivisionUsingDefaultPin(pinKey);
        const remainingLockSec = Math.max(0, Math.ceil((pinLockoutUntil - hubLockoutNow) / 1000));
        const isLocked = remainingLockSec > 0;
        return (
          <div
            id="modal-division-pin-gate"
            className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPendingHubCard(null)}
          >
            <div
              className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-900'
                  : 'bg-slate-900 border-slate-700 text-slate-100'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
                  isLight ? 'border-slate-200' : 'border-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-500 flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold truncate">
                      {t('pin.title')}:{' '}
                      {getTranslatedText(
                        language,
                        `div.${pendingHubCard.id === 'pos_locked' ? 'pos' : pendingHubCard.id}.title`,
                        undefined,
                        pendingHubCard.title
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeEntityDisplayName} • {workspaceHubConfig.presetId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingHubCard(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label={language === 'en' ? 'Close division PIN modal' : 'Tutup modal PIN divisi'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmHubPinSubmit} className="p-5 space-y-4">
                <div
                  className={`rounded-xl border px-3 py-2.5 text-[11px] flex items-start gap-2 ${
                    usingDefaultPin
                      ? isLight
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      : isLight
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  }`}
                >
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {usingDefaultPin ? (
                      <>
                        <strong>{t('pin_modal_demo_label')}</strong> {t('pin_modal_demo_desc')}
                      </>
                    ) : (
                      <>
                        <strong>{t('pin_modal_custom_label')}</strong> {t('pin_modal_custom_desc')}
                      </>
                    )}
                  </span>
                </div>

                {isLocked && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500 font-semibold flex items-center gap-2">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>
                      {remainingLockSec >= 30
                        ? t('pin.lockout')
                        : language === 'en'
                        ? `${t('pin.lockout')} (${remainingLockSec}s remaining)`
                        : `${t('pin.lockout')} (sisa ${remainingLockSec} detik)`}
                    </span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="input-division-pin-gate"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    {t('pin_modal_input_label')}
                  </label>
                  <div className="relative">
                    <input
                      id="input-division-pin-gate"
                      type={showHubPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoFocus
                      disabled={isLocked || isVerifyingHubPin}
                      value={hubPinInput}
                      onChange={(e) => {
                        setHubPinInput(e.target.value);
                        if (hubPinError) setHubPinError(null);
                      }}
                      placeholder={
                        usingDefaultPin
                          ? 'Default: 1234'
                          : language === 'en'
                          ? 'Custom division PIN'
                          : 'PIN kustom divisi'
                      }
                      className={`w-full py-2.5 pl-3.5 pr-10 rounded-xl border font-mono text-sm tracking-widest outline-none ${
                        hubPinError
                          ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                          : isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-sky-500'
                          : 'bg-slate-950 border-slate-700 text-white focus:border-cyan-400'
                      }`}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowHubPin((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                      aria-label={showHubPin ? 'Hide PIN' : 'Show PIN'}
                    >
                      {showHubPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {hubPinError && (
                    <p className="text-[11px] font-semibold text-rose-500">{hubPinError}</p>
                  )}
                  {!isLocked && pinFailedAttempts > 0 && !hubPinError && (
                    <p className="text-[11px] text-amber-500 font-mono">
                      {language === 'en'
                        ? `Failed attempts: ${pinFailedAttempts}/5`
                        : `Percobaan gagal: ${pinFailedAttempts}/5`}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPendingHubCard(null)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      isLight
                        ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    {t('pin_modal_cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isLocked || isVerifyingHubPin || !hubPinInput.trim()}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                      isLocked || isVerifyingHubPin || !hubPinInput.trim()
                        ? 'bg-slate-500/40 text-slate-300 cursor-not-allowed'
                        : 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {isVerifyingHubPin
                        ? language === 'en'
                          ? 'Verifying...'
                          : 'Memverifikasi...'
                        : t('pin_modal_unlock')}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Modal Verifikasi PIN Otorisasi Manajemen (6 Digit) saat keluar dari Kasir POS ke 6 Pilar Manajemen */}
      {pendingAuthTarget && (
        <div
          id="modal-mgmt-auth-pin-navbar"
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingAuthTarget(null)}
        >
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
              isLight
                ? 'bg-white border-amber-400 text-slate-900'
                : 'bg-slate-900 border-amber-500/50 text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-500 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">PIN Otorisasi Manajemen</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tujuan: <strong className="text-amber-500">{pendingAuthTarget.label}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingAuthTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup modal PIN"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmMgmtPinSubmit} className="p-5 space-y-4">
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Masukkan <strong>PIN Otorisasi Manajemen (6 digit)</strong> yang diatur di Konsol SuperAdmin sebelum meninggalkan layar Kasir POS.
              </p>

              <div className="space-y-1.5">
                <label
                  htmlFor="input-verify-mgmt-pin-navbar"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  PIN 6 Digit
                </label>
                <div className="relative">
                  <input
                    id="input-verify-mgmt-pin-navbar"
                    type={showMgmtPin ? 'text' : 'password'}
                    inputMode="numeric"
                    autoFocus
                    maxLength={6}
                    value={mgmtPinInput}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setMgmtPinInput(digits);
                      setMgmtPinError(null);
                    }}
                    placeholder="••••••"
                    className={`w-full px-4 py-3 pr-11 rounded-xl border font-mono font-bold text-lg tracking-[0.4em] text-center outline-none transition ${
                      mgmtPinError
                        ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                        : isLight
                        ? 'bg-slate-50 border-slate-300 focus:border-amber-500 text-slate-900'
                        : 'bg-slate-950 border-slate-700 focus:border-amber-400 text-amber-300'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowMgmtPin((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-400 cursor-pointer"
                    aria-label="Tampilkan atau sembunyikan PIN"
                  >
                    {showMgmtPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mgmtPinError && (
                <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{mgmtPinError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingAuthTarget(null)}
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                  }`}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verifikasi &amp; Buka</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Otorisasi PIN Supervisor saat Eskalasi Peran (CASHIER/WAREHOUSE -> MANAGER/OWNER) */}
      <SupervisorPinModal
        isOpen={Boolean(pendingRoleEscalation)}
        onClose={() => setPendingRoleEscalation(null)}
        actionType="GANTI_PERAN"
        title={
          pendingRoleEscalation
            ? `Verifikasi PIN untuk Beralih ke ${RBAC_ROLE_META[pendingRoleEscalation].label}`
            : 'Verifikasi PIN Eskalasi Peran'
        }
        subtitle="Eskalasi hak akses dari Kasir / Gudang ke peran Manajer atau Owner wajib diverifikasi dengan PIN Supervisor / Owner."
        cashierName={currentUser?.name || activeRoleMeta.label}
        detailText={
          pendingRoleEscalation
            ? `Perpindahan Peran: ${activeRbacRole} → ${pendingRoleEscalation}`
            : undefined
        }
        onAuthorized={(approval) => {
          const target = pendingRoleEscalation;
          setPendingRoleEscalation(null);
          if (target) {
            executeRoleSwitch(target, approval);
          }
        }}
      />

      {/* TERMINAL IDLE AUTO-LOCK FULL-SCREEN OVERLAY — KHUSUS MODUL KASIR POS */}
      {isIdleLocked && currentModule === 'pos' && (
        <div className="fixed inset-0 z-[150] bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl border border-amber-500/50 bg-[#0d1117] text-white p-6 shadow-[0_0_40px_rgba(245,158,11,0.22)] space-y-5">
            <div className="flex items-center gap-3.5 pb-4 border-b border-gray-800">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    TERMINAL IDLE AUTO-LOCK • POS
                  </span>
                </div>
                <h3 className="text-base font-black mt-1">
                  Layar Terminal Kasir POS Terkunci Otomatis
                </h3>
                <p className="text-[11px] text-gray-400">
                  {String(businessProfile?.name || 'Unit Bisnis Aktif').replace(/INDONESIA\s+MIDI|PT\s+Mitra\s+Niaga\s+Utama/gi, 'Unit Bisnis Aktif')} • Modul KASIR POS
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#161b22] border border-gray-800 text-xs space-y-1">
              <div className="flex items-center justify-between text-gray-400 text-[11px] font-mono">
                <span>Alasan Kunci:</span>
                <span className="text-amber-400 font-semibold">
                  {idleAutoLockMinutes > 0 ? `Auto-Lock (${idleAutoLockMinutes} Menit)` : 'Manual Lock'}
                </span>
              </div>
              <p className="text-gray-300 text-[11px]">{idleLockReason}</p>
              {idleLockedAt && (
                <p className="text-[10px] font-mono text-gray-500">
                  Waktu Terkunci: {new Date(idleLockedAt).toLocaleTimeString('id-ID')}
                </p>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIdleUnlockError(null);
                setIsUnlockingIdle(true);
                const res = await unlockIdleScreen(idleUnlockPin);
                setIsUnlockingIdle(false);
                if (res.success) {
                  setIdleUnlockPin('');
                  setIdleUnlockError(null);
                } else {
                  setIdleUnlockError(res.message);
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                  Masukkan PIN Divisi / Operator (4 Digit) atau PIN Manajemen (6 Digit)
                </label>
                <input
                  type="password"
                  autoFocus
                  value={idleUnlockPin}
                  onChange={(e) => {
                    setIdleUnlockPin(e.target.value);
                    setIdleUnlockError(null);
                  }}
                  placeholder="•••••• (PIN Divisi / Manajemen)"
                  className="w-full px-4 py-3 rounded-xl border border-gray-700 bg-[#090d13] text-amber-300 font-mono font-bold text-center text-lg tracking-[0.35em] focus:outline-none focus:border-amber-400"
                />
              </div>

              {idleUnlockError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{idleUnlockError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isUnlockingIdle || !idleUnlockPin.trim()}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-amber-500/20"
              >
                <KeyRound className="w-4 h-4" />
                <span>{isUnlockingIdle ? 'Memverifikasi PIN...' : 'Buka Kunci Layar Terminal'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pusat Panduan SOP Operasional (Akses Universal: Owner, Supervisor & Kasir) */}
      {isSopModalOpen && (
        <div
          id="modal-global-sop-center"
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSopModalOpen(false);
          }}
        >
          <div
            className={`w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-2xl border p-4 sm:p-5 shadow-2xl space-y-4 ${
              isLight
                ? 'bg-slate-50 border-slate-200 text-slate-900'
                : 'bg-[#0b1120] border-slate-800 text-slate-100'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div
                className={`inline-flex items-center p-1 rounded-lg border ${
                  isLight ? 'bg-slate-200/70 border-slate-300' : 'bg-slate-900 border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setGlobalSopTab('features')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    globalSopTab === 'features'
                      ? 'bg-cyan-600 text-white'
                      : isLight
                        ? 'text-slate-700 hover:bg-white'
                        : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  SOP Per Fitur (6 Kategori)
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalSopTab('divisions')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    globalSopTab === 'divisions'
                      ? 'bg-cyan-600 text-white'
                      : isLight
                        ? 'text-slate-700 hover:bg-white'
                        : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  SOP Per Divisi (Siap Teruskan)
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsSopModalOpen(false)}
                className={`p-1.5 rounded-lg border transition cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                }`}
                aria-label="Tutup Pusat SOP"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {globalSopTab === 'features' ? (
              <OperationalSopGuide
                compactHeader
                initialRoleFilter={
                  (activeRbacRole === 'CASHIER'
                    ? 'CASHIER'
                    : activeRbacRole === 'MANAGER'
                      ? 'SUPERVISOR'
                      : 'ALL') as SopTargetRole
                }
              />
            ) : (
              <DivisionSopHandbookTab isDark={!isLight} hideFeatureModeSwitch />
            )}
          </div>
        </div>
      )}

      {/* Modal Sukses Pembayaran & Struk POS Global (Terhubung dengan ThermalReceiptPrintModal 58mm/80mm) */}
      <ReceiptModal />

      {/* Chat Box Ringkas Melayang di Sudut Kanan Bawah (Tersembunyi untuk Kasir) */}
      {canAccessInternalTeamChat(activeRbacRole) && (() => {
        const readerKey = currentUser?.id ? `user:${currentUser.id}` : `role:${activeRbacRole}`;
        const unreadAuthorizedCount = (internalChatMessages || []).filter((m) => {
          if (!isUnreadRealTeamChatMessage(m, readerKey, currentUser?.id)) return false;
          if (m.mode === 'DIVISION' || m.isPrivateDivision) {
            const divKey = m.divisionKey || getDivisionKeyFromThreadId(m.threadId);
            if (divKey && !canAccessPrivateChatDivision(divKey, activeRbacRole, currentUser)) {
              return false;
            }
          }
          return true;
        }).length;

        const isChatActive = isTeamChatOpen;
        const hasUnread = unreadAuthorizedCount > 0;
        const isLitWithActivity = isChatActive || hasUnread;

        const handleCloseFloatingChat = () => {
          setIsTeamChatOpen(false);
          setActiveInternalChatRoom(null);
        };

        const handleToggleFloatingChat = () => {
          if (isTeamChatOpen) {
            handleCloseFloatingChat();
          } else {
            setIsTeamChatOpen(true);
          }
        };

        const isEnChat = language === 'en';

        return (
          <div className="fixed bottom-4 right-4 z-[70] print:hidden flex flex-col items-end gap-2.5">
            {isChatActive && (
              <Suspense
                fallback={
                  <div
                    className={`w-[356px] h-[200px] rounded-2xl border shadow-2xl flex items-center justify-center text-xs ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-600'
                        : 'bg-[#111722] border-slate-700 text-slate-300'
                    }`}
                  >
                    {isEnChat ? 'Loading Team Chat...' : 'Memuat Chat Tim...'}
                  </div>
                }
              >
                <InternalTeamChatModule
                  compactFloating
                  onMinimize={handleCloseFloatingChat}
                />
              </Suspense>
            )}

            <button
              type="button"
              id="btn-app-floating-team-chat"
              onClick={handleToggleFloatingChat}
              className={`flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full border shadow-lg transition-all cursor-pointer ${
                isLitWithActivity
                  ? isLight
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-emerald-500/25 ring-2 ring-emerald-400/40'
                    : 'bg-[#111722] border-emerald-400/80 text-emerald-100 shadow-emerald-500/30 ring-2 ring-emerald-500/35'
                  : isLight
                  ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 shadow-slate-900/10'
                  : 'bg-[#111722] hover:bg-slate-800 border-slate-700 text-slate-300 shadow-black/40'
              }`}
              title={
                isChatActive
                  ? isEnChat
                    ? 'Close Team Chat'
                    : 'Tutup Chat Tim'
                  : isEnChat
                  ? 'Open Team Chat'
                  : 'Buka Chat Tim'
              }
              aria-label={isEnChat ? 'Team Chat' : 'Chat Tim'}
            >
              {/* Ikon Warna Identik Menyala Saat Aktif/Ada Aktivitas + Badge Notifikasi Merah */}
              <span
                className={`relative w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                  isLitWithActivity
                    ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/45 ring-2 ring-emerald-400/50'
                    : isLight
                    ? 'bg-slate-200 text-slate-500'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                {hasUnread ? (
                  <span
                    className={`absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-red-500 text-white text-[9.5px] font-mono font-bold flex items-center justify-center shadow-sm shadow-red-500/50 ring-2 ${
                      isLight ? 'ring-white' : 'ring-[#111722]'
                    }`}
                  >
                    {unreadAuthorizedCount > 99 ? '99+' : unreadAuthorizedCount}
                  </span>
                ) : (
                  <span
                    className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ${
                      isChatActive ? 'bg-emerald-400' : 'bg-slate-400'
                    } ${isLight ? 'ring-white' : 'ring-[#111722]'}`}
                  />
                )}
              </span>

              <div className="text-left leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold whitespace-nowrap">
                    {isChatActive && activeInternalChatRoom
                      ? activeInternalChatRoom.shortLabel
                      : isEnChat
                      ? 'Team Chat'
                      : 'Chat Tim'}
                  </span>
                  {hasUnread && (
                    <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-red-500 text-white text-[10px] font-mono font-bold inline-flex items-center justify-center leading-none shadow-xs shadow-red-500/40">
                      {unreadAuthorizedCount > 99 ? '99+' : unreadAuthorizedCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 text-[10px] mt-0.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isChatActive
                        ? 'bg-emerald-500'
                        : hasUnread
                        ? 'bg-red-500'
                        : 'bg-slate-400'
                    }`}
                  />
                  <span
                    className={
                      isChatActive
                        ? 'text-emerald-500 font-semibold'
                        : hasUnread
                        ? 'text-red-500 font-semibold'
                        : 'text-slate-400'
                    }
                  >
                    {isChatActive
                      ? isEnChat
                        ? 'Active'
                        : 'Aktif'
                      : hasUnread
                      ? isEnChat
                        ? `${unreadAuthorizedCount} new`
                        : `${unreadAuthorizedCount} pesan baru`
                      : isEnChat
                      ? 'Inactive'
                      : 'Tidak Aktif'}
                  </span>
                </div>
              </div>
            </button>
          </div>
        );
      })()}

      {/* Developer / System Credit Footer (Geser kiri dengan ruang kanan untuk widget Team Chat) */}
      <footer
        className={`shrink-0 px-4 py-1.5 border-t text-[10px] font-mono flex items-center justify-start gap-3 flex-wrap print:hidden ${
          canAccessInternalTeamChat(activeRbacRole) ? 'pr-44 sm:pr-56' : ''
        } ${
          isLight
            ? 'bg-white/85 border-slate-200/80 text-slate-500'
            : 'bg-slate-950/90 border-slate-800/80 text-slate-500'
        }`}
      >
        <div className="flex items-center gap-2 shrink-0">
          <img
            src="/logo-jacs-enterprise.png"
            alt="Jacs Enterprise"
            className="w-4 h-4 object-contain rounded-sm shrink-0"
          />
          <span>
            Powered by <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>Jacs Enterprise</strong>
          </span>
        </div>
        {(() => {
          const footerEntity = String(businessProfile?.name || '').trim();
          const isValidFooterEntity =
            footerEntity &&
            !/indonesia\s+midi/i.test(footerEntity) &&
            !/mitra\s+niaga\s+utama/i.test(footerEntity);
          if (!isValidFooterEntity) return null;
          return (
            <>
              <span className="opacity-40 hidden sm:inline">•</span>
              <span className="truncate">
                Entitas Aktif:{' '}
                <strong className={isLight ? 'text-slate-700' : 'text-slate-300'}>
                  {footerEntity}
                </strong>
              </span>
            </>
          );
        })()}
      </footer>
    </div>
  );
};

export function App() {
  return (
    <AuditProvider>
      <AppProvider>
        <MainLayout />
      </AppProvider>
    </AuditProvider>
  );
}

export default App;