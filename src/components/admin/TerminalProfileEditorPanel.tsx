import React, { useRef } from 'react';
import {
  ActivePosType,
  BusinessModelId,
  TerminalLaneProfile,
  TerminalProfile,
} from '../../types';
import {
  TERMINAL_LANE_PROFILE_LIST,
  TERMINAL_LANE_PROFILE_META,
  applyLaneProfilePreset,
  buildScopedDocNumber,
  getAllowedLaneProfilesForDomain,
  getOrCreateDeviceId,
  sanitizeDocPrefixToken,
  syncTerminalProfiles,
} from '../../utils/terminalConfigUtils';
import {
  Monitor,
  RefreshCw,
  Download,
  Upload,
  Shield,
  Lock,
  Unlock,
  Check,
  FileText,
} from 'lucide-react';

interface TerminalProfileEditorPanelProps {
  profiles: TerminalProfile[];
  stationCount: number;
  primaryBusinessModel: BusinessModelId;
  activePosTypes: ActivePosType[];
  isHybridMultiUnit?: boolean;
  branchId?: string;
  readOnly?: boolean;
  isLight: boolean;
  onChange: (nextProfiles: TerminalProfile[]) => void;
  onNotify?: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

const PERMISSION_LABELS: {
  key: keyof TerminalProfile['permissions'];
  label: string;
}[] = [
  { key: 'can_create_b2b_invoice', label: 'Buat Faktur B2B' },
  { key: 'can_approve_credit_override', label: 'Override Limit Kredit' },
  { key: 'can_dispatch_do', label: 'Dispatch DO / Armada' },
  { key: 'can_edit_price_tier', label: 'Ubah Tier / Harga' },
  { key: 'can_issue_credit_terms', label: 'Terbitkan Tempo' },
];

export const TerminalProfileEditorPanel: React.FC<TerminalProfileEditorPanelProps> = ({
  profiles,
  stationCount,
  primaryBusinessModel,
  activePosTypes,
  isHybridMultiUnit = false,
  branchId = 'HQ',
  readOnly = false,
  isLight,
  onChange,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const deviceId = getOrCreateDeviceId();
  const allowedLanes = getAllowedLaneProfilesForDomain(
    primaryBusinessModel,
    activePosTypes,
    isHybridMultiUnit
  );

  const updateSingleProfile = (
    terminalCode: string,
    updater: (prev: TerminalProfile) => TerminalProfile
  ) => {
    if (readOnly) {
      onNotify?.('Mode Read-Only: hanya SuperAdmin yang dapat mengubah TerminalProfile.', 'warning');
      return;
    }
    const next = profiles.map((p) =>
      p.terminal_code === terminalCode ? updater(p) : p
    );
    onChange(next);
  };

  const handleApplyDefaultPreset = () => {
    if (readOnly) return;
    const reset = syncTerminalProfiles(
      stationCount,
      [],
      primaryBusinessModel,
      activePosTypes,
      { resetManualOverrides: true, isHybridMultiUnit }
    );
    onChange(reset);
    onNotify?.(
      `Preset TerminalProfile (${primaryBusinessModel}) berhasil diterapkan ulang ke POS-01..POS-${String(
        stationCount
      ).padStart(2, '0')}.`,
      'success'
    );
  };

  const handleExportJson = () => {
    const payload = {
      schema: 'jacs.terminal_profiles.v1',
      exportedAt: new Date().toISOString(),
      branchId,
      deviceId,
      primaryBusinessModel,
      stationCount,
      terminalProfiles: profiles,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TerminalProfiles_${branchId}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.('Konfigurasi TerminalProfile (JSON) berhasil diekspor tanpa mengubah nama bisnis.', 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || readOnly) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        const importedList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.terminalProfiles)
          ? parsed.terminalProfiles
          : null;
        if (!importedList || importedList.length === 0) {
          onNotify?.('File JSON tidak memuat daftar terminalProfiles yang valid.', 'error');
          return;
        }
        const normalized = syncTerminalProfiles(
          stationCount,
          importedList.map((item: TerminalProfile) => ({
            ...item,
            pin_scope: 'TERMINAL_SESSION' as const,
            is_manual_override: true,
          })),
          primaryBusinessModel,
          activePosTypes,
          { isHybridMultiUnit }
        );
        onChange(normalized);
        onNotify?.(
          `Berhasil mengimpor ${normalized.length} TerminalProfile tanpa menimpa nama bisnis aktif.`,
          'success'
        );
      } catch {
        onNotify?.('Gagal membaca file JSON TerminalProfile.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const isB2bModel =
    primaryBusinessModel === 'DISTRIBUTOR_B2B' ||
    activePosTypes.includes('POS_DISTRIBUTOR_B2B');

  return (
    <div
      className={`p-4 rounded-xl border space-y-4 ${
        isLight
          ? 'bg-white border-slate-200/90 text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
          : 'bg-[#0d1117] border-cyan-500/30 text-slate-100'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-gray-800">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Monitor className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
            <h4 className="font-semibold text-xs tracking-wide">
              Konfigurasi TerminalProfile Per Loket (POS-01..POS-{String(stationCount).padStart(2, '0')})
            </h4>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${
                isLight
                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                  : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
              }`}
            >
              PIN: TERMINAL_SESSION
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${
                isHybridMultiUnit
                  ? isLight
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : isLight
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
              }`}
            >
              {isHybridMultiUnit ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              <span>
                {isHybridMultiUnit
                  ? 'Hybrid: Semua Lane Terbuka'
                  : `Terkunci Jenis Usaha (${allowedLanes.join(' / ')})`}
              </span>
            </span>
          </div>
          <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-600' : 'text-gray-400'}`}>
            Atur <span className="font-mono">lane_profile</span>, label tampilan, dan prefix nomor dokumen per loket.
            {isB2bModel
              ? ' Preset Distributor B2B aktif: POS-01 (B2B_INVOICE), POS-02 (DO_DISPATCH), POS-03..0N (B2B_CASH).'
              : ' Override manual yang sesuai rumpun dipertahankan otomatis saat kuota loket berubah.'}
            {' '}Perangkat: <span className="font-mono tabular-nums">{deviceId}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {!readOnly && (
            <button
              type="button"
              onClick={handleApplyDefaultPreset}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                  : 'bg-[#161b22] border-gray-700 text-slate-200 hover:border-cyan-500/50'
              }`}
              title="Terapkan ulang preset default sesuai Jenis Usaha Utama"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Terapkan Preset</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportJson}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
              isLight
                ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                : 'bg-[#161b22] border-gray-700 text-slate-200 hover:border-cyan-500/50'
            }`}
          >
            <Download className="w-3 h-3" />
            <span>Export</span>
          </button>
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                    : 'bg-[#161b22] border-gray-700 text-slate-200 hover:border-cyan-500/50'
                }`}
              >
                <Upload className="w-3 h-3" />
                <span>Import</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </>
          )}
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {profiles.map((profile) => {
          const meta =
            TERMINAL_LANE_PROFILE_META[profile.lane_profile] ||
            TERMINAL_LANE_PROFILE_META.RETAIL_POS;
          const invPreview = buildScopedDocNumber(
            {
              branchId,
              terminalCode: profile.terminal_code,
              docType: 'invoice',
              prefix: profile.doc_prefix.invoice,
            },
            1
          );
          const doPreview = buildScopedDocNumber(
            {
              branchId,
              terminalCode: profile.terminal_code,
              docType: 'do',
              prefix: profile.doc_prefix.do,
            },
            1
          );

          return (
            <div
              key={profile.terminal_code}
              className={`p-3.5 rounded-xl border space-y-3 transition-colors ${
                isLight
                  ? 'bg-slate-50/70 border-slate-200 hover:border-sky-300'
                  : 'bg-[#161b22] border-gray-800 hover:border-cyan-500/40'
              }`}
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] border ${
                      isLight
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                    }`}
                  >
                    {profile.terminal_code}
                  </span>
                  <span className="font-semibold text-xs truncate">
                    {profile.display_label}
                  </span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold uppercase tracking-wider border ${
                    profile.is_manual_override
                      ? isLight
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                      : isLight
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  }`}
                >
                  {profile.is_manual_override ? 'Override Manual' : 'Preset Default'}
                </span>
              </div>

              {/* Lane Profile & Display Label */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={`font-medium ${isLight ? 'text-slate-700' : 'text-gray-300'}`}>
                      Lane Profile
                    </label>
                    {!isHybridMultiUnit && allowedLanes.length === 1 && (
                      <span className={`inline-flex items-center gap-0.5 text-[9px] font-mono uppercase ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                        <Lock className="w-2.5 h-2.5" />
                        Terkunci
                      </span>
                    )}
                  </div>
                  <select
                    disabled={readOnly || (!isHybridMultiUnit && allowedLanes.length <= 1)}
                    value={profile.lane_profile}
                    onChange={(e) => {
                      const nextLane = e.target.value as TerminalLaneProfile;
                      if (!isHybridMultiUnit && !allowedLanes.includes(nextLane)) {
                        onNotify?.(
                          `Lane ${nextLane} dikunci oleh Jenis Usaha aktif. Aktifkan Mode Hybrid Multi-Unit untuk lintas lane.`,
                          'warning'
                        );
                        return;
                      }
                      updateSingleProfile(profile.terminal_code, (prev) =>
                        applyLaneProfilePreset(prev, nextLane)
                      );
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-semibold outline-none ${
                      readOnly || (!isHybridMultiUnit && allowedLanes.length <= 1)
                        ? 'opacity-75 cursor-not-allowed'
                        : 'cursor-pointer'
                    } ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900 focus:border-sky-500'
                        : 'bg-[#0d1117] border-gray-700 text-cyan-300 focus:border-cyan-500'
                    }`}
                  >
                    {TERMINAL_LANE_PROFILE_LIST.map((laneId) => {
                      const isAllowed = isHybridMultiUnit || allowedLanes.includes(laneId);
                      return (
                        <option key={laneId} value={laneId} disabled={!isAllowed}>
                          {isAllowed ? '' : '🔒 '}{laneId} — {TERMINAL_LANE_PROFILE_META[laneId].shortLabel}
                          {isAllowed ? '' : ' (Terkunci)'}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className={`block font-medium mb-1 ${isLight ? 'text-slate-700' : 'text-gray-300'}`}>
                    Display Label
                  </label>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={profile.display_label}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateSingleProfile(profile.terminal_code, (prev) => ({
                        ...prev,
                        display_label: val,
                        is_manual_override: true,
                      }));
                    }}
                    placeholder={`${profile.terminal_code} · ${meta.defaultLabelSuffix}`}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-[11px] font-medium outline-none ${
                      readOnly ? 'opacity-70 cursor-not-allowed' : ''
                    } ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900 focus:border-sky-500'
                        : 'bg-[#0d1117] border-gray-700 text-white focus:border-cyan-500'
                    }`}
                  />
                </div>
              </div>

