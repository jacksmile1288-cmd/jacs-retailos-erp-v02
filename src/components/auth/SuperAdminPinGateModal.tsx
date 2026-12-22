import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff, AlertTriangle, X, Loader2 } from 'lucide-react';

interface SuperAdminPinGateModalProps {
  isOpen: boolean;
  isLight: boolean;
  onClose: () => void;
  onVerified: (session: { token: string; expiresAt: number }) => void;
}

const MAX_LOCAL_ATTEMPTS = 5;

export const SuperAdminPinGateModal: React.FC<SuperAdminPinGateModalProps> = ({
  isOpen,
  isLight,
  onClose,
  onVerified,
}) => {
  const [pinInput, setPinInput] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState<number>(MAX_LOCAL_ATTEMPTS);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPinInput('');
      setShowPin(false);
      setErrorMessage(null);
      setIsSubmitting(false);
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          setErrorMessage(null);
          setRemainingAttempts(MAX_LOCAL_ATTEMPTS);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const isLocked = cooldownSeconds > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || isSubmitting) return;

    const trimmed = pinInput.trim();
    if (!trimmed) {
      setErrorMessage('Masukkan PIN otorisasi terlebih dahulu.');
      inputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/superadmin/verify-pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pin: trimmed }),
      });

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        token?: string;
        expiresAt?: number;
        error?: string;
        retryAfterSeconds?: number;
        remainingAttempts?: number;
      } | null;

      if (response.ok && data?.ok && typeof data.token === 'string' && typeof data.expiresAt === 'number') {
        setPinInput('');
        setRemainingAttempts(MAX_LOCAL_ATTEMPTS);
        setCooldownSeconds(0);
        setErrorMessage(null);
        onVerified({ token: data.token, expiresAt: data.expiresAt });
        return;
      }

      if (response.status === 429 && data?.retryAfterSeconds) {
        setCooldownSeconds(Math.max(1, Math.ceil(data.retryAfterSeconds)));
        setRemainingAttempts(0);
        setErrorMessage(
          data.error || `Terlalu banyak percobaan salah. Tunggu ${data.retryAfterSeconds} detik.`
        );
        setPinInput('');
        return;
      }

      if (typeof data?.remainingAttempts === 'number') {
        setRemainingAttempts(data.remainingAttempts);
      } else {
        setRemainingAttempts((prev) => Math.max(0, prev - 1));
      }
      setErrorMessage(data?.error || 'PIN tidak valid. Periksa kembali dan coba lagi.');
      setPinInput('');
      inputRef.current?.focus();
    } catch {
      setErrorMessage('Gagal terhubung ke layanan verifikasi. Silakan coba kembali.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="superadmin-pin-title"
    >
      {/* Backdrop */}
      <div
        className={`absolute inset-0 backdrop-blur-sm transition-opacity ${
          isLight ? 'bg-slate-900/35' : 'bg-slate-950/75'
        }`}
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
      />

      {/* Dialog Card */}
      <div
        className={`relative z-10 w-full max-w-md rounded-2xl border p-6 sm:p-7 transition-all ${
          isLight
            ? 'bg-white/95 border-slate-900/[0.08] text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.16),0_2px_6px_rgba(15,23,42,0.06)]'
            : 'bg-slate-900/95 border-slate-700/80 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.55)]'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Tutup dialog"
          className={`absolute top-4 right-4 w-8 h-8 rounded-full border flex items-center justify-center transition cursor-pointer disabled:opacity-50 ${
            isLight
              ? 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700 hover:text-white'
          }`}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Identity */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative flex items-center justify-center mb-3">
            <img
              src="/logo-jacs-enterprise.png"
              alt="Jacs Enterprise"
              className="w-11 h-11 object-contain drop-shadow-[0_4px_10px_rgba(15,23,42,0.12)]"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = 'none';
              }}
            />
          </div>
          <p
            className={`text-[10px] font-mono uppercase tracking-[0.22em] font-semibold mb-1.5 ${
              isLight ? 'text-sky-700' : 'text-cyan-400'
            }`}
          >
            Jacs Enterprise
          </p>
          <h2
            id="superadmin-pin-title"
            className={`font-['Plus_Jakarta_Sans'] font-bold text-xl tracking-[-0.02em] ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            Verifikasi Akses SUPERADMIN
          </h2>
          <p
            className={`text-xs leading-relaxed mt-1.5 max-w-xs ${
              isLight ? 'text-slate-500' : 'text-slate-400'
            }`}
          >
            Masukkan PIN otorisasi untuk membuka konsol kendali sistem RetailOS ERP.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="superadmin-pin-input"
              className={`block text-[11px] font-mono font-semibold uppercase tracking-wider ${
                isLight ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              PIN Otorisasi
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 pl-3.5 flex items-center">
                <Lock
                  className={`w-4 h-4 ${
                    isLocked
                      ? 'text-rose-500'
                      : isLight
                      ? 'text-slate-400'
                      : 'text-slate-500'
                  }`}
                />
              </div>
              <input
                ref={inputRef}
                id="superadmin-pin-input"
                type={showPin ? 'text' : 'password'}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (errorMessage && !isLocked) setErrorMessage(null);
                }}
                disabled={isLocked || isSubmitting}
                autoComplete="current-password"
                placeholder={isLocked ? `Dikunci (${cooldownSeconds} dtk)...` : 'Masukkan PIN...'}
                className={`w-full pl-10 pr-11 py-2.5 rounded-xl border text-sm font-mono tracking-wider outline-none transition disabled:opacity-60 disabled:cursor-not-allowed ${
                  isLight
                    ? errorMessage || isLocked
                      ? 'bg-rose-50/70 border-rose-300 text-slate-900 focus:ring-2 focus:ring-rose-500/20'
                      : 'bg-slate-50/80 border-slate-200 text-slate-900 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20'
                    : errorMessage || isLocked
                    ? 'bg-rose-950/30 border-rose-500/50 text-white focus:ring-2 focus:ring-rose-500/25'
                    : 'bg-slate-950/70 border-slate-700 text-white focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20'
                }`}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPin((v) => !v)}
                disabled={isLocked || isSubmitting}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                className={`absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer disabled:opacity-40 ${
                  isLight ? 'text-slate-400 hover:text-slate-700' : 'text-slate-500 hover:text-slate-200'
                }`}
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Error / Cooldown Banner */}
          {(errorMessage || isLocked) && (
            <div
              role="alert"
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                isLight
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="leading-snug">
                {isLocked ? (
                  <span>
                    Percobaan melebihi batas. Tunggu{' '}
                    <strong className="font-mono">{cooldownSeconds} detik</strong> sebelum mencoba kembali.
                  </span>
                ) : (
                  <span>{errorMessage}</span>
                )}
              </div>
            </div>
          )}

          {!isLocked && !errorMessage && remainingAttempts < MAX_LOCAL_ATTEMPTS && (
            <p className={`text-[11px] font-mono ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
              Sisa percobaan sesi ini: {remainingAttempts}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className={`px-4 py-2 rounded-full border text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLocked || isSubmitting || !pinInput.trim()}
              className={`px-5 py-2 rounded-full border text-xs font-semibold flex items-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isLight
                  ? 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800 shadow-[0_6px_16px_rgba(15,23,42,0.16)]'
                  : 'bg-cyan-500 border-cyan-400 text-slate-950 hover:bg-cyan-400 shadow-[0_6px_18px_rgba(6,182,212,0.28)]'
              }`}
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>{isLocked ? `Tunggu ${cooldownSeconds}s` : 'Verifikasi & Masuk'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
