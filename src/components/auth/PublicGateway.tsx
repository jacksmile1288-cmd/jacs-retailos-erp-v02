import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Briefcase,
  Users,
  CreditCard,
  ShoppingBag,
  Boxes,
  Store,
  Truck,
  Lock,
  Unlock,
  LogIn,
  User as UserIcon,
  AlertCircle,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Loader2,
  ShieldCheck,
  Sparkles,
  ChevronDown,
  MonitorPlay,
  Download,
  FlaskConical,
  RefreshCw,
  Building2,
  Check
} from 'lucide-react';
import { User } from '../../types';
import { signSessionPayload } from '../../utils/securityUtils';
import {
  DEMO_SANDBOX_ACTIVE_USER_KEY,
  DEMO_SANDBOX_SESSION_SIG_KEY,
} from '../../utils/demoSandbox';

interface PublicGatewayProps {
  onLoginSuccess: (user: any) => void;
}

interface ModuleCardConfig {
  id: string;
  title: string;
  subTitle: string;
  colorHex: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  defaultUsername: string;
}

const GATEWAY_MODULES: ModuleCardConfig[] = [
  {
    id: 'executive',
    title: 'Executive & Management',
    subTitle: 'KPI, Analitik & Otorisasi',
    colorHex: '#3B82F6',
    icon: Briefcase,
    defaultUsername: 'Executive',
  },
  {
    id: 'finance',
    title: 'Finance & Accounting',
    subTitle: 'Kas, Bank, AP/AR & Ledger',
    colorHex: '#22C55E',
    icon: CreditCard,
    defaultUsername: 'Finance',
  },
  {
    id: 'purchasing',
    title: 'Purchasing',
    subTitle: 'Purchase Request & Order',
    colorHex: '#F97316',
    icon: ShoppingBag,
    defaultUsername: 'Purchasing',
  },
  {
    id: 'pos',
    title: 'Point of Sale (POS)',
    subTitle: 'Kasir & Transaksi 80mm',
    colorHex: '#F43F5E',
    icon: Store,
    defaultUsername: 'Kasir',
  },
  {
    id: 'warehouse',
    title: 'Warehouse & Inventory',
    subTitle: 'SKU, Mutasi & Stock Opname',
    colorHex: '#06B6D4',
    icon: Boxes,
    defaultUsername: 'Gudang',
  },
  {
    id: 'hr',
    title: 'Human Resources (HR)',
    subTitle: 'Direktori Staf, Presensi & Cuti',
    colorHex: '#A855F7',
    icon: Users,
    defaultUsername: 'HR',
  },
];

const PURE_DISTRIBUTION_DIVISIONS = [
  {
    id: 'executive',
    title: 'Executive & Command Center',
    subTitle: 'AI Co-Pilot Owner, Customer 360° & Migrasi',
    colorHex: '#3B82F6',
    icon: Briefcase,
    tabKey: 'command',
  },
  {
    id: 'purchasing',
    title: 'Purchasing & Pricing',
    subTitle: 'Trade Promotion Scheme & Revisi Harga',
    colorHex: '#F97316',
    icon: ShoppingBag,
    tabKey: 'promo',
  },
  {
    id: 'sales_b2b',
    title: 'Sales B2B',
    subTitle: 'Master Outlet B2B & Sales Order (SO)',
    colorHex: '#8B5CF6',
    icon: Users,
    tabKey: 'sales_order',
  },
  {
    id: 'pos',
    title: 'Point of Sale (POS)',
    subTitle: 'POS Hard-Locked (enablePOS: false)',
    colorHex: '#F43F5E',
    icon: Store,
    isLocked: true,
  },
  {
    id: 'warehouse_fleet',
    title: 'Warehouse & Fleet',
    subTitle: 'Multi-Gudang FEFO, DO, Manifest & e-POD',
    colorHex: '#06B6D4',
    icon: Truck,
    tabKey: 'warehouse_fleet',
  },
  {
    id: 'finance_gl',
    title: 'Finance & GL',
    subTitle: 'Tagihan QRIS/Giro, Return CN & Ledger',
    colorHex: '#22C55E',
    icon: CreditCard,
    tabKey: 'billing',
  },
];

