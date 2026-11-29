/**
 * Field Chaos & Cross-Module ERP Logic Engine
 * ---------------------------------------------------------------------------
 * 1. Pure business rule evaluators shared across POS, Purchasing, Warehouse,
 *    Finance, and HR Payroll (without interfering with Non-Blocking Stock 0).
 * 2. Strictly isolated in-memory JSON Chaos Test Runner for SuperAdmin
 *    "Pusat Uji Sistem" — ZERO mutations to production state, localStorage,
 *    Supabase, or Demo Sandbox.
 */

export interface FieldChaosActors {
  manager: string;
  cashiers: string[];
  buyers: string[];
  distributors: string[];
}

export interface FieldChaosScenario {
  id: string;
  name: string;
  trigger: Record<string, any>;
  expected_assertions: Record<string, number | boolean | string>;
}

export interface FieldChaosSuite {
  test_suite: string;
  execution_mode: string;
  reference_date?: string;
  actors?: Partial<FieldChaosActors>;
  scenarios: FieldChaosScenario[];
}

export interface AssertionComparison {
  key: string;
  label: string;
  expected: number | boolean | string;
  actual: number | boolean | string;
  passed: boolean;
}

export interface ScenarioSandboxSnapshot {
  activeStockSummary: string;
  quarantineStockSummary: string;
  drawerCashSummary: string;
  financeJournalSummary: string;
  payrollSummary: string;
}

export interface FieldChaosScenarioResult {
  id: string;
  name: string;
  passed: boolean;
  durationMs: number;
  assertions: AssertionComparison[];
  snapshot: ScenarioSandboxSnapshot;
  notes: string[];
  error?: string;
}

export interface FieldChaosRunReport {
  suiteName: string;
  executionMode: 'ISOLATED_IN_MEMORY_SANDBOX';
  executedAt: string;
  totalDurationMs: number;
  totalScenarios: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  productionStateUntouched: true;
  results: FieldChaosScenarioResult[];
}

export const DEFAULT_CHAOS_REFERENCE_DATE = '2026-11-29';
export const DEFAULT_CASH_SHORTAGE_TOLERANCE_LIMIT = 10000;

/**
 * Paket JSON Uji Standar (`Jacs_RetailOS_ERP_Field_Chaos_v1`)
 */
export const DEFAULT_FIELD_CHAOS_SUITE: FieldChaosSuite = {
  test_suite: 'Jacs_RetailOS_ERP_Field_Chaos_v1',
  execution_mode: 'ISOLATED_IN_MEMORY_SANDBOX',
  actors: {
    manager: 'MGR-01',
    cashiers: ['KSR-01', 'KSR-02', 'KSR-03', 'KSR-04', 'KSR-05'],
    buyers: ['USR-01', 'USR-02', 'USR-03', 'USR-04', 'USR-05'],
    distributors: ['DIST-01', 'DIST-02', 'DIST-03', 'DIST-04', 'DIST-05'],
  },
  scenarios: [
    {
      id: 'SCN-01-EXPIRY',
      name: 'Barang Kedaluwarsa Terblokir di POS & Write-Off',
      trigger: {
        sku: 'ID-101',
        batch: 'BCH-2026-11',
        expired_date: '2026-11-28',
        qty_expired: 12,
        hpp: 15000,
        attempt_pos_scan_by: 'KSR-01',
      },
      expected_assertions: {
        pos_scan_blocked: true,
        active_stock_reduced: 12,
        spoilage_journal_debit: 180000,
      },
    },
    {
      id: 'SCN-02-RETUR',
      name: 'Retur Pembeli Beda Shift (1 Rusak, 1 Layak Jual)',
      trigger: {
        ref_trx_id: 'TRX-9001',
        buyer: 'USR-02',
        processed_by: 'KSR-02',
        items: [
          { sku: 'ID-102', qty: 1, condition: 'GOOD', refund: 25000 },
          { sku: 'ID-103', qty: 1, condition: 'DAMAGED', refund: 30000 },
        ],
      },
      expected_assertions: {
        sku_102_active_stock_delta: 1,
        sku_103_return_supplier_stock_delta: 1,
        ksr_02_drawer_cash_delta: -55000,
      },
    },
    {
      id: 'SCN-03-OVERDUE-DIST',
      name: 'Telat Bayar Distributor & Blokir PO Baru',
      trigger: {
        distributor: 'DIST-03',
        invoice_id: 'INV-D03-88',
        due_date: '2026-11-20',
        late_fee: 250000,
        attempt_new_po_by: 'PURCH-01',
      },
      expected_assertions: {
        new_po_blocked_without_mgr_approval: true,
        expense_late_fee_posted: 250000,
      },
    },
    {
      id: 'SCN-04-SHORT-DELIVERY',
      name: 'Pengiriman Distributor Kurang & Cacat saat QC',
      trigger: {
        po_id: 'PO-504',
        distributor: 'DIST-01',
        ordered_qty: 100,
        received_good_qty: 82,
        received_damaged_qty: 3,
        missing_qty: 15,
        unit_hpp: 10000,
      },
      expected_assertions: {
        warehouse_stock_added: 82,
        accounts_payable_recorded: 820000,
        debit_note_generated: 180000,
      },
    },
    {
      id: 'SCN-05-SICK-SHIFT',
      name: 'Kasir Sakit Mendadak & Penggantian Shift',
      trigger: {
        sick_cashier: 'KSR-04',
        replacement_cashier: 'KSR-05',
        shift: 'PAGI',
        overtime_allowance: 75000,
      },
      expected_assertions: {
        ksr_04_pos_locked: true,
        ksr_05_new_drawer_opened: true,
        payroll_overtime_added_ksr_05: 75000,
      },
    },
    {
      id: 'SCN-06-CASH-SHORTAGE',
      name: 'Selisih Uang Laci Kasir & Potongan Upah',
      trigger: {
        cashier: 'KSR-03',
        system_cash_total: 4500000,
        physical_cash_counted: 4425000,
        tolerance_limit: 10000,
      },
      expected_assertions: {
        shortage_amount: 75000,
        employee_receivable_created: 75000,
        payroll_deduction_queued: 75000,
        sales_revenue_unchanged: true,
      },
    },
  ],
};

