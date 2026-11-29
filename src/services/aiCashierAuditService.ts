import {
  BusinessProfile,
  CashierShift,
  Employee,
  Product,
  PromotionProgram,
  Sale,
  SalesReturn,
  VoidItemLog,
} from '../types';
import {
  AI_PROVIDER_CATALOG,
  AiEngineProvider,
  callAiDirect,
} from './geminiByokService';
import {
  enqueueLivePayrollAdjustment,
  HrPayrollAdjustmentRecord,
} from '../utils/fieldChaosEngine';

export type AuditPeriodFilter = 'TODAY' | 'LAST_7_DAYS' | 'THIS_MONTH' | 'ALL_SHIFTS';

export type AnomalyCategory =
  | 'VOID_SUSPICIOUS'
  | 'CASH_VARIANCE'
  | 'DISCOUNT_BELOW_HPP'
  | 'UNUSUAL_PATTERN';

export type AnomalySeverity = 'KRITIS' | 'WASPADA' | 'NORMAL';

export type RiskLevel = 'AMAN' | 'WASPADA' | 'KRITIS';

export interface CashierAnomalyFinding {
  id: string;
  category: AnomalyCategory;
  categoryLabel: string;
  severity: AnomalySeverity;
  timestamp: string;
  cashierId: string;
  cashierName: string;
  terminalName: string;
  referenceId: string;
  title: string;
  description: string;
  potentialLossRp: number;
  payrollDeductibleRp: number;
  likelyCause: 'HUMAN_ERROR' | 'IND_FRAUD' | 'OPERATIONAL';
}

export interface AuditFindingResolution {
  findingId: string;
  status: 'AUDITED';
  managerNote: string;
  auditedBy: string;
  auditedAt: string;
  payrollAdjustmentId?: string;
  payrollDeductedAmount?: number;
  payrollEmployeeName?: string;
}

export interface CashierAuditScanResult {
  period: AuditPeriodFilter;
  scannedAt: string;
  transactionsScanned: number;
  shiftsScanned: number;
  voidsScanned: number;
  returnsScanned: number;
  findings: CashierAnomalyFinding[];
  baselineIntegrityScore: number;
  baselineRiskLevel: RiskLevel;
  totalPotentialLossRp: number;
  suspiciousVoidCount: number;
  belowHppDiscountCount: number;
  significantVarianceCount: number;
  unusualPatternCount: number;
}

export interface AiImplicatedCashier {
  cashierName: string;
  terminalName: string;
  riskSummary: string;
  estimatedLossRp: number;
}

export interface AiManagerialRecommendation {
  priority: 'TINGGI' | 'SEDANG' | 'RENDAH';
  actionTitle: string;
  sopStep: string;
  targetModule: 'POS' | 'FINANCE' | 'HR_PAYROLL' | 'GUDANG';
}

export interface AiFraudInvestigationReport {
  generatedAt: string;
  period: AuditPeriodFilter;
  integrityScore: number;
  riskLevel: RiskLevel;
  rootCauseHypothesis: 'HUMAN_ERROR' | 'FRAUD_INDICATION' | 'MIXED' | 'CLEAN';
  executiveSummary: string;
  implicatedCashiers: AiImplicatedCashier[];
  managerialRecommendations: AiManagerialRecommendation[];
  providerUsed: AiEngineProvider;
  providerDisplayName: string;
  modelUsed: string;
  usedFailover: boolean;
  attemptedProviders: AiEngineProvider[];
  latencyMs: number;
}

const AUDIT_RESOLUTIONS_STORAGE_KEY = 'jacs_ai_cashier_audit_resolutions_v1';

export const PERIOD_FILTER_OPTIONS: { id: AuditPeriodFilter; label: string }[] = [
  { id: 'TODAY', label: 'Hari Ini' },
  { id: 'LAST_7_DAYS', label: '7 Hari Terakhir' },
  { id: 'THIS_MONTH', label: 'Bulan Ini' },
  { id: 'ALL_SHIFTS', label: 'Semua Shift' },
];

