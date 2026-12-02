import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Lock,
  X,
  CheckCircle2,
  Delete,
  AlertTriangle,
  UserCheck,
  Clock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  SupervisorActionType,
  SupervisorApprovalResult,
  SUPERVISOR_ACTION_LABELS,
  verifySupervisorAuthorizationPin,
} from '../../utils/rbacPermissions';

export interface SupervisorPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  actionType: SupervisorActionType;
  title?: string;
  subtitle?: string;
  cashierName?: string;
  amount?: number;
  detailText?: string;
  showReasonSelect?: boolean;
  reasonOptions?: string[];
  defaultReason?: string;
  onAuthorized: (approval: SupervisorApprovalResult) => void;
}

const DEFAULT_REASONS_BY_ACTION: Record<SupervisorActionType, string[]> = {
  VOID_NOTA: [
    'Pelanggan Batal Beli',
    'Salah Scan / Input Barang',
    'Ganti Metode Pembayaran',
    'Double Transaksi',
    'Lainnya (Otorisasi Supervisor)',
  ],
  HAPUS_ITEM: [
    'Salah Scan Barcode',
    'Pelanggan Batal Ambil Barang',
    'Ganti Varian / Ukuran',
    'Salah Input Jumlah (Qty)',
  ],
  DISKON_MANUAL: [
    'Promo Khusus Pelanggan Tetap',
    'Kompensasi Kemasan Penyok / Minor',
    'Negosiasi Grosir / Pembelian Partai',
    'Penyesuaian Harga Kompetitor',
  ],
  BUKA_LACI_KAS: [
    'Tukar Uang Kembalian / Receh',
    'Pengambilan Kas Setoran Tengah Shift',
    'Audit / Pengecekan Uang Tunai',
    'Pengeluaran Operasional Darurat',
  ],
  GANTI_PERAN: [
    'Pengawasan Shift & Audit Toko',
    'Penyesuaian Harga / Stok Master',
    'Pengaturan Sistem & Laporan Owner',
  ],
};

const DEFAULT_REASONS_BY_ACTION_EN: Record<SupervisorActionType, string[]> = {
  VOID_NOTA: [
    'Customer Cancelled Purchase',
    'Wrong Barcode / Item Entry',
    'Change Payment Method',
    'Duplicate Transaction',
    'Other (Supervisor Approval)',
  ],
  HAPUS_ITEM: [
    'Wrong Barcode Scanned',
    'Customer Removed Item',
    'Change Variant / Size',
    'Incorrect Quantity Entry',
  ],
  DISKON_MANUAL: [
    'Regular Customer Special Promo',
    'Minor Packaging Compensation',
    'Bulk / Wholesale Negotiation',
    'Competitor Price Match',
  ],
  BUKA_LACI_KAS: [
    'Change / Small Bills Exchange',
    'Mid-Shift Cash Drop Pickup',
    'Cash Count / Drawer Audit',
    'Urgent Operational Expense',
  ],
  GANTI_PERAN: [
    'Shift Supervision & Store Audit',
    'Master Price / Stock Adjustment',
    'System Configuration & Owner Reports',
  ],
};

