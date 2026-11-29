import { BusinessEntityProfile, CashierShift, Sale } from '../types';

export interface WhatsAppStoreSettings {
  ownerWhatsapp: string;
  showAutoWhatsAppReceiptButton: boolean;
}

export interface ShiftZReportSummary {
  shiftId: string;
  stationCode: string;
  terminalName: string;
  closedAt: string;
  openedAt?: string;
  cashierName: string;
  supervisorName?: string;
  successReceiptCount: number;
  voidReceiptCount: number;
  totalItemsSold: number;
  totalRevenue: number;
  cashSales: number;
  qrisSales: number;
  transferSales: number;
  tempoSales: number;
  otherNonCashSales: number;
  openingCash: number;
  pettyCashExpenses: number;
  cashReturns: number;
  expectedCash: number;
  actualCash: number;
  cashVariance: number;
  closingNotes?: string;
  supervisorAuthNotes?: string[];
}

export const WHATSAPP_SETTINGS_STORAGE_KEY = 'jacs_whatsapp_store_settings_v1';

export const DEFAULT_WHATSAPP_STORE_SETTINGS: WhatsAppStoreSettings = {
  ownerWhatsapp: '',
  showAutoWhatsAppReceiptButton: true,
};

/**
 * Normalizes Indonesian phone numbers into international WhatsApp format without "+".
 * Examples:
 * - "0812-3456-7890" -> "6281234567890"
 * - "+62 812 3456 7890" -> "6281234567890"
 * - "81234567890" -> "6281234567890"
 * Returns empty string if invalid (< 9 or > 15 digits).
 */
export function normalizeIndonesianPhone(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('0062')) {
    digits = '62' + digits.slice(4);
  } else if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits.startsWith('8')) {
    digits = '62' + digits;
  }

  if (digits.length < 9 || digits.length > 15) {
    return '';
  }

  return digits;
}

/**
 * Builds a safe universal WhatsApp link (https://wa.me/{phone}?text=...).
 */
export function buildWhatsAppUrl(
  rawPhone: string,
  message: string
): string | null {
  const cleanPhone = normalizeIndonesianPhone(rawPhone);
  if (!cleanPhone) return null;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Safely opens a WhatsApp URL in a new tab using a temporary anchor element
 * with rel="noopener noreferrer" (avoids window.open popup blocks & tabnabbing).
 */
export function openWhatsAppMessage(
  rawPhone: string,
  message: string
): { ok: boolean; normalizedPhone: string; url?: string; error?: string } {
  const normalizedPhone = normalizeIndonesianPhone(rawPhone);
  if (!normalizedPhone) {
    return {
      ok: false,
      normalizedPhone: '',
      error: 'Nomor WhatsApp tidak valid. Gunakan format 08xx atau 628xx (9–15 digit).',
    };
  }

  const url = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
  if (typeof document !== 'undefined') {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return { ok: true, normalizedPhone, url };
}

export function loadWhatsAppSettings(
  profile?: Partial<BusinessEntityProfile> | null
): WhatsAppStoreSettings {
  let stored: Partial<WhatsAppStoreSettings> = {};
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(WHATSAPP_SETTINGS_STORAGE_KEY);
      if (raw) {
        stored = JSON.parse(raw);
      }
    } catch {
      stored = {};
    }
  }

  const ownerWhatsapp =
    (profile?.ownerWhatsapp && profile.ownerWhatsapp.trim()) ||
    (typeof stored.ownerWhatsapp === 'string' && stored.ownerWhatsapp.trim()) ||
    (profile?.whatsapp && profile.whatsapp.trim()) ||
    '';

  const showAutoWhatsAppReceiptButton =
    typeof profile?.showAutoWhatsAppReceiptButton === 'boolean'
      ? profile.showAutoWhatsAppReceiptButton
      : typeof stored.showAutoWhatsAppReceiptButton === 'boolean'
      ? stored.showAutoWhatsAppReceiptButton
      : true;

  return {
    ownerWhatsapp,
    showAutoWhatsAppReceiptButton,
  };
}