// ============================================================================
// PURE CROSS-MODULE BUSINESS RULES (SHARED WITH LIVE ERP MODULES)
// ============================================================================

const normalizeYmd = (raw?: string | null): string | null => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
};

/**
 * SCN-01-EXPIRY:
 * Blokir scan POS jika `expiredDate` strictly < `todayDate` (tanpa mengganggu mode stok 0).
 */
export function evaluateExpiryPosRule(params: {
  expiredDate?: string | null;
  todayDate?: string;
  qtyExpired?: number;
  hpp?: number;
}) {
  const today = normalizeYmd(params.todayDate) || new Date().toISOString().slice(0, 10);
  const exp = normalizeYmd(params.expiredDate);
  const isExpired = Boolean(exp && exp < today);
  const qtyExpired = Math.max(0, Number(params.qtyExpired) || 0);
  const hpp = Math.max(0, Number(params.hpp) || 0);
  const activeStockReduced = isExpired ? qtyExpired : 0;
  const spoilageJournalDebit = isExpired ? qtyExpired * hpp : 0;

  return {
    isExpired,
    expiredDate: exp,
    todayDate: today,
    pos_scan_blocked: isExpired,
    active_stock_reduced: activeStockReduced,
    spoilage_journal_debit: spoilageJournalDebit,
  };
}

/**
 * SCN-02-RETUR:
 * GOOD -> +qty ke stok aktif; DAMAGED -> +qty ke stok karantina/retur supplier;
 * saldo kas laci kasir berkurang sebesar total refund tunai.
 */
export function evaluateSalesReturnRule(params: {
  items: Array<{ sku: string; qty: number; condition: 'GOOD' | 'DAMAGED' | string; refund: number }>;
}) {
  const activeStockDeltaBySku: Record<string, number> = {};
  const returnSupplierStockDeltaBySku: Record<string, number> = {};
  let totalRefund = 0;

  (params.items || []).forEach((item) => {
    const sku = String(item.sku || '').trim();
    const qty = Math.max(0, Number(item.qty) || 0);
    const refund = Math.max(0, Number(item.refund) || 0);
    const cond = String(item.condition || 'GOOD').toUpperCase();
    totalRefund += refund;

    if (cond === 'DAMAGED' || cond === 'RUSAK') {
      returnSupplierStockDeltaBySku[sku] = (returnSupplierStockDeltaBySku[sku] || 0) + qty;
    } else {
      activeStockDeltaBySku[sku] = (activeStockDeltaBySku[sku] || 0) + qty;
    }
  });

  return {
    activeStockDeltaBySku,
    returnSupplierStockDeltaBySku,
    totalRefund,
    drawerCashDelta: -totalRefund,
  };
}

/**
 * SCN-03-OVERDUE-DIST:
 * Blokir PO baru jika distributor memiliki faktur AP jatuh tempo (< todayDate)
 * kecuali ada otorisasi PIN Manager, serta hitung denda keterlambatan ke OPEX.
 */
