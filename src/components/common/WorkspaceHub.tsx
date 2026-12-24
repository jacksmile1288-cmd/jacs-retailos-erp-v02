import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  FileSearch,
  Layers,
  Lock,
  Monitor,
  PackageCheck,
  ShoppingBag,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react';
import {
  WorkspaceHubCardDef,
  WorkspaceHubConfig,
} from '../../utils/workspaceHubResolver';
import { useApp } from '../../context/AppContext';
import { getTranslatedText } from '../../utils/translations';

interface WorkspaceHubProps {
  config: WorkspaceHubConfig;
  entityName: string;
  activeRoleLabel: string;
  isLight: boolean;
  onSelectCard: (card: WorkspaceHubCardDef) => void;
  isCardUsingDefaultPin?: (card: WorkspaceHubCardDef) => boolean;
  canAccessPos?: boolean;
}

const HUB_PRIVACY_STORAGE_KEY = 'jacs_hub_privacy_mode_v1';

const NEON_BAR_STYLES: Record<
  WorkspaceHubCardDef['accent'],
  {
    dark: string;
    light: string;
    iconDark: string;
    iconLight: string;
  }
> = {
  indigo: {
    dark: 'border-2 border-indigo-400/80 shadow-[0_8px_24px_rgba(99,102,241,0.28),0_0_0_1px_rgba(129,140,248,0.35),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(15,23,42,0.55)] hover:border-indigo-300 hover:shadow-[0_12px_30px_rgba(99,102,241,0.42),0_0_0_1px_rgba(165,180,252,0.5),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-3px_0_rgba(15,23,42,0.55)]',
    light: 'border-2 border-indigo-500/80 shadow-[0_8px_20px_rgba(99,102,241,0.18),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-3px_0_rgba(79,70,229,0.22)] hover:border-indigo-600 hover:shadow-[0_10px_26px_rgba(99,102,241,0.28),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-3px_0_rgba(79,70,229,0.3)]',
    iconDark: 'bg-indigo-500/20 border-indigo-400/55 text-indigo-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
    iconLight: 'bg-indigo-50 border-indigo-300 text-indigo-700',
  },
  pink: {
    dark: 'border-2 border-pink-400/80 shadow-[0_8px_24px_rgba(236,72,153,0.28),0_0_0_1px_rgba(244,114,182,0.35),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(15,23,42,0.55)] hover:border-pink-300 hover:shadow-[0_12px_30px_rgba(236,72,153,0.42),0_0_0_1px_rgba(249,168,212,0.5),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-3px_0_rgba(15,23,42,0.55)]',
    light: 'border-2 border-pink-500/80 shadow-[0_8px_20px_rgba(236,72,153,0.18),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-3px_0_rgba(219,39,119,0.22)] hover:border-pink-600 hover:shadow-[0_10px_26px_rgba(236,72,153,0.28),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-3px_0_rgba(219,39,119,0.3)]',
    iconDark: 'bg-pink-500/20 border-pink-400/55 text-pink-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
    iconLight: 'bg-pink-50 border-pink-300 text-pink-700',
  },
  cyan: {
    dark: 'border-2 border-cyan-400/85 shadow-[0_8px_24px_rgba(6,182,212,0.28),0_0_0_1px_rgba(34,211,238,0.35),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(15,23,42,0.55)] hover:border-cyan-300 hover:shadow-[0_12px_30px_rgba(6,182,212,0.44),0_0_0_1px_rgba(103,232,249,0.5),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-3px_0_rgba(15,23,42,0.55)]',
    light: 'border-2 border-cyan-500/80 shadow-[0_8px_20px_rgba(6,182,212,0.18),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-3px_0_rgba(8,145,178,0.22)] hover:border-cyan-600 hover:shadow-[0_10px_26px_rgba(6,182,212,0.28),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-3px_0_rgba(8,145,178,0.3)]',
    iconDark: 'bg-cyan-500/20 border-cyan-400/55 text-cyan-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
    iconLight: 'bg-cyan-50 border-cyan-300 text-cyan-700',
  },
  emerald: {
    dark: 'border-2 border-emerald-400/80 shadow-[0_8px_24px_rgba(16,185,129,0.28),0_0_0_1px_rgba(52,211,153,0.35),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(15,23,42,0.55)] hover:border-emerald-300 hover:shadow-[0_12px_30px_rgba(16,185,129,0.42),0_0_0_1px_rgba(110,231,183,0.5),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-3px_0_rgba(15,23,42,0.55)]',
    light: 'border-2 border-emerald-500/80 shadow-[0_8px_20px_rgba(16,185,129,0.18),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-3px_0_rgba(5,150,105,0.22)] hover:border-emerald-600 hover:shadow-[0_10px_26px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-3px_0_rgba(5,150,105,0.3)]',
    iconDark: 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
    iconLight: 'bg-emerald-50 border-emerald-300 text-emerald-700',
  },
  amber: {
    dark: 'border-2 border-amber-400/80 shadow-[0_8px_24px_rgba(245,158,11,0.26),0_0_0_1px_rgba(251,191,36,0.35),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(15,23,42,0.55)] hover:border-amber-300 hover:shadow-[0_12px_30px_rgba(245,158,11,0.40),0_0_0_1px_rgba(252,211,77,0.5),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-3px_0_rgba(15,23,42,0.55)]',
    light: 'border-2 border-amber-500/80 shadow-[0_8px_20px_rgba(245,158,11,0.18),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-3px_0_rgba(217,119,6,0.22)] hover:border-amber-600 hover:shadow-[0_10px_26px_rgba(245,158,11,0.28),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-3px_0_rgba(217,119,6,0.3)]',
    iconDark: 'bg-amber-500/20 border-amber-400/55 text-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
    iconLight: 'bg-amber-50 border-amber-300 text-amber-700',
  },
  sky: {
    dark: 'border-2 border-sky-400/80 shadow-[0_8px_24px_rgba(14,165,233,0.28),0_0_0_1px_rgba(56,189,248,0.35),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-3px_0_rgba(15,23,42,0.55)] hover:border-sky-300 hover:shadow-[0_12px_30px_rgba(14,165,233,0.42),0_0_0_1px_rgba(125,211,252,0.5),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-3px_0_rgba(15,23,42,0.55)]',
    light: 'border-2 border-sky-500/80 shadow-[0_8px_20px_rgba(14,165,233,0.18),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-3px_0_rgba(2,132,199,0.22)] hover:border-sky-600 hover:shadow-[0_10px_26px_rgba(14,165,233,0.28),inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-3px_0_rgba(2,132,199,0.3)]',
    iconDark: 'bg-sky-500/20 border-sky-400/55 text-sky-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
    iconLight: 'bg-sky-50 border-sky-300 text-sky-700',
  },
  rose: {
    dark: 'border-2 border-rose-500/60 bg-rose-950/20 shadow-[0_6px_18px_rgba(244,63,94,0.18),inset_0_1px_0_rgba(255,255,255,0.08),inset_0_-3px_0_rgba(15,23,42,0.55)]',
    light: 'border-2 border-rose-400/85 bg-rose-50/70 shadow-[0_6px_14px_rgba(244,63,94,0.12),inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-3px_0_rgba(225,29,72,0.16)]',
    iconDark: 'bg-rose-500/15 border-rose-400/45 text-rose-300',
    iconLight: 'bg-rose-100 border-rose-300 text-rose-600',
  },
  slate: {
    dark: 'border-2 border-slate-500/75 shadow-[0_8px_20px_rgba(148,163,184,0.16),inset_0_1px_0_rgba(255,255,255,0.16),inset_0_-3px_0_rgba(15,23,42,0.55)] hover:border-slate-300',
    light: 'border-2 border-slate-400 shadow-[0_8px_18px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-3px_0_rgba(71,85,105,0.18)] hover:border-slate-500',
    iconDark: 'bg-slate-700/50 border-slate-500/60 text-slate-200',
    iconLight: 'bg-slate-100 border-slate-300 text-slate-700',
  },
};