export function saveWhatsAppSettings(
  patch: Partial<WhatsAppStoreSettings>
): WhatsAppStoreSettings {
  const current = loadWhatsAppSettings();
  const next: WhatsAppStoreSettings = {
    ownerWhatsapp:
      typeof patch.ownerWhatsapp === 'string'
        ? patch.ownerWhatsapp.trim()
        : current.ownerWhatsapp,
    showAutoWhatsAppReceiptButton:
      typeof patch.showAutoWhatsAppReceiptButton === 'boolean'
        ? patch.showAutoWhatsAppReceiptButton
        : current.showAutoWhatsAppReceiptButton,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(WHATSAPP_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues safely
    }
  }

  return next;
}

function formatRupiah(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  return `Rp ${rounded.toLocaleString('id-ID')}`;
}

function formatDateTimeId(rawDate?: string): string {
  if (!rawDate) {
    return new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return rawDate;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function resolvePaymentMethodLabel(method?: string): string {
  const m = String(method || 'CASH').toUpperCase();
  if (m === 'CASH' || m === 'TUNAI') return 'Tunai (Cash)';
  if (m.includes('QRIS')) return 'QRIS';
  if (m.includes('TRANSFER') || m.includes('BANK') || m.includes('VA')) return 'Transfer Bank';
  if (m.includes('DEBIT')) return 'Kartu Debit';
  if (m.includes('CREDIT') || m.includes('KARTU')) return 'Kartu Kredit';
  if (m.includes('SPLIT')) return 'Split Payment (Tunai + Non-Tunai)';
  if (m.includes('TEMPO') || m.includes('KASBON') || m.includes('PIUTANG')) return 'Tempo / Piutang';
  return method || 'Tunai';
}

/**
 * Formats a clean, professional digital receipt message for Customer WhatsApp.
 */
export function formatDigitalReceiptWhatsApp(
  transaction: Sale,
  companyProfile?: Partial<BusinessEntityProfile> | null,
  options?: {
    customerPhone?: string;
    cashierName?: string;
  }
): string {
  const storeName = (
    companyProfile?.name ||
    companyProfile?.businessName ||
    'TOKO UTAMA'
  ).trim();
  const storeAddress = (companyProfile?.address || '').trim();
  const storeContact = [
    companyProfile?.phone ? `Telp: ${companyProfile.phone}` : null,
    companyProfile?.whatsapp ? `WA: ${companyProfile.whatsapp}` : null,
  ]
    .filter(Boolean)
    .join(' | ');

  const receiptNo = transaction.receipt_number || transaction.transaction_id;
  const dateStr = formatDateTimeId(transaction.created_at || transaction.date);
  const cashierName = (
    options?.cashierName ||
    transaction.cashier_name ||
    'Kasir POS'
  ).trim();
  const customerName = (transaction.customer_name || '').trim();
  const customerPhone = (
    options?.customerPhone ||
    transaction.customer_phone ||
    ''
  ).trim();

  const itemLines =
    transaction.items && transaction.items.length > 0
      ? transaction.items.map((it) => {
          const variantParts = [
            it.selectedFashionSize,
            it.selectedFashionColor,
            it.selectedUnit && it.selectedUnit !== it.product.unit
              ? it.selectedUnit
              : null,
          ].filter(Boolean);
          const variantSuffix =
            variantParts.length > 0 ? ` (${variantParts.join(' • ')})` : '';
          const effUnit = Math.max(
            0,
            (it.product.sell_price || 0) - (it.itemDiscount || 0)
          );
          const subtotal =
            typeof it.subtotal === 'number'
              ? it.subtotal
              : Math.round(effUnit * it.quantity);
          const freeTag =
            (it.freeBonusQty || 0) > 0 ? ` [+Gratis ${it.freeBonusQty}]` : '';
          return `• ${it.product.name}${variantSuffix} — ${it.quantity} x ${formatRupiah(effUnit)} = ${formatRupiah(subtotal)}${freeTag}`;
        })
      : transaction.items_summary
      ? [`• ${transaction.items_summary}`]
      : ['• Item transaksi'];

  const subtotalVal = Number(transaction.subtotal ?? transaction.total_amount ?? 0);
  const discountVal = Number(transaction.discount || 0);
  const grandTotalVal = Number(transaction.total_amount || 0);
  const txExtras = transaction as Sale & {
    tax?: number;
    tax_amount?: number;
    ppn_amount?: number;
  };
  const inferredTax = Math.max(0, grandTotalVal - Math.max(0, subtotalVal - discountVal));
  const taxVal = Number(txExtras.tax ?? txExtras.tax_amount ?? txExtras.ppn_amount ?? inferredTax);
  const paidVal = Number(transaction.amount_paid || 0);
  const changeVal = Number(transaction.change_amount || 0);
  const isVoided =
    String(transaction.status || '').toUpperCase() === 'VOID' ||
    String(transaction.status || '').toUpperCase() === 'CANCELLED';

  const footerNote = (
    companyProfile?.footerNote ||
    'Terima kasih atas kunjungan & kepercayaan Anda. Barang yang sudah dibeli sesuai ketentuan toko.'
  ).trim();

  const lines: string[] = [
    `*${storeName.toUpperCase()}*`,
    ...(companyProfile?.headerNote ? [`_${companyProfile.headerNote.trim()}_`] : []),
    ...(storeAddress ? [storeAddress] : []),
    ...(storeContact ? [storeContact] : []),
    ...(isVoided ? ['*STATUS: TRANSAKSI DIBATALKAN (VOID)*'] : []),
    '================================',
    `No. Nota  : ${receiptNo}`,
    `Tanggal   : ${dateStr}`,
    `Kasir     : ${cashierName}`,
    ...(customerName
      ? [`Pelanggan : ${customerName}${customerPhone ? ` (${customerPhone})` : ''}`]
      : customerPhone
      ? [`Pelanggan : ${customerPhone}`]
      : []),
    '--------------------------------',
    '*RINCIAN BELANJA:*',
    ...itemLines,
    '--------------------------------',
    `Subtotal  : ${formatRupiah(subtotalVal)}`,
    ...(discountVal > 0 ? [`Diskon    : -${formatRupiah(discountVal)}`] : []),
    ...(taxVal > 0 ? [`Pajak/PPN : ${formatRupiah(taxVal)}`] : []),
    `*GRAND TOTAL : ${formatRupiah(grandTotalVal)}*`,
    '--------------------------------',
    `Metode Bayar  : ${resolvePaymentMethodLabel(transaction.payment_method)}`,
    ...(paidVal > 0 ? [`Tunai/Dibayar : ${formatRupiah(paidVal)}`] : []),
    ...(changeVal > 0 ? [`Kembalian     : ${formatRupiah(changeVal)}`] : []),
    '================================',
    footerNote,
  ];

  return lines.join('\n');
}

/**
 * Computes a complete Shift Z-Report summary from CashierShift, sales list, and audit logs.
 */
export function buildShiftZReportSummary(params: {
  shift: Partial<CashierShift>;
  sales: Sale[];
  auditLogs?: Array<{ action?: string; details?: string; timestamp?: string; user?: string }>;
  actualCashOverride?: number;
  closingNotesOverride?: string;
  supervisorName?: string;
}): ShiftZReportSummary {
  const { shift, sales, auditLogs = [], actualCashOverride, closingNotesOverride, supervisorName } = params;

  const shiftStartMs = shift.startTime ? new Date(shift.startTime).getTime() : 0;
  const shiftEndIso = shift.endTime || shift.closedAt || new Date().toISOString();
  const shiftEndMs = new Date(shiftEndIso).getTime();
  const shiftStation = String(shift.stationCode || shift.terminalId || '').toUpperCase();

  // Filter sales belonging to this shift (by shiftId or time window + station)
  const shiftSales = (sales || []).filter((s) => {
    if (shift.id && s.shift_id && s.shift_id === shift.id) return true;
    const ts = new Date(s.created_at || s.date).getTime();
    if (Number.isNaN(ts)) return false;
    if (shiftStartMs > 0 && ts < shiftStartMs - 60_000) return false;
    if (shiftEndMs > 0 && ts > shiftEndMs + 120_000) return false;
    if (shiftStation) {
      const saleStation = String(s.stationCode || s.terminalId || '').toUpperCase();
      if (saleStation && saleStation !== shiftStation) return false;
    }
    return true;
  });

  let successReceiptCount = 0;
  let voidReceiptCount = 0;
  let totalItemsSold = 0;
  let cashSales = 0;
  let qrisSales = 0;
  let transferSales = 0;
  let tempoSales = 0;
  let otherNonCashSales = 0;

  shiftSales.forEach((s) => {
    const statusUpper = String(s.status || '').toUpperCase();
    if (statusUpper === 'VOID' || statusUpper === 'CANCELLED') {
      voidReceiptCount += 1;
      return;
    }

    successReceiptCount += 1;
    const itemQty = (s.items || []).reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
    totalItemsSold += itemQty > 0 ? itemQty : 1;

    const total = Number(s.total_amount || 0);
    const methodUpper = String(s.payment_method || 'CASH').toUpperCase();

    const isSplit =
      methodUpper.includes('SPLIT') ||
      ((Number(s.splitCashAmount) || 0) > 0 && (Number(s.splitNonCashAmount) || 0) > 0);

    if (isSplit) {
      const cashPart = Number(s.splitCashAmount || 0);
      const nonCashPart = Number(s.splitNonCashAmount || Math.max(0, total - cashPart));
      const ch = String(s.splitNonCashMethod || '').toUpperCase();
      cashSales += cashPart;
      if (ch.includes('QRIS')) qrisSales += nonCashPart;
      else if (ch.includes('TRANSFER') || ch.includes('BANK')) transferSales += nonCashPart;
      else otherNonCashSales += nonCashPart;
    } else if (methodUpper.includes('TEMPO') || methodUpper.includes('KASBON') || methodUpper.includes('PIUTANG')) {
      tempoSales += total;
    } else if (methodUpper.includes('QRIS')) {
      qrisSales += total;
    } else if (methodUpper.includes('TRANSFER') || methodUpper.includes('BANK') || methodUpper.includes('DEBIT') || methodUpper.includes('CREDIT')) {
      transferSales += total;
    } else if (methodUpper === 'CASH' || methodUpper === 'TUNAI') {
      cashSales += total;
    } else {
      otherNonCashSales += total;
    }
  });

  // Fallback to shift aggregate counters when detailed sales array wasn't linked
  if (successReceiptCount === 0 && (shift.totalTransactionsCount || 0) > 0) {
    successReceiptCount = Number(shift.totalTransactionsCount || 0);
    cashSales = Number(shift.totalCashSales || 0);
    otherNonCashSales = Number(shift.totalNonCashSales || 0);
  }

  const totalRevenue =
    cashSales + qrisSales + transferSales + tempoSales + otherNonCashSales ||
    Number(shift.totalCashSales || 0) + Number(shift.totalNonCashSales || 0);

  const openingCash = Number(shift.initialCash || 0);
  const pettyCashExpenses = Number(shift.totalExpenses || 0);
  const cashReturns = Number(shift.totalSalesReturnCash || 0);
  const expectedCash = Number(
    shift.expectedCashInDrawer ?? openingCash + cashSales - pettyCashExpenses
  );
  const actualCash =
    typeof actualCashOverride === 'number'
      ? actualCashOverride
      : Number(shift.actualCashInDrawer ?? expectedCash);
  const cashVariance = actualCash - expectedCash;

  // Extract Supervisor Authorization audit notes during this shift window
  const supervisorAuthNotes = (auditLogs || [])
    .filter((log) => {
      const actionStr = String(log.action || '').toUpperCase();
      const detailsStr = String(log.details || '').toUpperCase();
      const isSupEvent =
        actionStr.includes('SUPERVISOR_') ||
        detailsStr.includes('OTORISASI SUPERVISOR') ||
        actionStr.includes('VOID');
      if (!isSupEvent) return false;
      if (!log.timestamp || shiftStartMs <= 0) return true;
      const logMs = new Date(log.timestamp).getTime();
      return !Number.isNaN(logMs) && logMs >= shiftStartMs - 60_000;
    })
    .slice(0, 5)
    .map((log) => log.details || log.action || 'Otorisasi Supervisor');

  return {
    shiftId: shift.id || `SHIFT-${Date.now()}`,
    stationCode: shift.stationCode || shift.terminalId || 'POS-01',
    terminalName: shift.terminalName || shift.stationCode || 'Kasir POS 01',
    openedAt: shift.startTime,
    closedAt: shiftEndIso,
    cashierName: shift.cashierName || 'Kasir POS',
    supervisorName,
    successReceiptCount,
    voidReceiptCount,
    totalItemsSold,
    totalRevenue,
    cashSales,
    qrisSales,
    transferSales,
    tempoSales,
    otherNonCashSales,
    openingCash,
    pettyCashExpenses,
    cashReturns,
    expectedCash,
    actualCash,
    cashVariance,
    closingNotes: closingNotesOverride ?? shift.notes,
    supervisorAuthNotes,
  };
}

/**
 * Formats a clean, executive-ready Shift Closing (Z-Report) message for Owner WhatsApp.
 */
export function formatShiftZReportWhatsApp(
  shiftSummary: ShiftZReportSummary,
  companyProfile?: Partial<BusinessEntityProfile> | null
): string {
  const storeName = (
    companyProfile?.name ||
    companyProfile?.businessName ||
    'TOKO UTAMA'
  ).trim();
  const storeAddress = (companyProfile?.address || '').trim();

  const varianceLabel =
    shiftSummary.cashVariance === 0
      ? 'Rp 0 (SEIMBANG / KLOP)'
      : shiftSummary.cashVariance > 0
      ? `+${formatRupiah(shiftSummary.cashVariance)} (LEBIH / SURPLUS)`
      : `-${formatRupiah(Math.abs(shiftSummary.cashVariance))} (KURANG / SHORTAGE)`;

  const lines: string[] = [
    '*LAPORAN TUTUP SHIFT (Z-REPORT)*',
    `*${storeName.toUpperCase()}*`,
    ...(storeAddress ? [storeAddress] : []),
    '================================',
    `ID Shift    : ${shiftSummary.shiftId}`,
    `Loket/POS   : ${shiftSummary.terminalName} (${shiftSummary.stationCode})`,
    `Tutup Shift : ${formatDateTimeId(shiftSummary.closedAt)}`,
    `Kasir       : ${shiftSummary.cashierName}`,
    ...(shiftSummary.supervisorName
      ? [`Supervisor  : ${shiftSummary.supervisorName}`]
      : []),
    '--------------------------------',
    '*RINGKASAN PENJUALAN:*',
    `Nota Sukses : ${shiftSummary.successReceiptCount} Transaksi`,
    `Nota Void   : ${shiftSummary.voidReceiptCount} Transaksi`,
    `Item Terjual: ${shiftSummary.totalItemsSold} Pcs/Unit`,
    `*TOTAL OMZET : ${formatRupiah(shiftSummary.totalRevenue)}*`,
    '--------------------------------',
    '*RINCIAN METODE PEMBAYARAN:*',
    `• Tunai (Cash) : ${formatRupiah(shiftSummary.cashSales)}`,
    `• QRIS         : ${formatRupiah(shiftSummary.qrisSales)}`,
    `• Transfer/EDC : ${formatRupiah(shiftSummary.transferSales + shiftSummary.otherNonCashSales)}`,
    `• Tempo/Piutang: ${formatRupiah(shiftSummary.tempoSales)}`,
    '--------------------------------',
    '*AUDIT LACI KASIR:*',
    `Modal Awal     : ${formatRupiah(shiftSummary.openingCash)}`,
    ...(shiftSummary.pettyCashExpenses > 0
      ? [`Kas Keluar     : -${formatRupiah(shiftSummary.pettyCashExpenses)}`]
      : []),
    ...(shiftSummary.cashReturns > 0
      ? [`Retur Tunai    : -${formatRupiah(shiftSummary.cashReturns)}`]
      : []),
    `Kas Seharusnya : ${formatRupiah(shiftSummary.expectedCash)}`,
    `Kas Fisik Laci : ${formatRupiah(shiftSummary.actualCash)}`,
    `*Selisih Kas   : ${varianceLabel}*`,
    '--------------------------------',
    '*CATATAN & OTORISASI SUPERVISOR:*',
    ...(shiftSummary.supervisorAuthNotes && shiftSummary.supervisorAuthNotes.length > 0
      ? shiftSummary.supervisorAuthNotes.map((note) => `• ${note}`)
      : ['• Tidak ada anomali / otorisasi khusus pada shift ini.']),
    ...(shiftSummary.closingNotes ? [`Ket. Kasir: ${shiftSummary.closingNotes}`] : []),
    '================================',
    '_Laporan otomatis dari JacS RetailOS ERP • Sinkronisasi Cloud Aktif_',
  ];

  return lines.join('\n');
}
