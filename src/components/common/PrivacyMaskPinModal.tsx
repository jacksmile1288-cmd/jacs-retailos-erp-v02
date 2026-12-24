import React, { useEffect, useState } from 'react';
import { Eye, Lock, ShieldCheck, X } from 'lucide-react';
import { sanitizeSixDigitPinInput } from '../../utils/syncedDeleteCleanup';

interface PrivacyMaskPinModalProps {
  isOpen: boolean;
  isLight: boolean;
  language: string;
  onClose: () => void;
  onVerifyPin: (pin: string) => { valid: boolean; error?: string };
}

export const PrivacyMaskPinModal: React.FC<PrivacyMaskPinModalProps> = ({
  isOpen,
  isLight,
  language,
  onClose,
  onVerifyPin,
}) => {
  const isEn = language === 'en';
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 6) {
      setError(
        isEn
          ? 'Enter a 6-digit Supervisor / Management PIN.'
          : 'Masukkan PIN Supervisor / Manajemen 6 digit.'
      );
      return;
    }
    const result = onVerifyPin(pin);
    if (!result.valid) {
      setError(
        result.error ||
          (isEn
            ? 'Invalid 6-digit PIN. Financial amounts stay masked.'
            : 'PIN 6 digit salah. Nominal finansial tetap disamarkan.')
      );
      return;
    }
    setPin('');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-mask-pin-title"
    >
      <div
        className={`w-full max-w-sm rounded-2xl border shadow-2xl overflow-hidden ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-900 border-slate-700 text-slate-100'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`px-5 py-4 border-b flex items-center justify-between ${
            isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/70'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-500 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <h3 id="privacy-mask-pin-title" className="text-sm font-bold leading-tight">
                {isEn ? 'Unlock Privacy Mask' : 'Buka Privacy Mask Sesi'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Verify 6-digit PIN to reveal financial balances'
                  : 'Verifikasi PIN 6 digit untuk menampilkan saldo & nominal'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label={isEn ? 'Close' : 'Tutup'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div
            className={`px-3 py-2.5 rounded-xl border text-[11px] flex items-start gap-2 ${
              isLight
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              {isEn
                ? 'Privacy Mask defaults to ON outside an unlocked session and automatically re-locks on logout.'
                : 'Privacy Mask aktif (ON) secara default di luar sesi terbuka dan otomatis terkunci kembali saat Logout.'}
            </span>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="input-privacy-mask-pin"
              className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              {isEn ? '6-Digit Supervisor PIN' : 'PIN Supervisor (6 Digit)'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="input-privacy-mask-pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                maxLength={6}
                value={pin}
                onChange={(e) => {
                  setPin(sanitizeSixDigitPinInput(e.target.value));
                  setError(null);
                }}
                placeholder="••••••"
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border font-mono text-base tracking-[0.35em] text-center focus:outline-none focus:ring-2 focus:ring-cyan-500 ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : 'bg-slate-950 border-slate-700 text-white'
                }`}
              />
            </div>
            {error && (
              <p className="text-[11px] font-semibold text-rose-500">{error}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              {isEn ? 'Cancel' : 'Batal'}
            </button>
            <button
              type="submit"
              disabled={pin.length < 6}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isEn ? 'Reveal Session' : 'Buka Mask'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