const SUPERVISOR_ACTION_LABELS_EN: Record<SupervisorActionType, string> = {
  VOID_NOTA: 'Void Receipt',
  HAPUS_ITEM: 'Remove Cart Item',
  DISKON_MANUAL: 'Manual Discount',
  BUKA_LACI_KAS: 'Open Cash Drawer',
  GANTI_PERAN: 'Switch Role / Escalation',
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;

export const SupervisorPinModal: React.FC<SupervisorPinModalProps> = ({
  isOpen,
  onClose,
  actionType,
  title,
  subtitle,
  cashierName,
  amount,
  detailText,
  showReasonSelect = true,
  reasonOptions,
  defaultReason,
  onAuthorized,
}) => {
  const { users, managementAuthPin, theme, language, currentUser, activeUser } = useApp();
  const isLight = theme === 'light';
  const isEn = language === 'en';

  const resolvedOptions =
    reasonOptions && reasonOptions.length > 0
      ? reasonOptions
      : isEn
      ? DEFAULT_REASONS_BY_ACTION_EN[actionType]
      : DEFAULT_REASONS_BY_ACTION[actionType];

  const [pinInput, setPinInput] = useState('');
  const [selectedReason, setSelectedReason] = useState(
    defaultReason || resolvedOptions[0] || ''
  );
  const [customReason, setCustomReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (isOpen) {
      setPinInput('');
      setErrorMessage(null);
      setCustomReason('');
      setSelectedReason(defaultReason || resolvedOptions[0] || '');
    }
  }, [isOpen, actionType, defaultReason]);

  useEffect(() => {
    if (!isOpen || lockoutUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockoutUntil) {
        setLockoutUntil(0);
        setFailedAttempts(0);
        setErrorMessage(null);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [isOpen, lockoutUntil]);

  const remainingLockSeconds = Math.max(
    0,
    Math.ceil((lockoutUntil - nowMs) / 1000)
  );
  const isLocked = remainingLockSeconds > 0;

  const handleSubmitPin = useCallback(
    (candidatePin?: string) => {
      if (isLocked) {
        setErrorMessage(
          isEn
            ? `Too many failed attempts. Please wait ${remainingLockSeconds} seconds.`
            : `Terlalu banyak percobaan salah. Tunggu ${remainingLockSeconds} detik.`
        );
        return;
      }

      const code = (candidatePin ?? pinInput).replace(/\D/g, '').slice(0, 6);
      if (code.length < 4) {
        setErrorMessage(
          isEn
            ? 'Please enter at least 4 to 6 digits of Supervisor PIN.'
            : 'Masukkan minimal 4 hingga 6 digit PIN Supervisor.'
        );
        return;
      }

      const verification = verifySupervisorAuthorizationPin(
        code,
        users || [],
        managementAuthPin
      );

      if (verification.valid) {
        const finalReason =
          customReason.trim() ||
          selectedReason ||
          (isEn ? SUPERVISOR_ACTION_LABELS_EN[actionType] : SUPERVISOR_ACTION_LABELS[actionType]);
        setPinInput('');
        setErrorMessage(null);
        setFailedAttempts(0);
        onAuthorized({
          approverName: verification.approverName,
          approverRole: verification.approverRole,
          reason: finalReason,
          timestamp: new Date().toISOString(),
        });
      } else {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        setPinInput('');
        if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
          const until = Date.now() + LOCKOUT_DURATION_MS;
          setLockoutUntil(until);
          setNowMs(Date.now());
          setErrorMessage(
            isEn
              ? '5 consecutive invalid PINs. Authorization temporarily locked for 30 seconds.'
              : '5x PIN salah beruntun. Otorisasi dikunci sementara selama 30 detik.'
          );
        } else {
          setErrorMessage(
            isEn
              ? `Invalid Supervisor PIN (${nextAttempts}/${MAX_FAILED_ATTEMPTS}).`
              : `PIN Supervisor tidak valid (${nextAttempts}/${MAX_FAILED_ATTEMPTS}).`
          );
        }
      }
    },
    [
      isLocked,
      isEn,
      remainingLockSeconds,
      pinInput,
      users,
      managementAuthPin,
      customReason,
      selectedReason,
      actionType,
      onAuthorized,
      failedAttempts,
    ]
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (isLocked) return;
      setErrorMessage(null);
      setPinInput((prev) => {
        if (prev.length >= 6) return prev;
        const next = prev + digit;
        if (next.length === 6) {
          window.setTimeout(() => handleSubmitPin(next), 60);
        }
        return next;
      });
    },
    [isLocked, handleSubmitPin]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
        return;
      }

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setPinInput((prev) => prev.slice(0, -1));
        setErrorMessage(null);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmitPin();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleDigitPress, handleSubmitPin, onClose]);

  if (!isOpen) return null;

  const activeCashierLabel =
    cashierName || currentUser?.name || activeUser?.name || (isEn ? 'POS Cashier' : 'Kasir POS');

  const actionLabel = isEn
    ? SUPERVISOR_ACTION_LABELS_EN[actionType]
    : SUPERVISOR_ACTION_LABELS[actionType];
  const isDangerAction =
    actionType === 'VOID_NOTA' ||
    actionType === 'HAPUS_ITEM' ||
    actionType === 'BUKA_LACI_KAS';

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supervisor-pin-modal-title"
    >
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden transition-all ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#121720] border-amber-500/40 text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${
            isDangerAction
              ? isLight
                ? 'bg-rose-50 border-rose-200'
                : 'bg-rose-950/35 border-rose-500/30'
              : isLight
              ? 'bg-amber-50 border-amber-200'
              : 'bg-amber-950/30 border-amber-500/30'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                isDangerAction
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-500'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-500'
              }`}
            >
              {isDangerAction ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                    isDangerAction
                      ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                      : 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                  }`}
                >
                  {actionLabel}
                </span>
              </div>
              <h3
                id="supervisor-pin-modal-title"
                className="font-bold text-sm sm:text-base mt-1"
              >
                {title || (isEn ? 'Supervisor / Owner PIN Authorization' : 'Otorisasi PIN Supervisor / Owner')}
              </h3>
              <p
                className={`text-[11px] mt-0.5 leading-relaxed ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                {subtitle ||
                  (isEn
                    ? 'Enter 4–6 digit Supervisor or Owner PIN to approve this sensitive action.'
                    : 'Masukkan 4–6 digit PIN Supervisor atau Owner untuk menyetujui aksi sensitif ini.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close PIN modal' : 'Tutup modal PIN'}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              isLight
                ? 'text-slate-500 hover:bg-slate-200 hover:text-slate-900'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Context summary */}
          <div
            className={`grid grid-cols-2 gap-2 p-3 rounded-xl border text-xs ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : 'bg-[#0b0f16] border-slate-800'
            }`}
          >
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                {isEn ? 'Cashier / Requester' : 'Kasir / Pemohon'}
              </div>
              <div className="font-semibold truncate flex items-center gap-1 mt-0.5">
                <UserCheck className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                <span className="truncate">{activeCashierLabel}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                {isEn ? 'Related Amount' : 'Nominal Terkait'}
              </div>
              <div className="font-mono font-bold text-amber-500 mt-0.5">
                {typeof amount === 'number'
                  ? `Rp ${Math.round(amount).toLocaleString('id-ID')}`
                  : '-'}
              </div>
            </div>
            {detailText && (
              <div
                className={`col-span-2 pt-2 mt-1 border-t text-[11px] truncate ${
                  isLight
                    ? 'border-slate-200 text-slate-600'
                    : 'border-slate-800 text-slate-300'
                }`}
                title={detailText}
              >
                {detailText}
              </div>
            )}
          </div>

          {/* Reason Selection */}
          {showReasonSelect && (
            <div className="space-y-1.5">
              <label
                className={`block text-[11px] font-semibold uppercase tracking-wider ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                {isEn ? 'Authorization Reason (Logged in Audit Trail)' : 'Alasan Otorisasi (Tercatat di Audit Trail)'}
              </label>
              <select
                value={selectedReason}
                onChange={(e) => setSelectedReason(e.target.value)}
                className={`w-full rounded-xl px-3 py-2 text-xs border outline-none transition ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900 focus:border-amber-500'
                    : 'bg-[#0b0f16] border-slate-700 text-white focus:border-amber-500'
                }`}
              >
                {resolvedOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder={isEn ? 'Optional additional note...' : 'Catatan tambahan opsional...'}
                maxLength={120}
                className={`w-full rounded-xl px-3 py-1.5 text-xs border outline-none transition ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-cyan-500'
                    : 'bg-[#0b0f16] border-slate-800 text-slate-200 focus:border-cyan-500'
                }`}
              />
            </div>
          )}

          {/* PIN Dots Indicator */}
          <div className="space-y-2 text-center">
            <div className="flex items-center justify-center gap-3 py-2">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const filled = idx < pinInput.length;
                return (
                  <div
                    key={idx}
                    className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
                      filled
                        ? isDangerAction
                          ? 'bg-rose-500 border-rose-500 scale-110 shadow-[0_0_10px_rgba(244,63,94,0.6)]'
                          : 'bg-amber-500 border-amber-500 scale-110 shadow-[0_0_10px_rgba(245,158,11,0.6)]'
                        : isLight
                        ? 'bg-slate-100 border-slate-300'
                        : 'bg-transparent border-slate-600'
                    }`}
                  />
                );
              })}
            </div>
            <div className="text-[10px] text-slate-500 flex items-center justify-center gap-1.5">
              <Clock className="w-3 h-3" />
              <span>
                {isEn ? (
                  <>
                    Enter 4–6 digit PIN (Default Supervisor: <strong className="font-mono">123456</strong>)
                  </>
                ) : (
                  <>
                    Masukkan 4–6 digit PIN (Default Supervisor: <strong className="font-mono">123456</strong>)
                  </>
                )}
              </span>
            </div>

            {errorMessage && (
              <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Touchscreen Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={isLocked}
                onClick={() => handleDigitPress(digit)}
                className={`h-12 rounded-xl font-mono text-lg font-bold border transition active:scale-95 cursor-pointer disabled:opacity-40 ${
                  isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                    : 'bg-[#1a2230] hover:bg-[#232e40] border-slate-700/80 text-white'
                }`}
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              disabled={isLocked}
              onClick={() => {
                setPinInput('');
                setErrorMessage(null);
              }}
              className={`h-12 rounded-xl text-xs font-bold uppercase tracking-wider border transition active:scale-95 cursor-pointer disabled:opacity-40 ${
                isLight
                  ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                  : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/30 text-rose-300'
              }`}
            >
              Clear
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleDigitPress('0')}
              className={`h-12 rounded-xl font-mono text-lg font-bold border transition active:scale-95 cursor-pointer disabled:opacity-40 ${
                isLight
                  ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                  : 'bg-[#1a2230] hover:bg-[#232e40] border-slate-700/80 text-white'
              }`}
            >
              0
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={() => {
                setPinInput((prev) => prev.slice(0, -1));
                setErrorMessage(null);
              }}
              aria-label="Hapus digit terakhir"
              className={`h-12 rounded-xl flex items-center justify-center border transition active:scale-95 cursor-pointer disabled:opacity-40 ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 py-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              {isEn ? 'Cancel' : 'Batal'}
            </button>
            <button
              type="button"
              disabled={isLocked || pinInput.length < 4}
              onClick={() => handleSubmitPin()}
              className={`flex-[1.5] py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 ${
                isDangerAction
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-500/20'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEn ? 'Verify & Approve' : 'Verifikasi & Setujui'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