export function loadAuditResolutions(): Record<string, AuditFindingResolution> {
  try {
    const raw = localStorage.getItem(AUDIT_RESOLUTIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAuditResolutions(
  map: Record<string, AuditFindingResolution>
): Record<string, AuditFindingResolution> {
  try {
    localStorage.setItem(AUDIT_RESOLUTIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
  return map;
}

export function markFindingAsAudited(params: {
  findingId: string;
  managerNote: string;
  auditedBy: string;
}): Record<string, AuditFindingResolution> {
  const current = loadAuditResolutions();
  const prev = current[params.findingId];
  current[params.findingId] = {
    ...(prev || {}),
    findingId: params.findingId,
    status: 'AUDITED',
    managerNote: params.managerNote.trim() || 'Telah diperiksa dan diverifikasi oleh Manajer.',
    auditedBy: params.auditedBy || 'Manager / Auditor',
    auditedAt: new Date().toISOString(),
  };
  return saveAuditResolutions(current);
}

export function sendCashVarianceToHrPayroll(params: {
  finding: CashierAnomalyFinding;
  employees: Employee[];
  managerNote?: string;
  auditedBy: string;
}): {
  adjustment: HrPayrollAdjustmentRecord;
  resolutions: Record<string, AuditFindingResolution>;
} {
  const { finding, employees, managerNote, auditedBy } = params;
  const amount = Math.max(0, Math.round(finding.payrollDeductibleRp || finding.potentialLossRp));
  if (amount <= 0) {
    throw new Error('Nominal selisih kas yang dapat dipotong bernilai Rp 0.');
  }

  const cashierIdLower = (finding.cashierId || '').toLowerCase();
  const cashierNameLower = (finding.cashierName || '').toLowerCase();

  const matchedEmployee = (employees || []).find(
    (e) =>
      (e.id || '').toLowerCase() === cashierIdLower ||
      (e.name || '').toLowerCase() === cashierNameLower ||
      (cashierNameLower && (e.name || '').toLowerCase().includes(cashierNameLower))
  );

  const employeeName = matchedEmployee?.name || finding.cashierName || 'Kasir POS';
  const employeeId = matchedEmployee?.id || finding.cashierId || undefined;

  const adjustment = enqueueLivePayrollAdjustment({
    employeeId,
    employeeName,
    type: 'CASH_SHORTAGE_DEDUCTION',
    amount,
    referenceId: finding.referenceId,
    reason:
      managerNote?.trim() ||
      `Potongan selisih kas terverifikasi AI Audit (${finding.title} — ${finding.referenceId})`,
  });

  const current = loadAuditResolutions();
  current[finding.id] = {
    findingId: finding.id,
    status: 'AUDITED',
    managerNote:
      managerNote?.trim() ||
      `Selisih kas Rp ${amount.toLocaleString('id-ID')} diteruskan ke Potongan HR Payroll (${employeeName}).`,
    auditedBy: auditedBy || 'Manager / Auditor',
    auditedAt: new Date().toISOString(),
    payrollAdjustmentId: adjustment.id,
    payrollDeductedAmount: amount,
    payrollEmployeeName: employeeName,
  };

  return {
    adjustment,
    resolutions: saveAuditResolutions(current),
  };
}

function isWithinPeriod(rawIso: string | undefined, period: AuditPeriodFilter): boolean {
  if (period === 'ALL_SHIFTS') return true;
  if (!rawIso) return true;
  const d = new Date(rawIso);
  if (Number.isNaN(d.getTime())) return true;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  if (period === 'TODAY') {
    return d.getTime() >= startOfToday;
  }
  if (period === 'LAST_7_DAYS') {
    return d.getTime() >= startOfToday - 6 * 24 * 60 * 60 * 1000;
  }
  if (period === 'THIS_MONTH') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return d.getTime() >= startOfMonth;
  }
  return true;
}

function resolveProductHpp(prod?: Product): number {
  if (!prod) return 0;
  const vals = [prod.cost_price, prod.costPrice, prod.hpp, prod.buy_price];
  for (const v of vals) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  return 0;
}

function formatShortTimestamp(raw?: string): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Deterministic real-time scanner across POS sales, voids, returns, shifts & HPP margins
 * for all 4 critical fraud/error patterns.
 */
export function scanCashierAnomalies(params: {
  period: AuditPeriodFilter;
  transactions: Sale[];
  voidItemLogs: VoidItemLog[];
  salesReturns: SalesReturn[];
  shiftsHistory: CashierShift[];
  products: Product[];
  promotions: PromotionProgram[];
}): CashierAuditScanResult {
  const {
    period,
    transactions,
    voidItemLogs,
    salesReturns,
    shiftsHistory,
    products,
    promotions,
  } = params;

  const filteredTx = (transactions || []).filter((tx) =>
    isWithinPeriod(tx.created_at || tx.date, period)
  );
  const filteredVoids = (voidItemLogs || []).filter((v) =>
    isWithinPeriod(v.timestamp, period)
  );
  const filteredReturns = (salesReturns || []).filter((r) =>
    isWithinPeriod(r.timestamp, period)
  );
  const filteredShifts = (shiftsHistory || []).filter((s) =>
    isWithinPeriod(s.closedAt || s.endTime || s.startTime, period)
  );

  const productMap = new Map<string, Product>();
  for (const p of products || []) {
    if (p.id) productMap.set(p.id, p);
    if (p.sku) productMap.set(p.sku, p);
  }

  const activePromoSkus = new Set<string>();
  for (const pr of promotions || []) {
    if (pr.isActive || pr.status === 'ACTIVE') {
      if (pr.targetProductSku) activePromoSkus.add(pr.targetProductSku);
      if (Array.isArray(pr.applicableSkus)) {
        pr.applicableSkus.forEach((s) => activePromoSkus.add(s));
      }
    }
  }

  const txIdSet = new Set(
    (transactions || []).map((t) => t.transaction_id).filter(Boolean)
  );

  const findings: CashierAnomalyFinding[] = [];

  // ---------------------------------------------------------------------------
  // 1) VOID & PEMBATALAN MENCURIGAKAN (Void frequency, cash pre-pay void, fictitious return)
  // ---------------------------------------------------------------------------
  const voidsByCashier = new Map<string, VoidItemLog[]>();
  for (const v of filteredVoids) {
    const key = v.cashierId || 'Kasir POS';
    const arr = voidsByCashier.get(key) || [];
    arr.push(v);
    voidsByCashier.set(key, arr);
  }

  for (const [cashierId, logs] of voidsByCashier.entries()) {
    const totalVoidRp = logs.reduce(
      (sum, l) => sum + Math.max(0, (Number(l.qty) || 1) * (Number(l.unitPrice) || 0)),
      0
    );
    const isHighFreq = logs.length >= 2 || totalVoidRp >= 50000;
    if (logs.length > 0) {
      const latest = logs[0];
      findings.push({
        id: `VOID-CLUSTER-${cashierId}-${logs.length}-${totalVoidRp}`,
        category: 'VOID_SUSPICIOUS',
        categoryLabel: 'Void & Pembatalan',
        severity: logs.length >= 3 || totalVoidRp >= 150000 ? 'KRITIS' : isHighFreq ? 'WASPADA' : 'NORMAL',
        timestamp: latest.timestamp || new Date().toISOString(),
        cashierId,
        cashierName: cashierId,
        terminalName: 'Terminal POS',
        referenceId: latest.id || `VOID-${logs.length}X`,
        title: `Frekuensi Void Item ${logs.length}x oleh ${cashierId}`,
        description: `Terdeteksi ${logs.length} penghapusan item sebelum settlement dengan total nilai Rp ${totalVoidRp.toLocaleString(
          'id-ID'
        )} (terakhir: ${latest.productName} — "${latest.reason || 'Tanpa alasan'}").`,
        potentialLossRp: isHighFreq ? totalVoidRp : 0,
        payrollDeductibleRp: 0,
        likelyCause: logs.length >= 3 ? 'IND_FRAUD' : 'HUMAN_ERROR',
      });
    }
  }

  // Voided POS transactions (especially cash cancellation right before settlement)
  for (const tx of filteredTx) {
    const statusUpper = String(tx.status || '').toUpperCase();
    if (statusUpper === 'VOID' || statusUpper === 'CANCELLED') {
      const isCash = String(tx.payment_method || '').toUpperCase().includes('CASH') ||
        String(tx.payment_method || '').toUpperCase().includes('TUNAI');
      const amt = Math.round(Number(tx.total_amount) || 0);
      findings.push({
        id: `VOID-TX-${tx.transaction_id}`,
        category: 'VOID_SUSPICIOUS',
        categoryLabel: 'Void & Pembatalan',
        severity: isCash && amt >= 50000 ? 'KRITIS' : 'WASPADA',
        timestamp: tx.created_at || tx.date,
        cashierId: tx.cashier_id || 'KASIR',
        cashierName: tx.cashier_name || tx.cashier_id || 'Kasir POS',
        terminalName: tx.terminal_name || 'POS-01',
        referenceId: tx.transaction_id,
        title: `Pembatalan Transaksi ${isCash ? 'Tunai' : tx.payment_method} (${tx.transaction_id})`,
        description: `Nota senilai Rp ${amt.toLocaleString(
          'id-ID'
        )} dibatalkan pada loket ${tx.terminal_name || 'POS'}. Periksa rekaman CCTV & kecocokan laci tunai.`,
        potentialLossRp: amt,
        payrollDeductibleRp: 0,
        likelyCause: isCash && amt >= 50000 ? 'IND_FRAUD' : 'HUMAN_ERROR',
      });
    }
  }

  // Fictitious / Unmatched Sales Returns
  for (const ret of filteredReturns) {
    const hasValidOriginalTx = Boolean(ret.transactionId && txIdSet.has(ret.transactionId));
    const refundAmt = Math.round(Number(ret.totalRefundAmount) || 0);
    if (!hasValidOriginalTx || refundAmt >= 150000) {
      findings.push({
        id: `RET-ANOM-${ret.id}`,
        category: 'VOID_SUSPICIOUS',
        categoryLabel: 'Void & Pembatalan',
        severity: !hasValidOriginalTx ? 'KRITIS' : 'WASPADA',
        timestamp: ret.timestamp,
        cashierId: ret.cashierId || 'KASIR',
        cashierName: ret.cashierName || ret.cashierId || 'Kasir POS',
        terminalName: ret.terminalName || 'POS-01',
        referenceId: ret.id,
        title: !hasValidOriginalTx
          ? `Indikasi Retur Tanpa Nota Asli (${ret.id})`
          : `Retur Tunai Bernilai Tinggi (${ret.id})`,
        description: !hasValidOriginalTx
          ? `Retur senilai Rp ${refundAmt.toLocaleString(
              'id-ID'
            )} merujuk transaksi "${ret.transactionId || 'KOSONG'}" yang tidak ditemukan di riwayat POS.`
          : `Pengembalian dana Rp ${refundAmt.toLocaleString(
              'id-ID'
            )} (${ret.refundMethod}) oleh ${ret.cashierName}. Verifikasi fisik barang retur & otorisasi supervisor.`,
        potentialLossRp: !hasValidOriginalTx ? refundAmt : 0,
        payrollDeductibleRp: 0,
        likelyCause: !hasValidOriginalTx ? 'IND_FRAUD' : 'OPERATIONAL',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2) SELISIH KAS SHIFT (Cash Variance — Minor Wajar vs Signifikan)
  // ---------------------------------------------------------------------------
  for (const sh of filteredShifts) {
    const expected = Number(sh.expectedCashInDrawer ?? sh.expectedCash ?? 0);
    const actual = Number(sh.actualCashInDrawer ?? sh.actualCash ?? expected);
    const diff =
      typeof sh.difference === 'number' && !Number.isNaN(sh.difference)
        ? Math.round(sh.difference)
        : Math.round(actual - expected);

    if (diff === 0) continue;

    const absDiff = Math.abs(diff);
    const isShortage = diff < 0;
    const isSignificant = absDiff > 10000;
    const severity: AnomalySeverity =
      isShortage && absDiff >= 25000
        ? 'KRITIS'
        : isSignificant
        ? 'WASPADA'
        : 'NORMAL';

    findings.push({
      id: `SHIFT-VAR-${sh.id}`,
      category: 'CASH_VARIANCE',
      categoryLabel: 'Selisih Kas Shift',
      severity,
      timestamp: sh.closedAt || sh.endTime || sh.startTime,
      cashierId: sh.cashierId || 'KASIR',
      cashierName: sh.cashierName || sh.cashierId || 'Kasir POS',
      terminalName: sh.terminalName || sh.terminalId || 'POS-01',
      referenceId: sh.id,
      title: isShortage
        ? isSignificant
          ? `Selisih Kurang Kas Signifikan (-Rp ${absDiff.toLocaleString('id-ID')})`
          : `Selisih Kurang Kas Minor (-Rp ${absDiff.toLocaleString('id-ID')})`
        : `Selisih Lebih / Surplus Kas (+Rp ${absDiff.toLocaleString('id-ID')})`,
      description: `Setoran fisik Rp ${actual.toLocaleString(
        'id-ID'
      )} vs saldo sistem Rp ${expected.toLocaleString('id-ID')} pada ${
        sh.terminalName || 'Terminal POS'
      }. ${
        isSignificant
          ? 'Melebihi ambang batas toleransi Rp 10.000 — wajib investigasi.'
          : 'Masih dalam batas toleransi selisih kembalian minor.'
      }`,
      potentialLossRp: isShortage ? absDiff : 0,
      payrollDeductibleRp: isShortage && isSignificant ? absDiff : 0,
      likelyCause:
        isShortage && absDiff >= 50000
          ? 'IND_FRAUD'
          : isSignificant
          ? 'HUMAN_ERROR'
          : 'OPERATIONAL',
    });
  }

  // ---------------------------------------------------------------------------
  // 3) DISKON & OVERRIDE HARGA TIDAK WAJAR (Di Bawah HPP / Manual Berulang)
  // ---------------------------------------------------------------------------
  const manualDiscountCountByCashier = new Map<string, { count: number; totalDisc: number; lastTx: Sale }>();

  for (const tx of filteredTx) {
    const statusUpper = String(tx.status || '').toUpperCase();
    if (statusUpper === 'VOID' || statusUpper === 'CANCELLED') continue;

    const subtotal = Number(tx.subtotal) || Number(tx.total_amount) || 0;
    const discount = Number(tx.discount) || 0;

    // Item-level HPP violation check
    if (Array.isArray(tx.items) && tx.items.length > 0) {
      let totalTxHpp = 0;
      let hasNonPromoItem = false;
      for (const item of tx.items) {
        const prod =
          productMap.get(item.product?.id) ||
          (item.product?.sku ? productMap.get(item.product.sku) : undefined) ||
          item.product;
        const hpp = resolveProductHpp(prod);
        const qty = Number(item.quantity) || 1;
        totalTxHpp += hpp * qty;
        if (prod?.id && !activePromoSkus.has(prod.id) && (!prod.sku || !activePromoSkus.has(prod.sku))) {
          hasNonPromoItem = true;
        }
      }

      const netPaid = Math.round(Number(tx.total_amount) || 0);
      if (totalTxHpp > 0 && netPaid > 0 && netPaid < totalTxHpp) {
        const lossRp = Math.round(totalTxHpp - netPaid);
        findings.push({
          id: `BELOW-HPP-${tx.transaction_id}`,
          category: 'DISCOUNT_BELOW_HPP',
          categoryLabel: 'Diskon Di Bawah HPP',
          severity: 'KRITIS',
          timestamp: tx.created_at || tx.date,
          cashierId: tx.cashier_id || 'KASIR',
          cashierName: tx.cashier_name || tx.cashier_id || 'Kasir POS',
          terminalName: tx.terminal_name || 'POS-01',
          referenceId: tx.transaction_id,
          title: `Penjualan Di Bawah HPP / Rugi Modal (-Rp ${lossRp.toLocaleString('id-ID')})`,
          description: `Transaksi ${tx.transaction_id} dibayar Rp ${netPaid.toLocaleString(
            'id-ID'
          )} dengan diskon Rp ${discount.toLocaleString(
            'id-ID'
          )}, lebih rendah dari total HPP barang Rp ${totalTxHpp.toLocaleString('id-ID')}${
            hasNonPromoItem ? ' (di luar program promo resmi).' : '.'
          }`,
          potentialLossRp: lossRp,
          payrollDeductibleRp: 0,
          likelyCause: discount > 0 ? 'IND_FRAUD' : 'HUMAN_ERROR',
        });
      }
    }

    // Track large manual discount (> 15% subtotal) per cashier
    if (subtotal > 0 && discount / subtotal >= 0.15) {
      const cKey = tx.cashier_name || tx.cashier_id || 'Kasir POS';
      const entry = manualDiscountCountByCashier.get(cKey) || {
        count: 0,
        totalDisc: 0,
        lastTx: tx,
      };
      entry.count += 1;
      entry.totalDisc += discount;
      entry.lastTx = tx;
      manualDiscountCountByCashier.set(cKey, entry);
    }
  }

  for (const [cashierName, info] of manualDiscountCountByCashier.entries()) {
    if (info.count >= 2) {
      findings.push({
        id: `DISC-REPEAT-${cashierName}-${info.count}`,
        category: 'DISCOUNT_BELOW_HPP',
        categoryLabel: 'Diskon Manual Berulang',
        severity: info.count >= 4 ? 'KRITIS' : 'WASPADA',
        timestamp: info.lastTx.created_at || info.lastTx.date,
        cashierId: info.lastTx.cashier_id || cashierName,
        cashierName,
        terminalName: info.lastTx.terminal_name || 'POS-01',
        referenceId: info.lastTx.transaction_id,
        title: `Pemberian Diskon Besar Berulang (${info.count}x Transaksi)`,
        description: `${cashierName} memberikan diskon >=15% sebanyak ${info.count} kali dengan akumulasi potongan Rp ${Math.round(
          info.totalDisc
        ).toLocaleString('id-ID')}. Verifikasi bukti promo atau kupon pelanggan.`,
        potentialLossRp: Math.round(info.totalDisc * 0.3),
        payrollDeductibleRp: 0,
        likelyCause: info.count >= 4 ? 'IND_FRAUD' : 'OPERATIONAL',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 4) POLA TRANSAKSI TIDAK LAZIM (Off-hours, Split cash transactions, Unconfirmed QRIS)
  // ---------------------------------------------------------------------------
  const validTxsSorted = [...filteredTx]
    .filter((t) => {
      const st = String(t.status || '').toUpperCase();
      return st !== 'VOID' && st !== 'CANCELLED';
    })
    .sort(
      (a, b) =>
        new Date(a.created_at || a.date).getTime() - new Date(b.created_at || b.date).getTime()
    );

  // 4a. Off-hours transactions (outside 06:00 - 22:59)
  for (const tx of validTxsSorted) {
    const dt = new Date(tx.created_at || tx.date);
    if (!Number.isNaN(dt.getTime())) {
      const hr = dt.getHours();
      if (hr < 6 || hr >= 23) {
        const amt = Math.round(Number(tx.total_amount) || 0);
        findings.push({
          id: `OFFHOUR-${tx.transaction_id}`,
          category: 'UNUSUAL_PATTERN',
          categoryLabel: 'Pola Tidak Lazim',
          severity: 'WASPADA',
          timestamp: tx.created_at || tx.date,
          cashierId: tx.cashier_id || 'KASIR',
          cashierName: tx.cashier_name || tx.cashier_id || 'Kasir POS',
          terminalName: tx.terminal_name || 'POS-01',
          referenceId: tx.transaction_id,
          title: `Transaksi Di Luar Jam Operasional (${String(hr).padStart(2, '0')}:${String(
            dt.getMinutes()
          ).padStart(2, '0')})`,
          description: `Nota ${tx.transaction_id} senilai Rp ${amt.toLocaleString(
            'id-ID'
          )} (${tx.payment_method}) diproses di luar jam buka standar toko (06:00–23:00).`,
          potentialLossRp: 0,
          payrollDeductibleRp: 0,
          likelyCause: 'OPERATIONAL',
        });
      }
    }

    // 4c. QRIS / Transfer without valid confirmation
    const pmUpper = String(tx.payment_method || '').toUpperCase();
    const isDigital =
      pmUpper.includes('QRIS') || pmUpper.includes('TRANSFER') || pmUpper.includes('EWALLET');
    const stUpper = String(tx.status || '').toUpperCase();
    if (isDigital && (stUpper === 'PENDING' || (typeof tx.amount_paid === 'number' && tx.amount_paid === 0 && tx.total_amount > 0))) {
      const amt = Math.round(Number(tx.total_amount) || 0);
      findings.push({
        id: `QRIS-UNCONF-${tx.transaction_id}`,
        category: 'UNUSUAL_PATTERN',
        categoryLabel: 'Pola Tidak Lazim',
        severity: 'KRITIS',
        timestamp: tx.created_at || tx.date,
        cashierId: tx.cashier_id || 'KASIR',
        cashierName: tx.cashier_name || tx.cashier_id || 'Kasir POS',
        terminalName: tx.terminal_name || 'POS-01',
        referenceId: tx.transaction_id,
        title: `Pembayaran ${tx.payment_method} Tanpa Konfirmasi Lunas`,
        description: `Transaksi ${tx.transaction_id} senilai Rp ${amt.toLocaleString(
          'id-ID'
        )} berstatus "${tx.status}" / nominal terima Rp 0. Cek mutasi rekening merchant.`,
        potentialLossRp: amt,
        payrollDeductibleRp: 0,
        likelyCause: 'IND_FRAUD',
      });
    }
  }

  // 4b. Split cash transactions (3+ small cash sales < Rp 50.000 within 5 mins by same cashier)
  const smallCashByCashier = new Map<string, Sale[]>();
  for (const tx of validTxsSorted) {
    const pmUpper = String(tx.payment_method || '').toUpperCase();
    const isCash = pmUpper.includes('CASH') || pmUpper.includes('TUNAI');
    const amt = Number(tx.total_amount) || 0;
    if (isCash && amt > 0 && amt < 50000) {
      const key = tx.cashier_name || tx.cashier_id || 'Kasir POS';
      const arr = smallCashByCashier.get(key) || [];
      arr.push(tx);
      smallCashByCashier.set(key, arr);
    }
  }

  for (const [cashierName, txs] of smallCashByCashier.entries()) {
    if (txs.length < 3) continue;
    for (let i = 0; i <= txs.length - 3; i += 1) {
      const t0 = new Date(txs[i].created_at || txs[i].date).getTime();
      const t2 = new Date(txs[i + 2].created_at || txs[i + 2].date).getTime();
      if (Number.isFinite(t0) && Number.isFinite(t2) && t2 - t0 <= 5 * 60 * 1000) {
        const clusterTotal = txs
          .slice(i, i + 3)
          .reduce((s, x) => s + (Number(x.total_amount) || 0), 0);
        findings.push({
          id: `SPLIT-TX-${cashierName}-${txs[i].transaction_id}`,
          category: 'UNUSUAL_PATTERN',
          categoryLabel: 'Pola Tidak Lazim',
          severity: 'WASPADA',
          timestamp: txs[i + 2].created_at || txs[i + 2].date,
          cashierId: txs[i].cashier_id || cashierName,
          cashierName,
          terminalName: txs[i].terminal_name || 'POS-01',
          referenceId: `${txs[i].transaction_id}..${txs[i + 2].transaction_id}`,
          title: `Indikasi Split Transaction Tunai (3 Nota Beruntun < 5 Menit)`,
          description: `${cashierName} mencatat 3 transaksi tunai bernilai kecil beruntun dalam <= 5 menit (total Rp ${Math.round(
            clusterTotal
          ).toLocaleString('id-ID')}). Periksa potensi pecah struk untuk menghindari otorisasi.`,
          potentialLossRp: 0,
          payrollDeductibleRp: 0,
          likelyCause: 'IND_FRAUD',
        });
        break;
      }
    }
  }

  // Sort KRITIS first, then WASPADA, then NORMAL, then newest timestamp
  const severityWeight: Record<AnomalySeverity, number> = {
    KRITIS: 3,
    WASPADA: 2,
    NORMAL: 1,
  };
  findings.sort(
    (a, b) =>
      severityWeight[b.severity] - severityWeight[a.severity] ||
      b.potentialLossRp - a.potentialLossRp ||
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const criticalCount = findings.filter((f) => f.severity === 'KRITIS').length;
  const warningCount = findings.filter((f) => f.severity === 'WASPADA').length;
  const penalty = Math.min(82, criticalCount * 14 + warningCount * 6);
  const baselineIntegrityScore = Math.max(15, 100 - penalty);
  const baselineRiskLevel: RiskLevel =
    criticalCount > 0 || baselineIntegrityScore < 70
      ? 'KRITIS'
      : warningCount > 0 || baselineIntegrityScore < 90
      ? 'WASPADA'
      : 'AMAN';

  return {
    period,
    scannedAt: new Date().toISOString(),
    transactionsScanned: filteredTx.length,
    shiftsScanned: filteredShifts.length,
    voidsScanned: filteredVoids.length,
    returnsScanned: filteredReturns.length,
    findings,
    baselineIntegrityScore,
    baselineRiskLevel,
    totalPotentialLossRp: findings.reduce((s, f) => s + f.potentialLossRp, 0),
    suspiciousVoidCount: findings.filter((f) => f.category === 'VOID_SUSPICIOUS').length,
    belowHppDiscountCount: findings.filter((f) => f.category === 'DISCOUNT_BELOW_HPP').length,
    significantVarianceCount: findings.filter(
      (f) => f.category === 'CASH_VARIANCE' && f.severity !== 'NORMAL'
    ).length,
    unusualPatternCount: findings.filter((f) => f.category === 'UNUSUAL_PATTERN').length,
  };
}

function extractJsonObject(rawText: string): any {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(candidate);
}

/**
 * Sends scanned anomaly digest to the active Multi-Provider AI Engine (with Auto-Failover)
 * to generate a deep forensic audit summary, integrity score, and concrete SOP recommendations.
 */
export async function runAiFraudInvestigation(params: {
  scan: CashierAuditScanResult;
  storeName: string;
}): Promise<AiFraudInvestigationReport> {
  const { scan, storeName } = params;
  const periodLabel =
    PERIOD_FILTER_OPTIONS.find((p) => p.id === scan.period)?.label || scan.period;

  const digestPayload = {
    storeName,
    period: periodLabel,
    scope: {
      transactionsScanned: scan.transactionsScanned,
      shiftsScanned: scan.shiftsScanned,
      voidsScanned: scan.voidsScanned,
      returnsScanned: scan.returnsScanned,
    },
    baselineMetrics: {
      baselineIntegrityScore: scan.baselineIntegrityScore,
      totalPotentialLossRp: scan.totalPotentialLossRp,
      suspiciousVoidCount: scan.suspiciousVoidCount,
      belowHppDiscountCount: scan.belowHppDiscountCount,
      significantVarianceCount: scan.significantVarianceCount,
      unusualPatternCount: scan.unusualPatternCount,
    },
    topFindings: scan.findings.slice(0, 15).map((f) => ({
      category: f.category,
      severity: f.severity,
      timestamp: formatShortTimestamp(f.timestamp),
      cashierName: f.cashierName,
      terminalName: f.terminalName,
      referenceId: f.referenceId,
      title: f.title,
      potentialLossRp: f.potentialLossRp,
      payrollDeductibleRp: f.payrollDeductibleRp,
    })),
  };

  const systemPrompt = [
    'Anda adalah Senior Retail Internal Auditor & Anti-Fraud Forensic Specialist untuk jaringan minimarket/supermarket di Indonesia.',
    'Analisis temuan POS, void, retur, selisih kas shift, diskon di bawah HPP, dan pola transaksi secara objektif, tegas, dan akurat dalam Bahasa Indonesia.',
    'Balas HANYA dalam JSON valid sesuai skema tanpa teks pembuka atau penutup.',
  ].join(' ');

  const userPrompt = `Lakukan audit investigasi mendalam untuk entitas "${storeName}" pada periode "${periodLabel}".
Data ringkasan pemindaian sistem:
${JSON.stringify(digestPayload, null, 2)}

Aturan:
1. Berikan integrityScore (0–100) yang selaras dengan tingkat temuan (jika 0 temuan KRITIS dan 0 WASPADA, skor 95–100 dengan riskLevel "AMAN").
2. executiveSummary (2–4 kalimat padat Bahasa Indonesia): sebutkan kasir/loket yang terindikasi (atau konfirmasi bersih jika tidak ada anomali), rentang waktu kejadian, total potensi kerugian rupiah, serta dugaan akar masalah (human error vs indikasi fraud).
3. Berikan 3–4 managerialRecommendations yang konkret dan operasional (misal wajib PIN Supervisor void > Rp50.000, pemotongan kasbon/selisih kas otomatis ke HR Payroll, atau stock opname mendadak).

Kembalikan JSON persis dengan struktur:
{
  "integrityScore": number,
  "riskLevel": "AMAN" | "WASPADA" | "KRITIS",
  "rootCauseHypothesis": "HUMAN_ERROR" | "FRAUD_INDICATION" | "MIXED" | "CLEAN",
  "executiveSummary": "string",
  "implicatedCashiers": [
    {
      "cashierName": "string",
      "terminalName": "string",
      "riskSummary": "string",
      "estimatedLossRp": number
    }
  ],
  "managerialRecommendations": [
    {
      "priority": "TINGGI" | "SEDANG" | "RENDAH",
      "actionTitle": "string",
      "sopStep": "string",
      "targetModule": "POS" | "FINANCE" | "HR_PAYROLL" | "GUDANG"
    }
  ]
}`;

  const aiRes = await callAiDirect({
    systemPrompt,
    userPrompt,
    responseMimeType: 'application/json',
    responseJsonObject: true,
    maxTokens: 1800,
  });

  if (!aiRes.ok || !aiRes.text) {
    const attemptedText =
      aiRes.attemptedProviders && aiRes.attemptedProviders.length > 0
        ? ` (Provider dicoba: ${aiRes.attemptedProviders
            .map((p) => AI_PROVIDER_CATALOG[p].shortName)
            .join(' → ')})`
        : '';
    throw new Error(
      `${aiRes.error || 'AI Engine tidak merespons.'}${attemptedText} Periksa konfigurasi API Key di SuperAdmin → AI & Smart Tools.`
    );
  }

  let parsed: any;
  try {
    parsed = extractJsonObject(aiRes.text);
  } catch {
    throw new Error(
      `Respon dari ${AI_PROVIDER_CATALOG[aiRes.providerUsed].shortName} tidak berformat JSON valid. Silakan jalankan audit ulang.`
    );
  }

  const rawScore = Number(parsed?.integrityScore);
  const integrityScore = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : scan.baselineIntegrityScore;

  const rawRisk = String(parsed?.riskLevel || '').toUpperCase();
  const riskLevel: RiskLevel =
    rawRisk === 'KRITIS' || rawRisk === 'WASPADA' || rawRisk === 'AMAN'
      ? (rawRisk as RiskLevel)
      : scan.baselineRiskLevel;

  const rawCause = String(parsed?.rootCauseHypothesis || '').toUpperCase();
  const rootCauseHypothesis: AiFraudInvestigationReport['rootCauseHypothesis'] =
    rawCause === 'HUMAN_ERROR' ||
    rawCause === 'FRAUD_INDICATION' ||
    rawCause === 'MIXED' ||
    rawCause === 'CLEAN'
      ? (rawCause as AiFraudInvestigationReport['rootCauseHypothesis'])
      : scan.findings.length === 0
      ? 'CLEAN'
      : 'MIXED';

  const implicatedCashiers: AiImplicatedCashier[] = Array.isArray(parsed?.implicatedCashiers)
    ? parsed.implicatedCashiers.slice(0, 6).map((c: any) => ({
        cashierName: String(c?.cashierName || 'Kasir POS'),
        terminalName: String(c?.terminalName || 'POS'),
        riskSummary: String(c?.riskSummary || 'Perlu verifikasi supervisor'),
        estimatedLossRp: Math.max(0, Math.round(Number(c?.estimatedLossRp) || 0)),
      }))
    : [];

  const managerialRecommendations: AiManagerialRecommendation[] = Array.isArray(
    parsed?.managerialRecommendations
  )
    ? parsed.managerialRecommendations.slice(0, 5).map((r: any) => {
        const pr = String(r?.priority || 'SEDANG').toUpperCase();
        const mod = String(r?.targetModule || 'POS').toUpperCase();
        return {
          priority: pr === 'TINGGI' || pr === 'RENDAH' ? (pr as 'TINGGI' | 'RENDAH') : 'SEDANG',
          actionTitle: String(r?.actionTitle || 'Tindak Lanjut SOP Audit'),
          sopStep: String(r?.sopStep || ''),
          targetModule:
            mod === 'FINANCE' || mod === 'HR_PAYROLL' || mod === 'GUDANG'
              ? (mod as 'FINANCE' | 'HR_PAYROLL' | 'GUDANG')
              : 'POS',
        };
      })
    : [];

  return {
    generatedAt: new Date().toISOString(),
    period: scan.period,
    integrityScore,
    riskLevel,
    rootCauseHypothesis,
    executiveSummary:
      String(parsed?.executiveSummary || '').trim() ||
      `Audit periode ${periodLabel} memindai ${scan.transactionsScanned} transaksi dan ${scan.shiftsScanned} shift dengan skor integritas ${integrityScore}%.`,
    implicatedCashiers,
    managerialRecommendations,
    providerUsed: aiRes.providerUsed,
    providerDisplayName: AI_PROVIDER_CATALOG[aiRes.providerUsed].shortName,
    modelUsed: aiRes.modelUsed,
    usedFailover: Boolean(aiRes.usedFailover),
    attemptedProviders: aiRes.attemptedProviders || [aiRes.providerUsed],
    latencyMs: aiRes.latencyMs,
  };
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCashierAuditCsv(params: {
  scan: CashierAuditScanResult;
  aiReport: AiFraudInvestigationReport | null;
  resolutions: Record<string, AuditFindingResolution>;
  businessProfile?: BusinessProfile | null;
}): void {
  const { scan, aiReport, resolutions, businessProfile } = params;
  const bizName = businessProfile?.name || 'JacS RetailOS Enterprise';
  const legalSubtitle = businessProfile?.businessName || businessProfile?.category || bizName;
  const nibNpwp = [
    businessProfile?.nib ? `NIB: ${businessProfile.nib}` : '',
    businessProfile?.npwp ? `NPWP: ${businessProfile.npwp}` : '',
    businessProfile?.licenseNumber ? `Izin: ${businessProfile.licenseNumber}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const letterheadRows = [
    ['LAPORAN RESMI AUDIT ANOMALI KASIR & ANTI-FRAUD'],
    ['Entitas Bisnis', bizName, 'Kategori / Usaha', legalSubtitle],
    ['Alamat', businessProfile?.address || '-', 'Legalitas', nibNpwp || '-'],
    [
      'Periode Audit',
      PERIOD_FILTER_OPTIONS.find((p) => p.id === scan.period)?.label || scan.period,
      'Skor Integritas',
      `${aiReport?.integrityScore ?? scan.baselineIntegrityScore}% (${
        aiReport?.riskLevel ?? scan.baselineRiskLevel
      })`,
    ],
    [
      'Total Potensi Selisih',
      scan.totalPotentialLossRp,
      'Void Mencurigakan',
      scan.suspiciousVoidCount,
      'Diskon < HPP',
      scan.belowHppDiscountCount,
    ],
    [],
  ];

  const headers = [
    'ID_Temuan',
    'Waktu',
    'Severity',
    'Kategori',
    'Kasir',
    'Terminal',
    'Referensi',
    'Judul_Temuan',
    'Rincian',
    'Potensi_Selisih_Rp',
    'Status_Audit',
    'Catatan_Manajer',
    'Potongan_HR_Payroll',
  ];

  const rows = scan.findings.map((f) => {
    const res = resolutions[f.id];
    return [
      f.id,
      formatShortTimestamp(f.timestamp),
      f.severity,
      f.categoryLabel,
      f.cashierName,
      f.terminalName,
      f.referenceId,
      f.title,
      f.description,
      f.potentialLossRp,
      res?.status === 'AUDITED' ? 'SUDAH DIAUDIT' : 'BELUM DIAUDIT',
      res?.managerNote || '-',
      res?.payrollAdjustmentId
        ? `${res.payrollAdjustmentId} (Rp ${(res.payrollDeductedAmount || 0).toLocaleString('id-ID')})`
        : '-',
    ];
  });

  const csvLines = [
    ...letterheadRows.map((r) => r.map(escapeCsvCell).join(',')),
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `laporan-audit-anti-fraud-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Prints an official Audit Report (PDF via browser print dialog) with Business Entity Letterhead
 * using an isolated hidden iframe (zero window.open popups).
 */
export function printCashierAuditPdf(params: {
  scan: CashierAuditScanResult;
  aiReport: AiFraudInvestigationReport | null;
  resolutions: Record<string, AuditFindingResolution>;
  businessProfile?: BusinessProfile | null;
}): void {
  const { scan, aiReport, resolutions, businessProfile } = params;
  if (typeof document === 'undefined') return;

  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const bizName = businessProfile?.name || 'JacS RetailOS Enterprise';
  const legalSubtitle = businessProfile?.businessName || businessProfile?.category || bizName;
  const address = businessProfile?.address || 'Alamat Operasional Toko';
  const contact = [businessProfile?.phone, businessProfile?.email].filter(Boolean).join(' · ');
  const legalIds = [
    businessProfile?.nib ? `NIB: ${businessProfile.nib}` : '',
    businessProfile?.npwp ? `NPWP: ${businessProfile.npwp}` : '',
    businessProfile?.licenseNumber ? `Izin: ${businessProfile.licenseNumber}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const score = aiReport?.integrityScore ?? scan.baselineIntegrityScore;
  const risk = aiReport?.riskLevel ?? scan.baselineRiskLevel;
  const periodLabel =
    PERIOD_FILTER_OPTIONS.find((p) => p.id === scan.period)?.label || scan.period;

  const rowsHtml =
    scan.findings.length === 0
      ? `<tr><td colspan="7" style="text-align:center;padding:14px;color:#475569;">Tidak ditemukan anomali kasir pada periode ini.</td></tr>`
      : scan.findings
          .map((f) => {
            const res = resolutions[f.id];
            const sevColor =
              f.severity === 'KRITIS'
                ? '#b91c1c'
                : f.severity === 'WASPADA'
                ? '#b45309'
                : '#047857';
            return `<tr>
              <td style="font-family:monospace;white-space:nowrap;">${esc(formatShortTimestamp(f.timestamp))}</td>
              <td style="font-weight:700;color:${sevColor};">${esc(f.severity)}</td>
              <td>${esc(f.categoryLabel)}</td>
              <td><strong>${esc(f.cashierName)}</strong><br/><span style="color:#64748b;font-size:10px;">${esc(f.terminalName)}</span></td>
              <td><strong>${esc(f.title)}</strong><br/><span style="color:#475569;font-size:10px;">${esc(f.description)}</span></td>
              <td style="text-align:right;font-family:monospace;white-space:nowrap;">Rp ${f.potentialLossRp.toLocaleString('id-ID')}</td>
              <td>${
                res?.status === 'AUDITED'
                  ? `<strong style="color:#047857;">SELESAI</strong><br/><span style="font-size:10px;">${esc(res.managerNote)}</span>`
                  : '<span style="color:#b45309;">BELUM DIAUDIT</span>'
              }</td>
            </tr>`;
          })
          .join('');

  const recsHtml = aiReport?.managerialRecommendations?.length
    ? `<div class="section">
        <h3>Rekomendasi Tindakan Manajerial &amp; SOP (AI Audit)</h3>
        <ul>${aiReport.managerialRecommendations
          .map(
            (r) =>
              `<li><strong>[${esc(r.priority)} · ${esc(r.targetModule)}] ${esc(
                r.actionTitle
              )}:</strong> ${esc(r.sopStep)}</li>`
          )
          .join('')}</ul>
      </div>`
    : '';

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Audit Anti-Fraud — ${esc(bizName)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
    body { margin: 0; color: #0f172a; font-size: 11px; line-height: 1.45; }
    .letterhead { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
    .lh-left h1 { margin: 0; font-size: 17px; letter-spacing: 0.02em; text-transform: uppercase; }
    .lh-left p { margin: 2px 0 0; color: #475569; font-size: 10px; }
    .lh-right { text-align: right; font-size: 10px; color: #334155; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; }
    .kpi-label { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi-val { font-size: 16px; font-weight: 800; font-family: monospace; margin-top: 2px; }
    .section { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px; background: #f8fafc; }
    .section h3 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; }
    .section ul { margin: 0; padding-left: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 7px; text-align: left; vertical-align: top; }
    th { background: #0f172a; color: #ffffff; font-size: 10px; text-transform: uppercase; }
    .sig { margin-top: 22px; display: flex; justify-content: space-between; font-size: 10px; }
    .sig-box { width: 210px; text-align: center; }
    .sig-line { border-bottom: 1px solid #0f172a; height: 42px; margin-bottom: 4px; }
  </style>
</head>
<body>
  <div class="letterhead">
    <div class="lh-left">
      <h1>${esc(bizName)}</h1>
      <p>${esc(legalSubtitle)} ${legalIds ? `· ${esc(legalIds)}` : ''}</p>
      <p>${esc(address)} ${contact ? `· ${esc(contact)}` : ''}</p>
    </div>
    <div class="lh-right">
      <strong>LAPORAN AUDIT ANOMALI KASIR &amp; ANTI-FRAUD</strong><br/>
      Periode: ${esc(periodLabel)}<br/>
      Dicetak: ${esc(new Date().toLocaleString('id-ID'))}
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi"><div class="kpi-label">Skor Integritas Kasir</div><div class="kpi-val">${score}% (${esc(risk)})</div></div>
    <div class="kpi"><div class="kpi-label">Total Potensi Selisih</div><div class="kpi-val">Rp ${scan.totalPotentialLossRp.toLocaleString('id-ID')}</div></div>
    <div class="kpi"><div class="kpi-label">Void Mencurigakan</div><div class="kpi-val">${scan.suspiciousVoidCount} Kasus</div></div>
    <div class="kpi"><div class="kpi-label">Diskon Di Bawah HPP</div><div class="kpi-val">${scan.belowHppDiscountCount} Kasus</div></div>
  </div>

  ${
    aiReport
      ? `<div class="section">
          <h3>Ringkasan Investigasi AI (${esc(aiReport.providerDisplayName)} · ${esc(aiReport.modelUsed)})</h3>
          <p style="margin:0;">${esc(aiReport.executiveSummary)}</p>
        </div>`
      : ''
  }
  ${recsHtml}

  <table>
    <thead>
      <tr>
        <th>Waktu</th>
        <th>Severity</th>
        <th>Kategori</th>
        <th>Kasir / Loket</th>
        <th>Temuan &amp; Rincian</th>
        <th style="text-align:right;">Potensi Selisih</th>
        <th>Status Audit</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="sig">
    <div class="sig-box"><div class="sig-line"></div>Internal Auditor / Finance</div>
    <div class="sig-box"><div class="sig-line"></div>Store Manager / Pimpinan</div>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1000);
    }
  }, 250);
}