export function evaluateOverdueDistributorPoRule(params: {
  dueDate?: string | null;
  todayDate?: string;
  lateFee?: number;
  hasManagerPinOverride?: boolean;
}) {
  const today = normalizeYmd(params.todayDate) || new Date().toISOString().slice(0, 10);
  const due = normalizeYmd(params.dueDate);
  const isOverdue = Boolean(due && due < today);
  const hasOverride = Boolean(params.hasManagerPinOverride);
  const blocked = isOverdue && !hasOverride;
  const lateFee = isOverdue ? Math.max(0, Number(params.lateFee) || 0) : 0;

  return {
    isOverdue,
    dueDate: due,
    todayDate: today,
    new_po_blocked_without_mgr_approval: blocked,
    expense_late_fee_posted: lateFee,
  };
}

/**
 * SCN-04-SHORT-DELIVERY:
 * QC Penerimaan PO: stok gudang bertambah hanya `receivedGoodQty`,
 * Utang Usaha (AP) = `receivedGoodQty * unitHpp`,
 * Nota Debit = `(orderedQty - receivedGoodQty) * unitHpp` (rusak + hilang).
 */
export function evaluateShortDeliveryQcRule(params: {
  orderedQty: number;
  receivedGoodQty: number;
  receivedDamagedQty?: number;
  missingQty?: number;
  unitHpp: number;
}) {
  const ordered = Math.max(0, Number(params.orderedQty) || 0);
  const good = Math.max(0, Number(params.receivedGoodQty) || 0);
  const unitHpp = Math.max(0, Number(params.unitHpp) || 0);
  const damaged = Math.max(0, Number(params.receivedDamagedQty) || 0);
  const inferredShortQty = Math.max(0, ordered - good);
  const missing =
    params.missingQty !== undefined
      ? Math.max(0, Number(params.missingQty) || 0)
      : Math.max(0, inferredShortQty - damaged);
  const discrepancyQty = Math.max(inferredShortQty, damaged + missing);

  const warehouseStockAdded = good;
  const accountsPayableRecorded = good * unitHpp;
  const debitNoteGenerated = discrepancyQty * unitHpp;

  return {
    orderedQty: ordered,
    receivedGoodQty: good,
    receivedDamagedQty: damaged,
    missingQty: missing,
    discrepancyQty,
    warehouse_stock_added: warehouseStockAdded,
    accounts_payable_recorded: accountsPayableRecorded,
    debit_note_generated: debitNoteGenerated,
  };
}

/**
 * SCN-05-SICK-SHIFT:
 * Kunci sesi kasir sakit, buka laci baru kasir pengganti, tambah tunjangan lembur HR Payroll.
 */
export function evaluateSickShiftHandoverRule(params: {
  sickCashier: string;
  replacementCashier: string;
  shift?: string;
  overtimeAllowance: number;
}) {
  const overtime = Math.max(0, Number(params.overtimeAllowance) || 0);
  const validHandover =
    Boolean(params.sickCashier?.trim()) &&
    Boolean(params.replacementCashier?.trim()) &&
    params.sickCashier.trim() !== params.replacementCashier.trim();

  return {
    sickCashier: params.sickCashier,
    replacementCashier: params.replacementCashier,
    shift: params.shift || 'PAGI',
    sick_cashier_pos_locked: validHandover,
    replacement_new_drawer_opened: validHandover,
    payroll_overtime_added: validHandover ? overtime : 0,
  };
}

/**
 * SCN-06-CASH-SHORTAGE:
 * Selisih kurang fisik kas laci melebihi `toleranceLimit`:
 * Omzet tetap utuh, buat Piutang Karyawan + antrean potongan gaji HR Payroll.
 */
export function evaluateCashShortageClosingRule(params: {
  systemCashTotal: number;
  physicalCashCounted: number;
  toleranceLimit?: number;
}) {
  const systemCash = Math.max(0, Number(params.systemCashTotal) || 0);
  const physicalCash = Math.max(0, Number(params.physicalCashCounted) || 0);
  const tolerance =
    params.toleranceLimit !== undefined
      ? Math.max(0, Number(params.toleranceLimit) || 0)
      : DEFAULT_CASH_SHORTAGE_TOLERANCE_LIMIT;

  const shortageAmount = Math.max(0, systemCash - physicalCash);
  const exceedsTolerance = shortageAmount > tolerance;

  return {
    systemCashTotal: systemCash,
    physicalCashCounted: physicalCash,
    toleranceLimit: tolerance,
    shortage_amount: shortageAmount,
    exceedsTolerance,
    employee_receivable_created: exceedsTolerance ? shortageAmount : 0,
    payroll_deduction_queued: exceedsTolerance ? shortageAmount : 0,
    sales_revenue_unchanged: true,
  };
}

