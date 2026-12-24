import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { Sun, Moon, ShieldCheck, Lock, AlertTriangle, X } from 'lucide-react';
import {
  RbacRole,
  loadActiveRoleOverride,
  saveActiveRoleOverride,
} from '../../utils/rbacPermissions';
import { SuperAdminModule } from '../admin/SuperAdminModule';
import { SuperAdminPinGateModal } from './SuperAdminPinGateModal';

interface PublicGatewayProps {
  onLoginSuccess: (user: any) => void;
}

export const PublicGateway: React.FC<PublicGatewayProps> = ({ onLoginSuccess }) => {
  const {
    theme,
    toggleTheme,
    isSuperAdminAuthenticated,
    setIsSuperAdminAuthenticated,
    superAdminTab,
    setSuperAdminTab,
    exitSuperAdminSession,
    enterActiveBusinessWorkspace,
    entryRoute,
  } = useApp();

  const isLight = theme === 'light';
  const [isSuperAdminOpen, setIsSuperAdminOpen] = useState<boolean>(false);
  const [isPinGateOpen, setIsPinGateOpen] = useState<boolean>(false);
  const [exitBlockState, setExitBlockState] = useState<{
    reason: string;
    failedChecks: Array<{ key: string; detail: string }>;
  } | null>(null);
  // Ephemeral in-memory session only (cleared on lock, expiry, refresh, or tab close)
  const [superAdminSession, setSuperAdminSession] = useState<{
    token: string;
    expiresAt: number;
  } | null>(null);
  const previousRoleOverrideRef = useRef<RbacRole | null>(null);
  const didExitToWorkspaceRef = useRef<boolean>(false);
  const activeTokenRef = useRef<string | null>(null);
  activeTokenRef.current = superAdminSession?.token ?? null;

  // Scrub legacy dummy entity strings from browser storage on mount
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
        [localStorage, sessionStorage].forEach((store) => {
          const val = store.getItem(k);
          if (
            val &&
            /grosir\s*&\s*distributor\s*demo|jacs\s+[a-z& ]+\s+demo|indonesia\s+midi|mitra\s+niaga\s+utama|mitraniaga/i.test(
              val
            )
          ) {
            store.setItem(
              k,
              val
                .replace(/PT\s+Mitra\s+Niaga\s+Utama/gi, '')
                .replace(/INDONESIA\s+MIDI/gi, '')
                .replace(/JacS\s+Grosir\s*&\s*Distributor\s+Demo/gi, '')
                .replace(/JacS\s+[A-Za-z& ]+\s+Demo/gi, '')
                .replace(/finance@mitraniaga\.co\.id/gi, '')
            );
          }
        });
      });
    } catch {}
  }, []);

  // Ensure RBAC override is restored and ephemeral token revoked cleanly if component unmounts
  useEffect(() => {
    return () => {
      if (isSuperAdminOpen && !didExitToWorkspaceRef.current) {
        saveActiveRoleOverride(previousRoleOverrideRef.current);
      }
      if (activeTokenRef.current) {
        void fetch('/api/superadmin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeTokenRef.current}` },
        }).catch(() => {});
      }
    };
  }, [isSuperAdminOpen]);

  // Automatically lock console when the ephemeral session expires
  useEffect(() => {
    if (!isSuperAdminOpen || !superAdminSession) return;
    const remainingMs = superAdminSession.expiresAt - Date.now();
    if (remainingMs <= 0) {
      setIsSuperAdminOpen(false);
      setSuperAdminSession(null);
      setIsSuperAdminAuthenticated(false);
      saveActiveRoleOverride(previousRoleOverrideRef.current);
      setIsPinGateOpen(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setIsSuperAdminOpen(false);
      setSuperAdminSession(null);
      setIsSuperAdminAuthenticated(false);
      saveActiveRoleOverride(previousRoleOverrideRef.current);
      setIsPinGateOpen(true);
    }, remainingMs);
    return () => window.clearTimeout(timer);
  }, [isSuperAdminOpen, superAdminSession, setIsSuperAdminAuthenticated]);

  const enterVerifiedSuperAdmin = (session: { token: string; expiresAt: number }) => {
    previousRoleOverrideRef.current = loadActiveRoleOverride();
    saveActiveRoleOverride('OWNER');
    if (!superAdminTab || superAdminTab === 'overview') {
      setSuperAdminTab('system');
    }
    setSuperAdminSession(session);
    setIsSuperAdminAuthenticated(true);
    setIsPinGateOpen(false);
    setIsSuperAdminOpen(true);
  };

  const handleOpenSuperAdmin = async () => {
    if (superAdminSession && Date.now() < superAdminSession.expiresAt) {
      try {
        const res = await fetch('/api/superadmin/session', {
          headers: { Authorization: `Bearer ${superAdminSession.token}` },
        });
        if (res.ok) {
          previousRoleOverrideRef.current = loadActiveRoleOverride();
          saveActiveRoleOverride('OWNER');
          if (!superAdminTab || superAdminTab === 'overview') {
            setSuperAdminTab('system');
          }
          setIsSuperAdminAuthenticated(true);
          setIsSuperAdminOpen(true);
          return;
        }
      } catch {
        // Fall through to PIN verification gate
      }
      setSuperAdminSession(null);
      setIsSuperAdminAuthenticated(false);
    }
    setIsPinGateOpen(true);
  };

  const handleLockAndExitSuperAdmin = () => {
    const exitResult = exitSuperAdminSession();
    if (!exitResult.allowed || !exitResult.targetRoute) {
      setExitBlockState({
        reason:
          exitResult.reason ||
          'Keluar SUPERADMIN ditahan karena preflight berstatus FAIL.',
        failedChecks: exitResult.failedChecks || [],
      });
      return;
    }

    didExitToWorkspaceRef.current = true;
    setExitBlockState(null);
    const tokenToRevoke = superAdminSession?.token;
    setIsSuperAdminOpen(false);
    setIsPinGateOpen(false);
    setSuperAdminSession(null);
    if (tokenToRevoke) {
      void fetch('/api/superadmin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      }).catch(() => {});
    }
    try {
      if (window.location.pathname !== exitResult.targetRoute) {
        window.history.replaceState(null, '', exitResult.targetRoute);
      }
    } catch {}
    onLoginSuccess({
      targetRoute: exitResult.targetRoute,
      presetId: exitResult.presetId,
      openWorkspaceHub: exitResult.openWorkspaceHub !== false,
    });
  };

  const handleDirectWorkspaceEntry = useCallback(() => {
    if (isSuperAdminOpen || isPinGateOpen) return;
    const directResult = enterActiveBusinessWorkspace();
    onLoginSuccess({
      targetRoute: directResult.targetRoute,
      presetId: directResult.presetId,
      openWorkspaceHub: directResult.openWorkspaceHub !== false,
    });
  }, [enterActiveBusinessWorkspace, isPinGateOpen, isSuperAdminOpen, onLoginSuccess]);

  useEffect(() => {
    if (isSuperAdminOpen || isPinGateOpen) return;
    const handleWindowEnter = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.closest('button, a, input, select, textarea, [data-stop-direct-entry="true"]')
      ) {
        return;
      }
      e.preventDefault();
      handleDirectWorkspaceEntry();
    };
    window.addEventListener('keydown', handleWindowEnter);
    return () => window.removeEventListener('keydown', handleWindowEnter);
  }, [handleDirectWorkspaceEntry, isPinGateOpen, isSuperAdminOpen]);

  return (
    <div
      id="public-gateway-root"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || isSuperAdminOpen || isPinGateOpen) return;
        const target = e.target as HTMLElement | null;
        if (
          target &&
          target.closest('button, a, input, select, textarea, [data-stop-direct-entry="true"]')
        ) {
          return;
        }
        e.preventDefault();
        handleDirectWorkspaceEntry();
      }}
      className={`relative h-screen w-full overflow-hidden flex flex-col justify-between font-sans transition-colors duration-200 outline-none ${
        isLight
          ? 'bg-[linear-gradient(155deg,#F7FAFE_0%,#ECF2F9_48%,#F0F7F7_100%)] text-slate-900'
          : 'bg-[#070d1e] text-slate-100'
      }`}
    >
      {/* Subtle Ambient Radial Light Accent */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 transition-opacity duration-300 ${
          isLight
            ? 'bg-[radial-gradient(ellipse_62%_50%_at_50%_46%,rgba(255,255,255,0.92)_0%,rgba(224,242,254,0.34)_48%,transparent_78%)] opacity-100'
            : 'bg-[radial-gradient(ellipse_55%_45%_at_50%_45%,rgba(14,165,233,0.10)_0%,rgba(15,23,42,0.0)_75%)] opacity-100'
        }`}
      />

      {/* CLEAN TOP NAVBAR — Developer Brand & Theme Toggle */}
      <header
        className={`relative z-20 shrink-0 h-14 px-6 border-b flex items-center justify-between gap-3 backdrop-blur-md transition-colors duration-200 ${
          isLight
            ? 'bg-white/70 border-slate-900/[0.07] shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
            : 'bg-slate-900/80 border-slate-800/80'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <img
            src="/logo-jacs-enterprise.png"
            alt="Jacs Enterprise"
            className="h-7 w-7 object-contain shrink-0 drop-shadow-[0_2px_6px_rgba(15,23,42,0.10)]"
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
          <span
            className={`font-['Plus_Jakarta_Sans'] font-bold text-sm tracking-[-0.01em] whitespace-nowrap ${
              isLight ? 'text-slate-900' : 'text-slate-100'
            }`}
          >
            Jacs Enterprise
          </span>
        </div>

        <button
          type="button"
          data-stop-direct-entry="true"
          onClick={(e) => {
            e.stopPropagation();
            toggleTheme();
          }}
          className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 ${
            isLight
              ? 'bg-white/85 border-slate-900/[0.08] text-slate-600 shadow-[0_1px_3px_rgba(15,23,42,0.05)] hover:bg-white hover:text-slate-900 hover:shadow-[0_4px_12px_rgba(15,23,42,0.08)]'
              : 'bg-slate-800/90 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
          title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
          aria-label={theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700" />
          )}
        </button>
      </header>

      {/* CLEAN CENTER HERO — Ambient Bento Float */}
      <main
        id="public-gateway-direct-entry-surface"
        role="button"
        aria-label="Klik area utama atau tekan Enter untuk masuk langsung ke dashboard unit bisnis aktif"
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (
            target &&
            target.closest('button, a, input, select, textarea, [data-stop-direct-entry="true"]')
          ) {
            return;
          }
          handleDirectWorkspaceEntry();
        }}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-6 py-8 flex flex-col items-center justify-center cursor-pointer"
      >
        <div className="flex flex-col items-center text-center max-w-xl mx-auto w-full">
          {/* Ambient Bento Float Card with 3D Neon Bevel & Floating Motion */}
          <div
            className={`relative w-full rounded-3xl p-8 sm:p-10 flex flex-col items-center text-center transition-all duration-300 group ${
              isLight
                ? 'bg-white/90 border-2 border-sky-400/50 shadow-[0_16px_40px_rgba(14,165,233,0.18),0_0_0_1px_rgba(56,189,248,0.25),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-3px_0_rgba(2,132,199,0.22)]'
                : 'bg-slate-900/85 border-2 border-cyan-400/60 shadow-[0_20px_50px_rgba(6,182,212,0.25),0_0_0_1px_rgba(34,211,238,0.3),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(15,23,42,0.6)]'
            } animate-[jacsFloat_7s_ease-in-out_infinite] motion-reduce:animate-none`}
          >
            {/* Ambient Radial Spotlight */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-10 rounded-full blur-3xl transition-opacity duration-300 ${
                isLight
                  ? 'bg-[radial-gradient(circle,rgba(56,189,248,0.22)_0%,rgba(59,130,246,0.12)_45%,transparent_75%)]'
                  : 'bg-[radial-gradient(circle,rgba(6,182,212,0.28)_0%,rgba(37,99,235,0.15)_45%,transparent_75%)]'
              }`}
            />

            {/* Frameless Logo with Hover Scale */}
            <div className="relative flex items-center justify-center mb-5 sm:mb-6">
              <img
                src="/logo-jacs-enterprise.png"
                alt="Jacs Enterprise Logo"
                className={`relative w-28 h-28 sm:w-32 sm:h-32 object-contain select-none transition-transform duration-300 ease-out group-hover:scale-105 ${
                  isLight
                    ? 'drop-shadow-[0_12px_28px_rgba(15,23,42,0.12)]'
                    : 'drop-shadow-[0_14px_32px_rgba(0,0,0,0.5)]'
                }`}
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
              />
            </div>

            <p
              className={`text-[11px] font-mono uppercase tracking-[0.28em] font-bold mb-2.5 ${
                isLight ? 'text-sky-700' : 'text-cyan-300'
              }`}
            >
              Jacs Enterprise
            </p>

            <h1
              className={`font-['Plus_Jakarta_Sans'] font-black text-3xl sm:text-4xl md:text-[2.8rem] tracking-[-0.03em] leading-[1.1] text-balance ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              Selamat Datang
            </h1>

            <p
              className={`font-['Plus_Jakarta_Sans'] font-bold text-base sm:text-lg tracking-[-0.01em] mt-2 ${
                isLight ? 'text-sky-700' : 'text-cyan-400'
              }`}
            >
              RetailOS ERP
            </p>

            <p
              className={`text-[13px] sm:text-[14px] leading-[1.65] max-w-md mx-auto mt-3 text-balance font-medium ${
                isLight ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              Menyatukan transaksi kasir, stok multi-unit, rantai pasok, dan rekonsiliasi keuangan real-time dalam satu sistem terpusat.
            </p>

            <div
              className={`mt-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-mono font-bold tracking-wide ${
                isLight
                  ? 'bg-sky-50 border-sky-300 text-sky-800 shadow-sm'
                  : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
              }`}
            >
              <span>Tekan Enter / Spasi atau Klik untuk Masuk</span>
            </div>
          </div>
        </div>
      </main>

      {/* BOTTOM BAR — Powered by Jacs Enterprise (left) + Modern Capsule SUPERADMIN trigger (center) */}
      <footer
        className={`relative z-20 shrink-0 px-6 py-3 border-t grid grid-cols-3 items-center gap-4 backdrop-blur-md transition-colors duration-200 ${
          isLight
            ? 'bg-white/70 border-slate-900/[0.07] text-slate-600 shadow-[0_-1px_2px_rgba(15,23,42,0.02)]'
            : 'bg-slate-950/85 border-slate-800/80 text-slate-400'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 justify-self-start">
          <img
            src="/logo-jacs-enterprise.png"
            alt="Jacs Enterprise"
            className="w-4 h-4 object-contain shrink-0"
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
          <span className="text-[11px] font-mono truncate">
            Powered by{' '}
            <strong className={isLight ? 'text-slate-800 font-semibold' : 'text-slate-200 font-semibold'}>
              Jacs Enterprise
            </strong>
          </span>
        </div>

        <button
          type="button"
          id="btn-public-gateway-superadmin"
          data-stop-direct-entry="true"
          onClick={(e) => {
            e.stopPropagation();
            void handleOpenSuperAdmin();
          }}
          className={`justify-self-center px-5 py-2 rounded-full border text-[11px] font-mono font-semibold uppercase tracking-[0.14em] flex items-center gap-2 transition-all duration-200 ease-out cursor-pointer whitespace-nowrap shrink-0 hover:-translate-y-px active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 ${
            isLight
              ? 'bg-slate-900/[0.92] border-slate-900/[0.08] text-white shadow-[0_1px_2px_rgba(15,23,42,0.10),0_8px_18px_rgba(15,23,42,0.10)] hover:bg-slate-800 hover:shadow-[0_2px_4px_rgba(15,23,42,0.12),0_12px_24px_rgba(15,23,42,0.14)]'
              : 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200 shadow-[0_4px_16px_rgba(6,182,212,0.12)] hover:bg-cyan-500/25 hover:border-cyan-400/55 hover:shadow-[0_6px_20px_rgba(6,182,212,0.20)]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>SUPERADMIN</span>
        </button>

        <div aria-hidden="true" />
      </footer>

      {/* SUPERADMIN PIN VERIFICATION GATE */}
      <SuperAdminPinGateModal
        isOpen={isPinGateOpen}
        isLight={isLight}
        onClose={() => setIsPinGateOpen(false)}
        onVerified={enterVerifiedSuperAdmin}
      />

      {/* FULL ORIGINAL SUPERADMIN CONSOLE OVERLAY (All 11 Tabs & Capabilities) */}
      {isSuperAdminOpen && isSuperAdminAuthenticated && superAdminSession && (
        <div
          className={`fixed inset-0 z-50 flex flex-col overflow-hidden ${
            isLight
              ? 'bg-[linear-gradient(160deg,#F5F8FC_0%,#EEF3F8_100%)] text-slate-900'
              : 'bg-[#0b1120] text-slate-100'
          }`}
        >
          {/* Slim Developer Console Header */}
          <div
            className={`shrink-0 h-14 px-6 border-b flex items-center justify-between gap-3 backdrop-blur-md ${
              isLight
                ? 'bg-white/85 border-slate-900/[0.07] shadow-[0_1px_3px_rgba(15,23,42,0.03)]'
                : 'bg-slate-900/95 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/logo-jacs-enterprise.png"
                alt="Jacs Enterprise"
                className="h-7 w-7 object-contain shrink-0"
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
              />
              <span className="font-['Plus_Jakarta_Sans'] font-bold text-sm tracking-tight whitespace-nowrap">
                Jacs Enterprise
              </span>
              <span className={isLight ? 'text-slate-300' : 'text-slate-700'}>|</span>
              <span className={`text-xs font-mono font-semibold uppercase tracking-wider truncate ${isLight ? 'text-sky-700' : 'text-cyan-400'}`}>
                SUPERADMIN
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 ${
                  isLight
                    ? 'bg-white/90 border-slate-900/[0.08] text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-white hover:text-slate-900'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                }`}
                title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
                aria-label={theme === 'dark' ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" />
                )}
              </button>

              <span
                className={`hidden sm:inline-flex font-mono text-[10px] px-2 py-0.5 rounded border ${
                  isLight
                    ? 'bg-slate-100 border-slate-300 text-slate-600'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
                title="Target rute aktif saat keluar SUPERADMIN"
              >
                → {entryRoute}
              </span>
              <button
                type="button"
                onClick={handleLockAndExitSuperAdmin}
                className={`px-4 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'bg-rose-50 border-rose-200 text-rose-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-rose-100 hover:border-rose-300 hover:text-rose-800'
                    : 'bg-rose-500/15 border-rose-500/35 text-rose-300 hover:bg-rose-500/25 hover:border-rose-400/55 hover:text-rose-200'
                }`}
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Kunci / Keluar SUPERADMIN</span>
              </button>
            </div>
          </div>

          {exitBlockState && (
            <div
              role="alert"
              className={`shrink-0 px-6 py-3 border-b flex items-start justify-between gap-3 text-xs ${
                isLight
                  ? 'bg-rose-50 border-rose-300 text-rose-900'
                  : 'bg-rose-950/70 border-rose-500/50 text-rose-100'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">
                    Keluar SUPERADMIN Ditahan — Preflight FAIL
                  </div>
                  <p className="text-[11px] opacity-90">{exitBlockState.reason}</p>
                  {exitBlockState.failedChecks.length > 0 && (
                    <ul className="list-disc list-inside font-mono text-[10px] space-y-0.5 opacity-95">
                      {exitBlockState.failedChecks.map((fc, idx) => (
                        <li key={idx}>
                          {fc.key}: {fc.detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExitBlockState(null)}
                className="p-1 rounded hover:bg-rose-500/20 cursor-pointer shrink-0"
                aria-label="Tutup peringatan blokir"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Full SuperAdminModule Content */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6">
            <div className="max-w-[1440px] mx-auto w-full">
              <SuperAdminModule />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};