              {/* Doc Prefixes */}
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                {(
                  [
                    { key: 'invoice', label: 'Prefix Invoice' },
                    { key: 'do', label: 'Prefix DO' },
                    { key: 'creditNote', label: 'Prefix CN' },
                  ] as const
                ).map(({ key, label }) => (
                  <div key={key}>
                    <label className={`block font-medium mb-1 ${isLight ? 'text-slate-600' : 'text-gray-400'}`}>
                      {label}
                    </label>
                    <input
                      type="text"
                      disabled={readOnly}
                      maxLength={12}
                      value={profile.doc_prefix[key]}
                      onChange={(e) => {
                        const sanitized = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
                        updateSingleProfile(profile.terminal_code, (prev) => ({
                          ...prev,
                          doc_prefix: {
                            ...prev.doc_prefix,
                            [key]: sanitized,
                          },
                          is_manual_override: true,
                        }));
                      }}
                      onBlur={(e) => {
                        const finalVal = sanitizeDocPrefixToken(
                          e.target.value,
                          meta.defaultPrefix[key]
                        );
                        updateSingleProfile(profile.terminal_code, (prev) => ({
                          ...prev,
                          doc_prefix: {
                            ...prev.doc_prefix,
                            [key]: finalVal,
                          },
                        }));
                      }}
                      className={`w-full px-2 py-1 rounded-lg border font-mono text-[11px] font-semibold uppercase outline-none ${
                        readOnly ? 'opacity-70 cursor-not-allowed' : ''
                      } ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900 focus:border-sky-500'
                          : 'bg-[#0d1117] border-gray-700 text-cyan-200 focus:border-cyan-500'
                      }`}
                    />
                  </div>
                ))}
              </div>