// ============================================================================
// LIVE ERP CROSS-MODULE QUEUE HELPERS (NOT USED BY ISOLATED TEST RUNNER!)
// ============================================================================

export interface HrPayrollAdjustmentRecord {
  id: string;
  createdAt: string;
  employeeId?: string;
  employeeName: string;
  type: 'OVERTIME_ALLOWANCE' | 'CASH_SHORTAGE_DEDUCTION';
  amount: number;
  referenceId: string;
  reason: string;
  status: 'QUEUED' | 'APPLIED';
}

export interface SupplierDebitNoteRecord {
  id: string;
  createdAt: string;
  poNumber: string;
  grNumber: string;
  supplierName: string;
  discrepancyQty: number;
  damagedQty: number;
  missingQty: number;
  amount: number;
  notes: string;
}

const LIVE_PAYROLL_ADJUSTMENTS_KEY = 'jacs_hr_payroll_adjustments_v1';
const LIVE_DEBIT_NOTES_KEY = 'jacs_supplier_debit_notes_v1';

export function getLivePayrollAdjustments(): HrPayrollAdjustmentRecord[] {
  try {
    const raw = localStorage.getItem(LIVE_PAYROLL_ADJUSTMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueLivePayrollAdjustment(
  record: Omit<HrPayrollAdjustmentRecord, 'id' | 'createdAt' | 'status'>
): HrPayrollAdjustmentRecord {
  const entry: HrPayrollAdjustmentRecord = {
    ...record,
    id: `PAYADJ-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    status: 'QUEUED',
  };
  try {
    const current = getLivePayrollAdjustments();
    localStorage.setItem(LIVE_PAYROLL_ADJUSTMENTS_KEY, JSON.stringify([entry, ...current].slice(0, 200)));
    window.dispatchEvent(new Event('jacs_payroll_adjustments_updated'));
  } catch {}
  return entry;
}

export function getLiveSupplierDebitNotes(): SupplierDebitNoteRecord[] {
  try {
    const raw = localStorage.getItem(LIVE_DEBIT_NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordLiveSupplierDebitNote(
  record: Omit<SupplierDebitNoteRecord, 'id' | 'createdAt'>
): SupplierDebitNoteRecord {
  const entry: SupplierDebitNoteRecord = {
    ...record,
    id: `DN-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    createdAt: new Date().toISOString(),
  };
  try {
    const current = getLiveSupplierDebitNotes();
    localStorage.setItem(LIVE_DEBIT_NOTES_KEY, JSON.stringify([entry, ...current].slice(0, 200)));
    window.dispatchEvent(new Event('jacs_debit_notes_updated'));
  } catch {}
  return entry;
}

// ============================================================================
// ISOLATED IN-MEMORY SANDBOX RUNNER (ZERO IMPACT ON PRODUCTION OR DEMO)
// ============================================================================

const formatIdr = (val: number) => `Rp ${Math.round(val).toLocaleString('id-ID')}`;

const normalizeActorKeySuffix = (code: string) =>
  String(code || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const normalizeSkuAssertionPrefix = (sku: string) => {
  const digits = String(sku || '').match(/(\d+)$/)?.[1];
  return digits ? `sku_${digits}` : `sku_${normalizeActorKeySuffix(sku)}`;
};

const humanizeAssertionKey = (key: string): string => {
  const map: Record<string, string> = {
    pos_scan_blocked: 'Blokir Scan POS (Kedaluwarsa)',
    active_stock_reduced: 'Pengurangan Stok Aktif (Write-Off)',
    spoilage_journal_debit: 'Jurnal Debit Beban Spoilage',
    new_po_blocked_without_mgr_approval: 'Blokir PO Baru Tanpa PIN Manager',
    expense_late_fee_posted: 'Jurnal Beban Denda Keterlambatan',
    warehouse_stock_added: 'Penambahan Stok Gudang (QC Good)',
    accounts_payable_recorded: 'Utang Usaha (AP) Tercatat',
    debit_note_generated: 'Nota Debit (Rusak & Hilang)',
    shortage_amount: 'Nominal Selisih Kurang Kas',
    employee_receivable_created: 'Piutang Karyawan Terbentuk',
    payroll_deduction_queued: 'Antrean Potongan Gaji HR Payroll',
    sales_revenue_unchanged: 'Omzet Penjualan Tetap Utuh',
  };
  if (map[key]) return map[key];
  if (key.endsWith('_active_stock_delta')) return `Delta Stok Aktif (${key.replace('_active_stock_delta', '').toUpperCase()})`;
  if (key.endsWith('_return_supplier_stock_delta')) return `Delta Stok Karantina Retur (${key.replace('_return_supplier_stock_delta', '').toUpperCase()})`;
  if (key.endsWith('_drawer_cash_delta')) return `Delta Kas Laci (${key.replace('_drawer_cash_delta', '').toUpperCase()})`;
  if (key.endsWith('_pos_locked')) return `Kunci Sesi POS (${key.replace('_pos_locked', '').toUpperCase()})`;
  if (key.endsWith('_new_drawer_opened')) return `Laci Shift Baru Terbuka (${key.replace('_new_drawer_opened', '').toUpperCase()})`;
  if (key.startsWith('payroll_overtime_added_')) return `Lembur HR Payroll (${key.replace('payroll_overtime_added_', '').toUpperCase()})`;
  return key.replace(/_/g, ' ');
};

export function runFieldChaosTestSuite(suite: FieldChaosSuite): FieldChaosRunReport {
  const suiteStart = performance.now();
  const refDate = normalizeYmd(suite.reference_date) || DEFAULT_CHAOS_REFERENCE_DATE;

  // Fresh ephemeral in-memory sandbox state — garbage collected after run
  const sandbox = {
    activeStock: new Map<string, number>([
      ['ID-101', 50],
      ['ID-102', 30],
      ['ID-103', 20],
    ]),
    quarantineReturnStock: new Map<string, number>(),
    drawerCashBalance: new Map<string, number>([
      ['KSR-01', 1000000],
      ['KSR-02', 1000000],
      ['KSR-03', 4500000],
      ['KSR-04', 1000000],
      ['KSR-05', 500000],
    ]),
    lockedCashiers: new Set<string>(),
    openedDrawers: new Set<string>(),
    journals: [] as Array<{ ref: string; debitAccount: string; creditAccount: string; amount: number }>,
    debitNotes: [] as Array<{ poId: string; distributor: string; amount: number }>,
    employeeReceivables: new Map<string, number>(),
    payrollOvertime: new Map<string, number>(),
    payrollDeductions: new Map<string, number>(),
    salesRevenueTotal: 4500000,
  };

  const results: FieldChaosScenarioResult[] = (suite.scenarios || []).map((scenario) => {
    const t0 = performance.now();
    const idUpper = String(scenario.id || '').toUpperCase();
    const trigger = scenario.trigger || {};
    const expectedMap = scenario.expected_assertions || {};
    const actualMap: Record<string, number | boolean | string> = {};
    const notes: string[] = [];

    let snapshot: ScenarioSandboxSnapshot = {
      activeStockSummary: '-',
      quarantineStockSummary: '-',
      drawerCashSummary: '-',
      financeJournalSummary: '-',
      payrollSummary: '-',
    };

    try {
      // 1. SCN-01-EXPIRY
      if (idUpper.includes('EXPIRY') || 'expired_date' in trigger) {
        const sku = String(trigger.sku || 'ID-101');
        const qtyExpired = Number(trigger.qty_expired) || 0;
        const hpp = Number(trigger.hpp) || 0;
        const prevStock = sandbox.activeStock.get(sku) ?? Math.max(qtyExpired, 50);

        const evalRes = evaluateExpiryPosRule({
          expiredDate: trigger.expired_date,
          todayDate: trigger.current_date || refDate,
          qtyExpired,
          hpp,
        });

        const nextStock = Math.max(0, prevStock - evalRes.active_stock_reduced);
        sandbox.activeStock.set(sku, nextStock);
        if (evalRes.spoilage_journal_debit > 0) {
          sandbox.journals.push({
            ref: `${scenario.id}-${sku}`,
            debitAccount: '6-10501 · Beban Kerugian/Spoilage',
            creditAccount: '1-10200 · Persediaan Barang Dagang',
            amount: evalRes.spoilage_journal_debit,
          });
        }

        actualMap.pos_scan_blocked = evalRes.pos_scan_blocked;
        actualMap.active_stock_reduced = evalRes.active_stock_reduced;
        actualMap.spoilage_journal_debit = evalRes.spoilage_journal_debit;

        snapshot = {
          activeStockSummary: `${sku}: ${prevStock} → ${nextStock} (-${evalRes.active_stock_reduced})`,
          quarantineStockSummary: '0 unit (Write-Off Expired)',
          drawerCashSummary: `Scan oleh ${trigger.attempt_pos_scan_by || 'KSR-01'} diblokir (Rp 0)`,
          financeJournalSummary: `Dr Beban Spoilage ${formatIdr(evalRes.spoilage_journal_debit)}`,
          payrollSummary: 'Tidak terdampak',
        };
        notes.push(
          `Batch ${trigger.batch || '-'} kedaluwarsa (${evalRes.expiredDate} < ${evalRes.todayDate}); scan POS diblokir dan stok aktif di-write-off.`
        );
      }
      // 2. SCN-02-RETUR
      else if (idUpper.includes('RETUR') || Array.isArray(trigger.items)) {
        const cashier = String(trigger.processed_by || 'KSR-02');
        const cashierKey = normalizeActorKeySuffix(cashier);
        const prevCash = sandbox.drawerCashBalance.get(cashier) ?? 1000000;

        const evalRes = evaluateSalesReturnRule({
          items: Array.isArray(trigger.items) ? trigger.items : [],
        });

        const nextCash = prevCash + evalRes.drawerCashDelta;
        sandbox.drawerCashBalance.set(cashier, nextCash);

        const activeParts: string[] = [];
        Object.entries(evalRes.activeStockDeltaBySku).forEach(([sku, delta]) => {
          const prev = sandbox.activeStock.get(sku) ?? 20;
          sandbox.activeStock.set(sku, prev + delta);
          actualMap[`${normalizeSkuAssertionPrefix(sku)}_active_stock_delta`] = delta;
          activeParts.push(`${sku}: +${delta} (${prev}→${prev + delta})`);
        });

        const quarantineParts: string[] = [];
        Object.entries(evalRes.returnSupplierStockDeltaBySku).forEach(([sku, delta]) => {
          const prev = sandbox.quarantineReturnStock.get(sku) ?? 0;
          sandbox.quarantineReturnStock.set(sku, prev + delta);
          actualMap[`${normalizeSkuAssertionPrefix(sku)}_return_supplier_stock_delta`] = delta;
          quarantineParts.push(`${sku}: +${delta} (${prev}→${prev + delta})`);
        });

        actualMap[`${cashierKey}_drawer_cash_delta`] = evalRes.drawerCashDelta;
        actualMap.drawer_cash_delta = evalRes.drawerCashDelta;

        snapshot = {
          activeStockSummary: activeParts.length > 0 ? activeParts.join(', ') : 'Tidak ada',
          quarantineStockSummary: quarantineParts.length > 0 ? quarantineParts.join(', ') : '0 unit',
          drawerCashSummary: `${cashier}: ${formatIdr(prevCash)} → ${formatIdr(nextCash)} (${formatIdr(evalRes.drawerCashDelta)})`,
          financeJournalSummary: `Dr Retur Penjualan ${formatIdr(evalRes.totalRefund)} / Cr Kas Kasir`,
          payrollSummary: 'Tidak terdampak',
        };
        notes.push(
          `Ref ${trigger.ref_trx_id || '-'} (${trigger.buyer || '-'}): item GOOD masuk stok aktif, item DAMAGED masuk karantina retur supplier.`
        );
      }
      // 3. SCN-03-OVERDUE-DIST
      else if (idUpper.includes('OVERDUE') || 'late_fee' in trigger) {
        const evalRes = evaluateOverdueDistributorPoRule({
          dueDate: trigger.due_date,
          todayDate: trigger.current_date || refDate,
          lateFee: trigger.late_fee,
          hasManagerPinOverride: Boolean(trigger.manager_pin_approved),
        });

        if (evalRes.expense_late_fee_posted > 0) {
          sandbox.journals.push({
            ref: String(trigger.invoice_id || scenario.id),
            debitAccount: '6-10905 · Beban Denda Keterlambatan Vendor',
            creditAccount: '2-10001 · Utang Usaha (AP)',
            amount: evalRes.expense_late_fee_posted,
          });
        }

        actualMap.new_po_blocked_without_mgr_approval = evalRes.new_po_blocked_without_mgr_approval;
        actualMap.expense_late_fee_posted = evalRes.expense_late_fee_posted;

        snapshot = {
          activeStockSummary: 'PO Baru Diblokir (0 stok masuk)',
          quarantineStockSummary: 'Tidak terdampak',
          drawerCashSummary: 'Tidak terdampak',
          financeJournalSummary: `Dr Beban Denda OPEX ${formatIdr(evalRes.expense_late_fee_posted)}`,
          payrollSummary: 'Memerlukan Otorisasi PIN Manager',
        };
        notes.push(
          `Distributor ${trigger.distributor || '-'} memiliki faktur ${trigger.invoice_id || '-'} jatuh tempo ${evalRes.dueDate}. PO oleh ${trigger.attempt_new_po_by || 'PURCH-01'} diblokir.`
        );
      }
      // 4. SCN-04-SHORT-DELIVERY
      else if (idUpper.includes('SHORT-DELIVERY') || 'ordered_qty' in trigger) {
        const evalRes = evaluateShortDeliveryQcRule({
          orderedQty: trigger.ordered_qty,
          receivedGoodQty: trigger.received_good_qty,
          receivedDamagedQty: trigger.received_damaged_qty,
          missingQty: trigger.missing_qty,
          unitHpp: trigger.unit_hpp,
        });

        const poSku = String(trigger.po_id || 'PO-504');
        const prevWh = sandbox.activeStock.get(poSku) ?? 0;
        sandbox.activeStock.set(poSku, prevWh + evalRes.warehouse_stock_added);
        if (evalRes.receivedDamagedQty > 0) {
          sandbox.quarantineReturnStock.set(
            poSku,
            (sandbox.quarantineReturnStock.get(poSku) ?? 0) + evalRes.receivedDamagedQty
          );
        }
        if (evalRes.debit_note_generated > 0) {
          sandbox.debitNotes.push({
            poId: poSku,
            distributor: String(trigger.distributor || 'DIST-01'),
            amount: evalRes.debit_note_generated,
          });
        }

        actualMap.warehouse_stock_added = evalRes.warehouse_stock_added;
        actualMap.accounts_payable_recorded = evalRes.accounts_payable_recorded;
        actualMap.debit_note_generated = evalRes.debit_note_generated;

        snapshot = {
          activeStockSummary: `+${evalRes.warehouse_stock_added} unit layak dari ${evalRes.orderedQty} dipesan`,
          quarantineStockSummary: `${evalRes.receivedDamagedQty} rusak + ${evalRes.missingQty} hilang (Nota Debit)`,
          drawerCashSummary: 'Pembelian Tempo (AP)',
          financeJournalSummary: `AP ${formatIdr(evalRes.accounts_payable_recorded)} | Nota Debit ${formatIdr(evalRes.debit_note_generated)}`,
          payrollSummary: 'Tidak terdampak',
        };
        notes.push(
          `QC ${poSku} (${trigger.distributor || '-'}): AP hanya dicatat untuk barang layak (${evalRes.receivedGoodQty} unit), selisih ${evalRes.discrepancyQty} unit diterbitkan Nota Debit.`
        );
      }
      // 5. SCN-05-SICK-SHIFT
      else if (idUpper.includes('SICK-SHIFT') || 'sick_cashier' in trigger) {
        const sick = String(trigger.sick_cashier || 'KSR-04');
        const replacement = String(trigger.replacement_cashier || 'KSR-05');
        const sickKey = normalizeActorKeySuffix(sick);
        const repKey = normalizeActorKeySuffix(replacement);

        const evalRes = evaluateSickShiftHandoverRule({
          sickCashier: sick,
          replacementCashier: replacement,
          shift: trigger.shift,
          overtimeAllowance: trigger.overtime_allowance,
        });

        if (evalRes.sick_cashier_pos_locked) sandbox.lockedCashiers.add(sick);
        if (evalRes.replacement_new_drawer_opened) sandbox.openedDrawers.add(replacement);
        sandbox.payrollOvertime.set(
          replacement,
          (sandbox.payrollOvertime.get(replacement) ?? 0) + evalRes.payroll_overtime_added
        );

        actualMap[`${sickKey}_pos_locked`] = evalRes.sick_cashier_pos_locked;
        actualMap[`${repKey}_new_drawer_opened`] = evalRes.replacement_new_drawer_opened;
        actualMap[`payroll_overtime_added_${repKey}`] = evalRes.payroll_overtime_added;

        snapshot = {
          activeStockSummary: 'Tidak terdampak',
          quarantineStockSummary: 'Tidak terdampak',
          drawerCashSummary: `${sick} TERKUNCI • Laci baru ${replacement} DIBUKA`,
          financeJournalSummary: `Akrual Lembur Shift ${evalRes.shift}: ${formatIdr(evalRes.payroll_overtime_added)}`,
          payrollSummary: `${replacement}: +${formatIdr(evalRes.payroll_overtime_added)} Tunjangan Lembur`,
        };
        notes.push(
          `Serah terima darurat Shift ${evalRes.shift}: sesi ${sick} dikunci, ${replacement} membuka laci baru dengan lembur otomatis.`
        );
      }
      // 6. SCN-06-CASH-SHORTAGE
      else if (idUpper.includes('CASH-SHORTAGE') || 'physical_cash_counted' in trigger) {
        const cashier = String(trigger.cashier || 'KSR-03');
        const evalRes = evaluateCashShortageClosingRule({
          systemCashTotal: trigger.system_cash_total,
          physicalCashCounted: trigger.physical_cash_counted,
          toleranceLimit: trigger.tolerance_limit,
        });

        const revenueBefore = sandbox.salesRevenueTotal;
        sandbox.drawerCashBalance.set(cashier, evalRes.physicalCashCounted);
        if (evalRes.employee_receivable_created > 0) {
          sandbox.employeeReceivables.set(
            cashier,
            (sandbox.employeeReceivables.get(cashier) ?? 0) + evalRes.employee_receivable_created
          );
          sandbox.journals.push({
            ref: `SHORTAGE-${cashier}`,
            debitAccount: '1-10305 · Piutang Karyawan',
            creditAccount: '1-10001 · Kas Kasir',
            amount: evalRes.employee_receivable_created,
          });
        }
        if (evalRes.payroll_deduction_queued > 0) {
          sandbox.payrollDeductions.set(
            cashier,
            (sandbox.payrollDeductions.get(cashier) ?? 0) + evalRes.payroll_deduction_queued
          );
        }

        actualMap.shortage_amount = evalRes.shortage_amount;
        actualMap.employee_receivable_created = evalRes.employee_receivable_created;
        actualMap.payroll_deduction_queued = evalRes.payroll_deduction_queued;
        actualMap.sales_revenue_unchanged = sandbox.salesRevenueTotal === revenueBefore;

        snapshot = {
          activeStockSummary: 'Tidak terdampak',
          quarantineStockSummary: 'Tidak terdampak',
          drawerCashSummary: `${cashier}: Sistem ${formatIdr(evalRes.systemCashTotal)} vs Fisik ${formatIdr(evalRes.physicalCashCounted)} (Selisih -${formatIdr(evalRes.shortage_amount)})`,
          financeJournalSummary: `Piutang Karyawan ${formatIdr(evalRes.employee_receivable_created)} | Omzet Utuh`,
          payrollSummary: `${cashier}: Antrean Potongan Gaji -${formatIdr(evalRes.payroll_deduction_queued)}`,
        };
        notes.push(
          `Selisih ${formatIdr(evalRes.shortage_amount)} melebihi toleransi ${formatIdr(evalRes.toleranceLimit)}; omzet penjualan tidak dikurangi.`
        );
      } else {
        throw new Error(`Tipe skenario "${scenario.id}" belum dikenali oleh engine chaos.`);
      }

      const assertions: AssertionComparison[] = Object.entries(expectedMap).map(([key, expected]) => {
        const actual = actualMap[key] !== undefined ? actualMap[key] : 'UNDEFINED';
        const passed = actual === expected;
        return {
          key,
          label: humanizeAssertionKey(key),
          expected,
          actual,
          passed,
        };
      });

      const allScenarioPassed = assertions.length > 0 && assertions.every((a) => a.passed);

      return {
        id: scenario.id,
        name: scenario.name,
        passed: allScenarioPassed,
        durationMs: Number((performance.now() - t0).toFixed(2)),
        assertions,
        snapshot,
        notes,
      };
    } catch (err: any) {
      return {
        id: scenario.id || 'UNKNOWN',
        name: scenario.name || 'Skenario Tidak Valid',
        passed: false,
        durationMs: Number((performance.now() - t0).toFixed(2)),
        assertions: Object.entries(expectedMap).map(([key, expected]) => ({
          key,
          label: humanizeAssertionKey(key),
          expected,
          actual: 'ERROR',
          passed: false,
        })),
        snapshot,
        notes,
        error: err?.message || 'Terjadi kesalahan saat mengeksekusi skenario.',
      };
    }
  });

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;

  return {
    suiteName: suite.test_suite || 'Custom_Chaos_Suite',
    executionMode: 'ISOLATED_IN_MEMORY_SANDBOX',
    executedAt: new Date().toISOString(),
    totalDurationMs: Number((performance.now() - suiteStart).toFixed(2)),
    totalScenarios: results.length,
    passedCount,
    failedCount,
    allPassed: results.length > 0 && failedCount === 0,
    productionStateUntouched: true,
    results,
  };
}