function renderDivisionIcon(id: WorkspaceHubCardDef['id']) {
  switch (id) {
    case 'manager':
      return <Briefcase className="w-4 h-4" />;
    case 'hr':
      return <Users className="w-4 h-4" />;
    case 'warehouse':
      return <Warehouse className="w-4 h-4" />;
    case 'finance':
      return <CreditCard className="w-4 h-4" />;
    case 'pos_locked':
    case 'pos_workspace':
    case 'pos_lane':
      return <Monitor className="w-4 h-4" />;
    case 'purchasing':
      return <ShoppingBag className="w-4 h-4" />;
    case 'b2b_distribution':
      return <Truck className="w-4 h-4" />;
    case 'stock_cashier':
      return <PackageCheck className="w-4 h-4" />;
    case 'workspace_switcher':
      return <Layers className="w-4 h-4" />;
    case 'audit_log':
      return <FileSearch className="w-4 h-4" />;
  }
}

export const WorkspaceHub: React.FC<WorkspaceHubProps> = ({
  config,
  entityName,
  isLight,
  onSelectCard,
  canAccessPos = true,
}) => {
  const { language } = useApp();
  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(HUB_PRIVACY_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const togglePrivacyMode = () => {
    setIsPrivacyMode((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(HUB_PRIVACY_STORAGE_KEY, next ? 'true' : 'false');
        window.dispatchEvent(new Event('jacs_hub_privacy_mode_changed'));
      } catch {}
      return next;
    });
  };

  if (config.layout === 'six_division_bars') {
    return (
      <section
        id="workspace-hub-view"
        data-preset={config.presetId}
        data-entry-route={config.entryRoute}
        data-layout="six_division_grid_3x2"
        data-pos-enabled={String(config.hasPos && !config.posLocked)}
        data-privacy-mode={String(isPrivacyMode)}
        data-language={language || 'id'}
        className="max-w-6xl mx-auto w-full min-h-[calc(100vh-140px)] flex flex-col justify-center py-6 sm:py-10 px-2 sm:px-4 space-y-4"
      >
        {/* Minimal utility row: no Portal 6 Divisi heading, Privacy Mode control only */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            id="btn-hub-privacy-mode-toggle"
            onClick={togglePrivacyMode}
            className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isPrivacyMode
                ? isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                : isLight
                ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
          >
            {isPrivacyMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>
              {isPrivacyMode
                ? `${getTranslatedText(language, 'action.privacyMode', undefined, 'Privacy Mode')} • ON`
                : getTranslatedText(language, 'action.privacyMode', undefined, 'Privacy Mode')}
            </span>
          </button>
        </div>

        {/* 6-Division Precision Compact 3 x 2 Grid with 3D Neon Bevel Borders */}
        <div className="grid grid-cols-1 md:grid-cols-3 auto-rows-fr gap-3.5 items-stretch">
          {config.cards.map((bar) => {
            const neon = NEON_BAR_STYLES[bar.accent];
            const isLocked =
              Boolean(bar.locked) ||
              (bar.targetNav === 'pos' && (config.posLocked || !config.hasPos));
            const isActivePosCard = !isLocked && bar.targetNav === 'pos';
            const isRbacRestrictedPos = isActivePosCard && !canAccessPos;
            const i18nDivKey = bar.id === 'pos_locked' ? 'pos' : bar.id;
            const descKey =
              config.presetId === 'B2B_NO_POS' ||
              bar.id === 'pos_locked' ||
              bar.id === 'pos_workspace' ||
              bar.id === 'pos_lane'
                ? `div.${i18nDivKey}.desc`
                : `div.${config.presetId === 'RETAIL_POS' ? 'retail' : 'hybrid'}_${bar.id}.desc`;
            const cardTitle = getTranslatedText(language, `div.${i18nDivKey}.title`, undefined, bar.title);
            const cardSub = getTranslatedText(language, descKey, undefined, bar.subtitle);
            const lockedBadgeText = getTranslatedText(
              language,
              'div.pos.badge',
              undefined,
              bar.lockedLabel || 'Terkunci / Nonaktif'
            );
            const activeOnBadgeText = getTranslatedText(
              language,
              'div.pos.on',
              undefined,
              bar.activeBadge || 'ON'
            );
            const rbacLockedText = getTranslatedText(
              language,
              'div.pos.rbacLocked',
              undefined,
              'Akses Terbatas'
            );
            return (
              <button
                key={bar.id}
                type="button"
                id={`hub-card-${bar.id}`}
                data-pos-state={bar.targetNav === 'pos' ? (isLocked ? 'locked' : 'active') : undefined}
                data-rbac-allowed={bar.targetNav === 'pos' ? String(canAccessPos) : undefined}
                disabled={isLocked}
                aria-disabled={isLocked || isRbacRestrictedPos}
                onClick={() => {
                  if (!isLocked) onSelectCard(bar);
                }}
                className={`group h-full w-full text-left rounded-2xl px-4 py-3.5 flex flex-col justify-between gap-2.5 transition-all duration-200 ${
                  isLocked
                    ? `cursor-not-allowed opacity-80 ${isLight ? neon.light : neon.dark}`
                    : `cursor-pointer hover:-translate-y-0.5 active:translate-y-0 ${
                        isLight
                          ? `bg-white text-slate-900 ${neon.light}`
                          : `bg-slate-900/90 text-slate-100 ${neon.dark}`
                      } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60`
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                        isLight ? neon.iconLight : neon.iconDark
                      }`}
                    >
                      {renderDivisionIcon(bar.id)}
                    </div>
                    <div
                      className={`font-['Plus_Jakarta_Sans'] text-[15px] font-extrabold tracking-tight truncate ${
                        isLight ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {cardTitle}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isLocked ? (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                          isLight
                            ? 'bg-rose-100 border-rose-300 text-rose-700'
                            : 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        {lockedBadgeText}
                      </span>
                    ) : (
                      <>
                        {isActivePosCard && (
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                              isLight
                                ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                                : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            {activeOnBadgeText}
                          </span>
                        )}
                        {isRbacRestrictedPos && (
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${
                              isLight
                                ? 'bg-amber-100 border-amber-300 text-amber-800'
                                : 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                            }`}
                          >
                            <Lock className="w-2.5 h-2.5" />
                            {rbacLockedText}
                          </span>
                        )}
                        {bar.laneScope && (
                          <span
                            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                              isLight
                                ? 'bg-slate-100 border-slate-300 text-slate-700'
                                : 'bg-slate-950 border-slate-700 text-slate-300'
                            }`}
                          >
                            {bar.laneScope}
                          </span>
                        )}
                        <ChevronRight
                          className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 ${
                            isLight
                              ? 'text-slate-400 group-hover:text-slate-700'
                              : 'text-slate-400 group-hover:text-cyan-300'
                          }`}
                        />
                      </>
                    )}
                  </div>
                </div>

                <p
                  className={`font-['Plus_Jakarta_Sans'] text-[12px] font-medium leading-snug line-clamp-2 ${
                    isLight ? 'text-slate-600' : 'text-slate-300/90'
                  }`}
                >
                  {cardSub}
                </p>
              </button>
            );
          })}
        </div>

        {/* Subtle footer utility for Audit Log access without adding a 7th bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono">
          <span className={isLight ? 'text-slate-500' : 'text-slate-500'}>
            {config.presetId} • {config.entryRoute} • hasPos={String(config.hasPos)} • quotaLoket={isPrivacyMode ? '••' : config.quotaLoket}
          </span>
          <button
            type="button"
            id="hub-card-audit_log"
            onClick={() =>
              onSelectCard({
                id: 'audit_log',
                title: getTranslatedText(language, 'action.auditLog', undefined, 'Audit Log'),
                subtitle: getTranslatedText(
                  language,
                  'hub_audit_desc',
                  undefined,
                  'Riwayat preflight, aktivasi preset & jejak keamanan'
                ),
                targetNav: 'audit_log',
                accent: 'amber',
              })
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
              isLight
                ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5 text-amber-500" />
            <span>{getTranslatedText(language, 'action.auditLog', undefined, 'Audit Log')}</span>
          </button>
        </div>
      </section>
    );
  }

  // Card grid layout for RETAIL_POS & HYBRID_CONTROLLED
  return (
    <section
      id="workspace-hub-view"
      data-preset={config.presetId}
      data-entry-route={config.entryRoute}
      data-layout="cards"
      data-privacy-mode={String(isPrivacyMode)}
      className="max-w-6xl mx-auto w-full py-6 sm:py-8 px-2 sm:px-4 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1
            className={`font-['Plus_Jakarta_Sans'] text-2xl font-bold tracking-tight truncate ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            {isPrivacyMode ? '••••••••••' : entityName}
          </h1>
          <p className={`text-xs sm:text-sm mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            {config.title} — {config.subtitle}
          </p>
        </div>
        <button
          type="button"
          id="btn-hub-privacy-mode-toggle"
          onClick={togglePrivacyMode}
          className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
            isPrivacyMode
              ? isLight
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
              : isLight
              ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
          }`}
        >
          {isPrivacyMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>{isPrivacyMode ? 'Privacy: ON' : 'Privacy Mode'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {config.cards.map((card) => {
          const neon = NEON_BAR_STYLES[card.accent];
          return (
            <button
              key={card.id}
              type="button"
              id={`hub-card-${card.id}`}
              onClick={() => onSelectCard(card)}
              className={`group text-left rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all duration-200 cursor-pointer ${
                isLight
                  ? `bg-white text-slate-900 ${neon.light}`
                  : `bg-slate-900/80 text-slate-100 ${neon.dark}`
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      isLight ? neon.iconLight : neon.iconDark
                    }`}
                  >
                    {renderDivisionIcon(card.id)}
                  </div>
                  {card.laneScope && (
                    <span
                      className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${
                        isLight
                          ? 'bg-slate-100 border-slate-300 text-slate-700'
                          : 'bg-slate-950 border-slate-700 text-slate-300'
                      }`}
                    >
                      {card.laneScope}
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  <h2
                    className={`font-['Plus_Jakarta_Sans'] text-base font-bold tracking-tight ${
                      isLight ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    {card.title}
                  </h2>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    {card.subtitle}
                  </p>
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <ArrowRight
                  className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 ${
                    isLight ? 'text-slate-400 group-hover:text-sky-700' : 'text-slate-500 group-hover:text-cyan-300'
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