              {/* Live Document Preview */}
              <div
                className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-mono flex flex-wrap items-center gap-x-3 gap-y-1 ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-600'
                    : 'bg-[#0d1117] border-gray-800 text-slate-400'
                }`}
              >
                <span className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-cyan-400">
                  <FileText className="w-3 h-3" />
                  Format:
                </span>
                <span>{invPreview}</span>
                <span className="opacity-40">•</span>
                <span>{doPreview}</span>
              </div>

              {/* Effective Permissions Guard Matrix */}
              <div className="space-y-1.5">
                <div className={`text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                  <Shield className="w-3 h-3" />
                  <span>Izin Aksi Loket (RBAC × Terminal)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PERMISSION_LABELS.map(({ key, label }) => {
                    const isHardLockedOff =
                      (profile.lane_profile === 'DO_DISPATCH' &&
                        (key === 'can_edit_price_tier' || key === 'can_issue_credit_terms')) ||
                      (profile.lane_profile === 'B2B_CASH' &&
                        key === 'can_issue_credit_terms');
                    const enabled = !isHardLockedOff && Boolean(profile.permissions[key]);

                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={readOnly || isHardLockedOff}
                        onClick={() => {
                          if (readOnly || isHardLockedOff) return;
                          updateSingleProfile(profile.terminal_code, (prev) => ({
                            ...prev,
                            permissions: {
                              ...prev.permissions,
                              [key]: !prev.permissions[key],
                            },
                            is_manual_override: true,
                          }));
                        }}
                        title={
                          isHardLockedOff
                            ? `Dikunci oleh aturan keamanan lane ${profile.lane_profile}`
                            : `Klik untuk ${enabled ? 'menonaktifkan' : 'mengaktifkan'} izin ${label}`
                        }
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-medium inline-flex items-center gap-1 transition ${
                          readOnly || isHardLockedOff ? 'cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          enabled
                            ? isLight
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : isLight
                            ? 'bg-slate-100 border-slate-200 text-slate-500'
                            : 'bg-[#0d1117] border-gray-800 text-gray-500'
                        }`}
                      >
                        {enabled ? (
                          <Check className="w-2.5 h-2.5" />
                        ) : (
                          <Lock className="w-2.5 h-2.5" />
                        )}
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className={`text-[10px] leading-snug ${isLight ? 'text-slate-500' : 'text-gray-500'}`}>
                {meta.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