const BUSINESS_UNITS = [
  { id: 'retail', name: 'Retail & Minimarket' },
  { id: 'fnb', name: 'F&B / Resto' },
  { id: 'pharmacy', name: 'Pharmacy / Apotek' },
  { id: 'building_materials', name: 'Building Materials' },
  { id: 'wholesale', name: 'Wholesale & Distribution' },
  { id: 'pure_distribution', name: 'Pure B2B Distribution' },
  { id: 'umkm', name: 'UMKM / Warung' },
  { id: 'automotive', name: 'Otomotif / Sparepart' },
  { id: 'services', name: 'Jasa / Layanan' },
];

export const PublicGateway: React.FC<PublicGatewayProps> = ({ onLoginSuccess }) => {
  const {
    showToast,
    setCurrentUser,
    setActiveUser,
    setActiveNav,
    addAuditLog,
    theme,
    toggleTheme,
    businessProfile,
    pwaInstallPrompt,
    triggerPwaInstall,
    isDemoSandbox,
  } = useApp();

  // Top Business Unit Navbar state (persisted so Header & App stay synced)
  const [selectedBusinessUnit, setSelectedBusinessUnitState] = useState<string | null>(() => {
    try {
      return (
        sessionStorage.getItem('jacs_selected_business_unit') ||
        localStorage.getItem('jacs_selected_business_unit') ||
        null
      );
    } catch {
      return null;
    }
  });

  const setSelectedBusinessUnit = useCallback((unitId: string | null) => {
    setSelectedBusinessUnitState(unitId);
    try {
      if (unitId) {
        sessionStorage.setItem('jacs_selected_business_unit', unitId);
        localStorage.setItem('jacs_selected_business_unit', unitId);
      } else {
        sessionStorage.removeItem('jacs_selected_business_unit');
        localStorage.removeItem('jacs_selected_business_unit');
      }
      window.dispatchEvent(new Event('jacs_business_unit_changed'));
    } catch {}
  }, []);

  // PIN Protection: OFF (Open Mode) by default
  const [isPinProtectionEnabled, setIsPinProtectionEnabled] = useState<boolean>(false);

  const [selectedModuleId, setSelectedModuleId] = useState<string>('pos');
  const [hoveredModuleId, setHoveredModuleId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem('jacs_demo_sandbox_active_v1');
      sessionStorage.removeItem('jacs_demo_sandbox_active_v1');
      const keys = [
        'jacs_active_business_profile_v1',
        'jacs_erp_business_profile',
        'jacs_company_profile',
        'jacs_retailos_erp_v2_2_business_profile',
        'jacs_business_profile',
        'jacs_retailos_business_profile',
        'jacs_active_business_profile',
      ];
      keys.forEach((k) => {
        const val = localStorage.getItem(k);
        if (val && /grosir\s*&\s*distributor\s*demo|jacs\s+[a-z& ]+\s+demo/i.test(val)) {
          const updated = val
            .replace(/JacS\s+Grosir\s*&\s*Distributor\s+Demo/gi, 'Jacs Enterprise')
            .replace(/JacS\s+[A-Za-z& ]+\s+Demo/gi, 'Jacs Enterprise');
          localStorage.setItem(k, updated);
        }
        const sVal = sessionStorage.getItem(k);
        if (sVal && /grosir\s*&\s*distributor\s*demo|jacs\s+[a-z& ]+\s+demo/i.test(sVal)) {
          const updated = sVal
            .replace(/JacS\s+Grosir\s*&\s*Distributor\s+Demo/gi, 'Jacs Enterprise')
            .replace(/JacS\s+[A-Za-z& ]+\s+Demo/gi, 'Jacs Enterprise');
          sessionStorage.setItem(k, updated);
        }
      });
    } catch {}
  }, []);

  const rawCompanyName = (() => {
    const name = (
      (businessProfile as any)?.companyName ||
      (businessProfile as any)?.storeName ||
      (businessProfile as any)?.businessName ||
      (businessProfile as any)?.name ||
      'Jacs Enterprise'
    )
      .toString()
      .trim();
    if (name.toLowerCase().includes('grosir & distributor demo') || name.toLowerCase().includes('demo')) {
      return 'Jacs Enterprise';
    }
    return name;
  })();

  const getDivisionDetails = (modId: string, inputUsername: string): User => {
    const roleMap: Record<string, User['role']> = {
      executive: 'EXECUTIVE',
      finance: 'FINANCE_MANAGER',
      purchasing: 'PURCHASING_OFFICER',
      pos: 'Kasir',
      warehouse: 'WAREHOUSE_HEAD',
      hr: 'HR_MANAGER',
      pure_distribution: 'EXECUTIVE',
    };

    if (modId === 'pos') {
      return {
        id: 'kasir-01',
        user_id: 'USR-003',
        name: 'Kasir Utama',
        role: 'Kasir',
        division: 'POS',
        assignedTerminalId: 'POS-01',
        email: 'kasir1@jacs.retailos.id',
        status: 'Active',
        pin: '',
      };
    }

    return {
      id: modId,
      user_id: `USR-${modId.toUpperCase()}`,
      name: inputUsername || 'Staff',
      role: roleMap[modId] || 'Manager',
      division: modId === 'pure_distribution' ? 'PURE_DISTRIBUTION' : modId.toUpperCase(),
      email: `${modId}@jacs.retailos.id`,
      status: 'Active',
      pin: '',
    };
  };

  const executeOpenModeLogin = async (modId: string) => {
    const targetModule = selectedBusinessUnit === 'pure_distribution' || modId === 'pure_distribution' ? 'pure_distribution' : modId;
    const userObj = getDivisionDetails(targetModule, 'OpenMode User');
    const signedToken = await signSessionPayload(userObj);

    setTimeout(() => {
      setCurrentUser(userObj);
      setActiveUser(userObj);
      setActiveNav(targetModule);

      try {
        const authStore = isDemoSandbox ? sessionStorage : localStorage;
        const userKey = isDemoSandbox ? DEMO_SANDBOX_ACTIVE_USER_KEY : 'jacs_active_user';
        const sigKey = isDemoSandbox ? DEMO_SANDBOX_SESSION_SIG_KEY : 'jacs_session_sig';
        authStore.setItem(userKey, signedToken);
        const parsed = JSON.parse(atob(signedToken));
        if (parsed?.sig) {
          authStore.setItem(sigKey, parsed.sig);
        }
      } catch {}

      addAuditLog(
        'GATEWAY_OPEN_MODE_LOGIN',
        `Open Mode login (PIN Protection OFF) ke modul ${targetModule.toUpperCase()} oleh ${userObj.name}.`,
        'INFO'
      );
      showToast(`Berhasil masuk sebagai ${userObj.name} (${userObj.division}) [Open Mode]`, 'success');
      onLoginSuccess(userObj);
    }, 200);
  };

  const handleB2bDivisionClick = (divId: string, tabKey: string) => {
    if (divId === 'pos') {
      showToast('POS Hard-Locked (enablePOS: false): Modul POS dinonaktifkan pada mode Pure B2B Distribution.', 'warning');
      return;
    }
    try {
      localStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
      sessionStorage.setItem('jacs_selected_business_unit', 'pure_distribution');
      localStorage.setItem('jacs_b2b_initial_tab', tabKey);
      sessionStorage.setItem('jacs_b2b_initial_tab', tabKey);
      window.dispatchEvent(new Event('jacs_business_unit_changed'));
    } catch {}
    executeOpenModeLogin('pure_distribution');
  };

  const handleCardClick = (mod: ModuleCardConfig) => {
    setSelectedModuleId(mod.id);
    if (!isPinProtectionEnabled) {
      executeOpenModeLogin(mod.id);
    }
  };

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden text-slate-900 dark:text-white transition-colors duration-300 flex flex-col justify-between font-sans select-none ${
        theme === 'light'
          ? 'bg-gradient-to-br from-[#F8FBFF] via-[#EDF6FF] to-[#F0FDFA]'
          : 'bg-slate-100 dark:bg-[#070d1e]'
      }`}
    >
      {/* TOP BUSINESS NAVBAR (2 TIERS) */}
      <header className="relative z-20 shrink-0 flex flex-col border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/95 backdrop-blur-xl shadow-sm">
        {/* Tier 1: Header Atas */}
        <div className="h-14 px-6 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/60">
          <div className="flex items-center gap-3 select-none">
            <img
              src="/logo-jacs-enterprise.png"
              alt="JacS Enterprise Logo"
              className="h-8 w-8 object-contain shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = 'none';
              }}
            />
            <div>
              <span className="font-['Plus_Jakarta_Sans'] font-bold text-sm tracking-wide block leading-tight">
                JacS RetailOS ERP
              </span>
              <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono font-semibold">
                {rawCompanyName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {selectedBusinessUnit !== null && (
              <button
                onClick={() => setSelectedBusinessUnit(null)}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer hover:bg-amber-500/25"
                title="Kembali ke pemilihan Unit Bisnis"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ganti Unit Bisnis</span>
              </button>
            )}

            <button
              onClick={() => setIsPinProtectionEnabled(!isPinProtectionEnabled)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                isPinProtectionEnabled
                  ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                  : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
              }`}
              title="Klik untuk beralih mode PIN"
            >
              {isPinProtectionEnabled ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>PIN: {isPinProtectionEnabled ? 'ON (Secure)' : 'OFF (Open Mode)'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
            </button>
          </div>
        </div>

        {/* Tier 2: Sub-Navbar Unit Bisnis Lengkap (Flex-wrap terpusat, ukuran seragam) */}
        <div className="py-2.5 px-6 flex flex-wrap items-center justify-center gap-2 bg-slate-50/80 dark:bg-slate-950/50">
          {BUSINESS_UNITS.map((bu) => {
            const isSelected = selectedBusinessUnit === bu.id;
            const isLocked = selectedBusinessUnit !== null;

            return (
              <button
                key={bu.id}
                disabled={isLocked && !isSelected}
                onClick={() => setSelectedBusinessUnit(bu.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-cyan-500 text-slate-950 shadow-md font-bold'
                    : isLocked
                    ? 'opacity-40 cursor-not-allowed bg-slate-200 dark:bg-slate-800'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-cyan-400'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{bu.name}</span>
                {isSelected && isLocked && <Lock className="w-3 h-3 ml-1 text-slate-950" />}
              </button>
            );
          })}
        </div>
      </header>

      {/* CENTER CANVAS OR 6 DIVISIONS PORTAL */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-6 overflow-y-auto">
        {selectedBusinessUnit === null ? (
          /* CENTER DYNAMIC BRAND CANVAS (Zero-scroll, logo, JacS RetailOS ERP, and developer name) */
          <div className="flex flex-col items-center text-center space-y-6 max-w-2xl mx-auto animate-fadeIn">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-cyan-500/20 blur-3xl animate-pulse" />
              <img
                src="/logo-jacs-enterprise.png"
                alt="Brand Logo"
                className="relative w-40 h-40 object-contain rounded-3xl shadow-2xl mx-auto transition-transform hover:scale-105 duration-300 bg-white/10 dark:bg-slate-900/40 backdrop-blur-md p-3 border border-cyan-500/30"
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
              />
            </div>

            <div className="space-y-3">
              <h1 className="font-['Plus_Jakarta_Sans'] font-extrabold text-5xl md:text-6xl tracking-tight uppercase bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent drop-shadow-md">
                JacS RetailOS ERP
              </h1>
              <p className="text-xl font-medium text-cyan-600 dark:text-cyan-400 font-['Plus_Jakarta_Sans'] tracking-wide">
                {rawCompanyName}
              </p>
            </div>
          </div>
        ) : (
          /* 6 STANDARD DIVISIONS PORTAL (3x2 Grid) */
          <div className="w-full max-w-5xl mx-auto flex flex-col justify-center gap-6 animate-fadeIn">
            <div className="text-center">
              <h2 className="text-slate-900 dark:text-white font-['Plus_Jakarta_Sans'] font-bold uppercase tracking-wide text-2xl">
                Portal Operasional Divisi — {BUSINESS_UNITS.find(b => b.id === selectedBusinessUnit)?.name}
              </h2>
              <p className="text-slate-600 dark:text-slate-400 text-xs mt-1">
                {isPinProtectionEnabled ? 'Mode Secure (Memerlukan PIN Divisi)' : 'Mode Terbuka (Open Mode - Klik langsung masuk)'}
              </p>
            </div>

            {/* Grid 6 Divisi Baku atau Pure B2B Distribution */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 w-full">
              {selectedBusinessUnit === 'pure_distribution' ? (
                PURE_DISTRIBUTION_DIVISIONS.map((mod) => {
                  const Icon = mod.icon;
                  const isHovered = hoveredModuleId === mod.id;
                  const isLocked = mod.isLocked;

                  return (
                    <div
                      key={mod.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => !isLocked && handleB2bDivisionClick(mod.id, mod.tabKey || 'command')}
                      onMouseEnter={() => setHoveredModuleId(mod.id)}
                      onMouseLeave={() => setHoveredModuleId((prev) => (prev === mod.id ? null : prev))}
                      className={`group relative p-6 rounded-2xl text-left transition-all duration-300 overflow-hidden flex items-center justify-between min-h-[110px] border-2 backdrop-blur-md ${
                        isLocked
                          ? 'opacity-60 cursor-not-allowed bg-slate-200/50 dark:bg-slate-900/40 border-rose-500/30'
                          : 'cursor-pointer bg-white/90 dark:bg-slate-900/80 hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.99] shadow-lg'
                      }`}
                      style={{
                        borderColor: isLocked ? '#F43F5E45' : isHovered ? mod.colorHex : `${mod.colorHex}65`,
                        boxShadow: isLocked ? 'none' : isHovered ? `0 12px 28px -6px ${mod.colorHex}66` : `0 4px 12px -4px rgba(0,0,0,0.2)`,
                      }}
                      title={isLocked ? 'POS Hard-Locked (enablePOS: false): Kasir POS dinonaktifkan pada mode B2B Distribution' : ''}
                    >
                      <div
                        className="absolute top-0 left-0 right-0 h-1"
                        style={{ backgroundColor: mod.colorHex }}
                      />

                      <div className="relative z-10 flex items-center gap-4 min-w-0">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110"
                          style={{
                            backgroundColor: `${mod.colorHex}18`,
                            border: `1px solid ${mod.colorHex}45`,
                          }}
                        >
                          <Icon className="w-6 h-6 shrink-0" style={{ color: mod.colorHex }} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-['Plus_Jakarta_Sans'] font-bold text-base tracking-tight truncate">
                            {mod.title}
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 text-xs truncate mt-0.5">
                            {mod.subTitle}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-mono px-2 py-1 rounded-full font-bold shrink-0 ml-2 ${
                          isLocked ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40' : 'text-white'
                        }`}
                        style={{ backgroundColor: isLocked ? undefined : mod.colorHex }}
                      >
                        {isLocked ? 'LOCKED' : 'MASUK'}
                      </span>
                    </div>
                  );
                })
              ) : (
                GATEWAY_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  const isHovered = hoveredModuleId === mod.id;

                  return (
                    <div
                      key={mod.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleCardClick(mod)}
                      onMouseEnter={() => setHoveredModuleId(mod.id)}
                      onMouseLeave={() => setHoveredModuleId((prev) => (prev === mod.id ? null : prev))}
                      className="group relative p-6 rounded-2xl text-left transition-all duration-300 cursor-pointer overflow-hidden flex items-center justify-between min-h-[110px] border-2 backdrop-blur-md bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.99] shadow-lg"
                      style={{
                        borderColor: isHovered ? mod.colorHex : `${mod.colorHex}65`,
                        boxShadow: isHovered ? `0 12px 28px -6px ${mod.colorHex}66` : `0 4px 12px -4px rgba(0,0,0,0.2)`,
                      }}
                    >
                      <div
                        className="absolute top-0 left-0 right-0 h-1"
                        style={{ backgroundColor: mod.colorHex }}
                      />

                      <div className="relative z-10 flex items-center gap-4 min-w-0">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110"
                          style={{
                            backgroundColor: `${mod.colorHex}18`,
                            border: `1px solid ${mod.colorHex}45`,
                          }}
                        >
                          <Icon className="w-6 h-6 shrink-0" style={{ color: mod.colorHex }} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-['Plus_Jakarta_Sans'] font-bold text-base tracking-tight truncate">
                            {mod.title}
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 text-xs truncate mt-0.5">
                            {mod.subTitle}
                          </p>
                        </div>
                      </div>

                      <span
                        className="text-[10px] font-mono px-2 py-1 rounded-full text-white font-bold shrink-0 ml-2"
                        style={{ backgroundColor: mod.colorHex }}
                      >
                        MASUK
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};