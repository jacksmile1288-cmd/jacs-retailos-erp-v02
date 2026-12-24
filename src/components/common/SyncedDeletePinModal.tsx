import React, { useEffect, useState } from 'react';
import { ShieldAlert, Trash2, X } from 'lucide-react';
import {
  isValidLevel4ResetPhrase,
  isValidSixDigitPin,
  LEVEL_4_RESET_PHRASE,
  sanitizeSixDigitPinInput,
  SyncedDeleteTargetType,
} from '../../utils/syncedDeleteCleanup';

interface SyncedDeletePinModalProps {
  isOpen: boolean;
  title: string;
  targetType: SyncedDeleteTargetType;
  targetLabel: string;
  warningText?: string;
  requireResetPhrase?: boolean;
  isLight?: boolean;
  onCancel: () => void;
  onVerifyPin: (pin: string) => Promise<boolean> | boolean;
  onConfirm: (pin: string) => void;
}

const TARGET_BADGE_MAP: Record<SyncedDeleteTargetType, string> = {
  ITEM: 'HAPUS ITEM / SKU',
  BRANCH: 'HAPUS CABANG',
  TERMINAL: 'HAPUS LOKET / TERMINAL',
};

export const SyncedDeletePinModal: React.FC<SyncedDeletePinModalProps> = ({
  isOpen,
  title,
  targetType,
  targetLabel,
  warningText,
  requireResetPhrase = false,
  isLight = false,
  onCancel,
  onVerifyPin,
  onConfirm,
}) => {
  const [pin, setPin] = useState('');
  const [phrase, setPhrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setPhrase('');
      setError(null);
      setIsChecking(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const canSubmit =
    isValidSixDigitPin(pin) &&
    (!requireResetPhrase || isValidLevel4ResetPhrase(phrase)) &&
    !isChecking;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pin.trim();
    if (!isValidSixDigitPin(cleanPin)) {
      setError('PIN wajib tepat 6 digit angka.');
      return;
    }
    if (requireResetPhrase && !isValidLevel4ResetPhrase(phrase)) {
      setError(`Ketik frasa konfirmasi "${LEVEL_4_RESET_PHRASE}" dengan huruf kapital.`);
      return;
    }
    setIsChecking(true);
    setError(null);
    try {
      const ok = await onVerifyPin(cleanPin);
      if (!ok) {
        setError('PIN 6 digit tidak valid. Gunakan PIN Manajemen / SUPERADMIN_PIN aktif.');
        setIsChecking(false);
        return;
      }
      onConfirm(cleanPin);
    } catch {
      setError('Gagal memverifikasi PIN. Silakan coba lagi.');
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <form
        onSubmit={handleSubmit}
        className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl ${
          isLight
            ? 'bg-white border-rose-300 text-slate-900'
            : 'bg-[#161b22] border-rose-500/45 text-white'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-500 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-400 border border-rose-500/30">
                {TARGET_BADGE_MAP[targetType]}
              </span>
              <h3 className="text-base font-black mt-1 leading-tight">{title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-gray-400 hover:text-rose-400 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className={`rounded-xl border p-3 text-xs space-y-1 ${
            isLight
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-[#0d1117] border-rose-500/30 text-rose-200'
          }`}
        >
          <div className="font-bold">Target: {targetLabel}</div>
          <p className="text-[11px] opacity-90 leading-relaxed">
            {warningText ||
              'Penghapusan ini tersinkronisasi dengan pembersihan cache lokal, namespace terkait (jacs_preset_ns_v1_* / jacs_demo_sandbox_*), dan dicatat ke audit log (ITEM_DELETED_SYNCED).'}
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider mb-1 text-gray-400">
              PIN Otorisasi (6 Digit Angka)
            </label>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={6}
              value={pin}
              onChange={(e) => {
                setPin(sanitizeSixDigitPinInput(e.target.value));
                setError(null);
              }}
              placeholder="••••••"
              className={`w-full px-4 py-2.5 rounded-xl border font-mono text-center text-lg tracking-[0.35em] focus:outline-none ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-rose-500'
                  : 'bg-[#0d1117] border-gray-700 text-white focus:border-rose-400'
              }`}
            />
          </div>

          {requireResetPhrase && (
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider mb-1 text-rose-400">
                Ketik Frasa Konfirmasi <span className="underline">{LEVEL_4_RESET_PHRASE}</span>
              </label>
              <input
                type="text"
                value={phrase}
                onChange={(e) => {
                  setPhrase(e.target.value.toUpperCase());
                  setError(null);
                }}
                placeholder={`Ketik: ${LEVEL_4_RESET_PHRASE}`}
                className={`w-full px-4 py-2.5 rounded-xl border font-mono text-center text-sm font-black tracking-widest focus:outline-none ${
                  isLight
                    ? 'bg-rose-50 border-rose-300 text-rose-900 focus:border-rose-600'
                    : 'bg-[#0d1117] border-rose-500/50 text-rose-300 focus:border-rose-400'
                }`}
              />
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-bold text-center">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              isLight
                ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'
            }`}
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isChecking ? 'Memverifikasi...' : 'Konfirmasi Hapus'}
          </button>
        </div>
      </form>
    </div>
  );
};
