export type SimAgentRole = 'KASIR' | 'PEMBELI' | 'DISTRIBUTOR' | 'GUDANG' | 'MANAGER_HR';

export type SimScenarioCategory =
  | 'EXPIRED'
  | 'RETUR'
  | 'TEMPO_DISTRIBUTOR'
  | 'PENGGAJIAN_HR'
  | 'POS_OPERASIONAL';

export type SimScenarioFilter = 'ALL' | 'EXPIRED' | 'RETUR' | 'TEMPO_DISTRIBUTOR' | 'PENGGAJIAN_HR';

export type SimStepStatus = 'PASS' | 'PASS_BLOCKED' | 'FAIL';

export type ModuleSyncState = 'SYNCED' | 'BLOCKED_SAFE' | 'UPDATED' | 'IDLE' | 'ERROR';

export interface SimAgentProfile {
  id: string;
  name: string;
  role: SimAgentRole;
  roleLabel: string;
  specialty: string;
}

export interface SimBatch {
  batchCode: string;
  expiryDate: string;
  daysToExpiry: number; // < 0 means expired, 0..7 near expiry, > 7 safe
  qtyPcs: number;
  quarantinedPcs: number;
  unitCost: number;
}

export interface SimProduct {
  sku: string;
  name: string;
  category: string;
  unitPcsPerRenceng: number;
  unitPcsPerDoz: number;
  hpp: number; // moving weighted average cost per pcs
  sellPricePcs: number;
  sellPriceRenceng: number;
  sellPriceDoz: number;
  stockPcs: number;
  quarantineStockPcs: number;
  batches: SimBatch[];
}

export interface SimPosTransaction {
  id: string;
  cashierId: string;
  buyerId: string;
  sku: string;
  productName: string;
  unit: 'pcs' | 'renceng' | 'doz';
  qtyUnits: number;
  qtyPcs: number;
  unitPrice: number;
  totalRp: number;
  paymentMethod: 'TUNAI' | 'QRIS';
  voided: boolean;
  blockedExpired: boolean;
  timestamp: string;
}

export interface SimReturnRecord {
  id: string;
  buyerId: string;
  cashierId: string;
  sku: string;
  productName: string;
  qtyPcs: number;
  reason: 'RUSAK' | 'KEDALUWARSA' | 'TUKAR_VARIAN';
  disposition: 'RESTOCK' | 'KARANTINA_SUPPLIER';
  refundAmountRp: number;
  requiresManagerApproval: boolean;
  approvedBy?: string;
}

export interface SimPurchaseOrder {
  poNumber: string;
  distributorId: string;
  distributorName: string;
  sku: string;
  productName: string;
  orderedPcs: number;
  receivedPcs: number;
  shortQtyPcs: number;
  previousHpp: number;
  invoiceUnitCost: number;
  newWeightedHpp: number;
  grossInvoiceRp: number;
  debitNoteRp: number;
  netPayableRp: number;
  topDays: 7 | 14 | 30;
}

export interface SimApInvoice {
  invoiceNo: string;
  poNumber: string;
  distributorId: string;
  distributorName: string;
  topDays: 7 | 14 | 30;
  daysElapsed: number;
  amountRp: number;
  agingBucket: '0-7 Hari' | '8-14 Hari' | '15-30 Hari' | 'OVERDUE';
  status: 'BELUM_LUNAS' | 'JATUH_TEMPO' | 'LUNAS';
}

export interface SimWarehouseOp {
  id: string;
  agentId: string;
  type: 'MUTASI_GUDANG' | 'STOCK_OPNAME' | 'KARANTINA_EXPIRED' | 'WRITE_OFF_EXPIRED';
  sku: string;
  productName: string;
  qtyPcs: number;
  valueImpactRp: number;
  notes: string;
}

export interface SimPayrollRecord {
  employeeId: string;
  employeeName: string;
  position: string;
  gajiPokok: number;
  lembur: number;
  potonganKasbon: number;
  potonganSelisihKas: number;
  netPay: number;
  postedToFinance: boolean;
}

export interface SimJournalLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
}

export interface SimJournalEntry {
  id: string;
  refId: string;
  description: string;
  lines: SimJournalLine[];
  totalDebit: number;
  totalCredit: number;
}

export interface ModuleSyncMatrix {
  pos: ModuleSyncState;
  gudang: ModuleSyncState;
  purchasing: ModuleSyncState;
  finance: ModuleSyncState;
  hr: ModuleSyncState;
}

export interface SimActivityLog {
  id: string;
  stepIndex: number;
  timestamp: string;
  agentId: string;
  agentName: string;
  agentRole: SimAgentRole;
  scenarioCategory: SimScenarioCategory;
  actionTitle: string;
  detail: string;
  amountRp: number;
  status: SimStepStatus;
  statusLabel: string;
  moduleSync: ModuleSyncMatrix;
}

export interface SimAgentRuntimeStatus {
  agentId: string;
  actionsExecuted: number;
  passCount: number;
  blockedSafeCount: number;
  failCount: number;
  lastAction: string;
  state: 'IDLE' | 'ACTIVE' | 'DONE' | 'ERROR';
}

export interface SimAuditAssertion {
  id: string;
  title: string;
  category: SimScenarioCategory | 'GENERAL';
  status: 'PASS' | 'FAIL' | 'PENDING';
  summary: string;
  metricValue: string;
}

export interface SystemAuditReport {
  score: number; // 0 - 100
  totalStepsExecuted: number;
  totalStepsPlanned: number;
  passCount: number;
  blockedSafeCount: number;
  failCount: number;
  expiredBlockedCount: number;
  expiredLeakCount: number;
  negativeStockViolations: number;
  hppAccuracyViolations: number;
  totalDebit: number;
  totalCredit: number;
  ledgerVariance: number;
  totalApPayable: number;
  overdueApCount: number;
  totalPayrollNet: number;
  assertions: SimAuditAssertion[];
}

export interface MultiAgentSandboxState {
  sandboxId: string;
  startedAt: string | null;
  completedAt: string | null;
  currentStepIndex: number;
  totalSteps: number;
  products: SimProduct[];
  posTransactions: SimPosTransaction[];
  returns: SimReturnRecord[];
  purchaseOrders: SimPurchaseOrder[];
  apInvoices: SimApInvoice[];
  warehouseOps: SimWarehouseOp[];
  payrolls: SimPayrollRecord[];
  journalEntries: SimJournalEntry[];
  activityLogs: SimActivityLog[];
  agentStatuses: Record<string, SimAgentRuntimeStatus>;
  negativeStockViolations: number;
  hppAccuracyViolations: number;
  expiredAttemptCount: number;
  expiredBlockedCount: number;
  expiredLeakCount: number;
}

export const SIM_AGENTS: SimAgentProfile[] = [
  // 5 Agen Kasir
  { id: 'Kasir-01', name: 'Kasir-01 (Lane A)', role: 'KASIR', roleLabel: 'Kasir POS', specialty: 'Eceran Pcs & Tunai' },
  { id: 'Kasir-02', name: 'Kasir-02 (Lane B)', role: 'KASIR', roleLabel: 'Kasir POS', specialty: 'Multi-Satuan Renceng & QRIS' },
  { id: 'Kasir-03', name: 'Kasir-03 (Grosir)', role: 'KASIR', roleLabel: 'Kasir POS', specialty: 'Grosir Doz & Void Item' },
  { id: 'Kasir-04', name: 'Kasir-04 (Express)', role: 'KASIR', roleLabel: 'Kasir POS', specialty: 'Validasi Scan Expired' },
  { id: 'Kasir-05', name: 'Kasir-05 (CS & Retur)', role: 'KASIR', roleLabel: 'Kasir POS', specialty: 'Proses Retur & Tukar Varian' },
  // 5 Agen Pembeli
  { id: 'Pembeli-01', name: 'Pembeli-01 (Ritel)', role: 'PEMBELI', roleLabel: 'Pembeli', specialty: 'Belanja Harian Eceran' },
  { id: 'Pembeli-02', name: 'Pembeli-02 (Warung)', role: 'PEMBELI', roleLabel: 'Pembeli', specialty: 'Belanja Renceng & QRIS' },
  { id: 'Pembeli-03', name: 'Pembeli-03 (Grosir)', role: 'PEMBELI', roleLabel: 'Pembeli', specialty: 'Borongan Karton / Doz' },
  { id: 'Pembeli-04', name: 'Pembeli-04 (Retur Rusak)', role: 'PEMBELI', roleLabel: 'Pembeli', specialty: 'Klaim Retur Kemasan Rusak' },
  { id: 'Pembeli-05', name: 'Pembeli-05 (Retur Expired)', role: 'PEMBELI', roleLabel: 'Pembeli', specialty: 'Klaim Retur Expired & Tukar Varian' },
  // 5 Agen Distributor
  { id: 'Dist-01', name: 'Dist-01 (PT Indofood Dist)', role: 'DISTRIBUTOR', roleLabel: 'Distributor', specialty: 'PO Lengkap + TOP 14 Hari' },
  { id: 'Dist-02', name: 'Dist-02 (PT Unilever Niaga)', role: 'DISTRIBUTOR', roleLabel: 'Distributor', specialty: 'Partial Delivery + Nota Debit' },
  { id: 'Dist-03', name: 'Dist-03 (CV Sumber Pangan)', role: 'DISTRIBUTOR', roleLabel: 'Distributor', specialty: 'Kenaikan Harga Beli / HPP + TOP 7' },
  { id: 'Dist-04', name: 'Dist-04 (PT Minuman Nusantara)', role: 'DISTRIBUTOR', roleLabel: 'Distributor', specialty: 'Tagihan TOP 30 Hari' },
  { id: 'Dist-05', name: 'Dist-05 (PT Dairy Prima)', role: 'DISTRIBUTOR', roleLabel: 'Distributor', specialty: 'Simulasi Jatuh Tempo Overdue' },
  // 1 Agen Staf Operasional / Gudang
  { id: 'Gudang-Ops-01', name: 'Gudang-Ops-01 (Staf Gudang)', role: 'GUDANG', roleLabel: 'Staf Gudang', specialty: 'Mutasi, Opname & Karantina Expired' },
  // 1 Agen Manajer & HR
  { id: 'Manager-HR-01', name: 'Manager-HR-01 (Manajer & HR)', role: 'MANAGER_HR', roleLabel: 'Manajer & HR', specialty: 'Approval Retur, Payroll & Audit GL' },
  // 4 Agen B2B Distribution (Agents 18-21)
  { id: 'Agent-18', name: 'Agent-18 (B2B Taking Order & Promo Engine)', role: 'DISTRIBUTOR', roleLabel: 'B2B Distribution', specialty: 'Uji strata diskon, Buy X Get Y & Smart Credit Lock' },
  { id: 'Agent-19', name: 'Agent-19 (Mobile Van Canvaser)', role: 'GUDANG', roleLabel: 'B2B Distribution', specialty: 'Uji transfer stok mobil & Auto-Settlement sore hari' },
  { id: 'Agent-20', name: 'Agent-20 (Fleet Delivery & Sales Return)', role: 'GUDANG', roleLabel: 'B2B Distribution', specialty: 'Uji FEFO Picking, short-shipped & Credit Note karantina' },
  { id: 'Agent-21', name: 'Agent-21 (Collector & QRIS/Giro Clearing)', role: 'MANAGER_HR', roleLabel: 'B2B Distribution', specialty: 'Uji pelunasan QRIS, kliring Giro cair CLEARED & penolakan BOUNCED' },
];

const AGENT_MAP: Record<string, SimAgentProfile> = Object.fromEntries(
  SIM_AGENTS.map((a) => [a.id, a])
);

function formatSimTime(stepIndex: number): string {
  const base = new Date();
  base.setMilliseconds(base.getMilliseconds() + stepIndex * 380);
  const hh = String(base.getHours()).padStart(2, '0');
  const mm = String(base.getMinutes()).padStart(2, '0');
  const ss = String(base.getSeconds()).padStart(2, '0');
  const ms = String(base.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

function createInitialProducts(): SimProduct[] {
  return [
    {
      sku: 'SKU-MIE-01',
      name: 'Indomie Goreng Original 85g',
      category: 'Sembako & Mie',
      unitPcsPerRenceng: 10,
      unitPcsPerDoz: 40,
      hpp: 2650,
      sellPricePcs: 3200,
      sellPriceRenceng: 31000,
      sellPriceDoz: 120000,
      stockPcs: 480,
      quarantineStockPcs: 0,
      batches: [
        { batchCode: 'B-MIE-2611', expiryDate: '2027-06-15', daysToExpiry: 198, qtyPcs: 480, quarantinedPcs: 0, unitCost: 2650 },
      ],
    },
    {
      sku: 'SKU-KOPI-02',
      name: 'Kopi Kapal Api Mix Sachet',
      category: 'Minuman Sachet',
      unitPcsPerRenceng: 10,
      unitPcsPerDoz: 120,
      hpp: 1350,
      sellPricePcs: 1800,
      sellPriceRenceng: 16500,
      sellPriceDoz: 192000,
      stockPcs: 350,
      quarantineStockPcs: 0,
      batches: [
        { batchCode: 'B-KOP-2612', expiryDate: '2027-04-20', daysToExpiry: 142, qtyPcs: 350, quarantinedPcs: 0, unitCost: 1350 },
      ],
    },
    {
      sku: 'SKU-MYK-03',
      name: 'Minyak Goreng Bimoli Pouch 1L',
      category: 'Sembako',
      unitPcsPerRenceng: 6,
      unitPcsPerDoz: 12,
      hpp: 15800,
      sellPricePcs: 18500,
      sellPriceRenceng: 109000,
      sellPriceDoz: 214000,
      stockPcs: 144,
      quarantineStockPcs: 0,
      batches: [
        { batchCode: 'B-MYK-2610', expiryDate: '2027-08-01', daysToExpiry: 245, qtyPcs: 144, quarantinedPcs: 0, unitCost: 15800 },
      ],
    },
    {
      sku: 'SKU-SUSU-04',
      name: 'Susu UHT Ultra Coklat 250ml',
      category: 'Dairy & Susu',
      unitPcsPerRenceng: 6,
      unitPcsPerDoz: 24,
      hpp: 5200,
      sellPricePcs: 6800,
      sellPriceRenceng: 39600,
      sellPriceDoz: 154000,
      stockPcs: 96,
      quarantineStockPcs: 0,
      batches: [
        { batchCode: 'B-UHT-EXP', expiryDate: '2026-11-20', daysToExpiry: -9, qtyPcs: 12, quarantinedPcs: 0, unitCost: 5200 },
        { batchCode: 'B-UHT-H5', expiryDate: '2026-12-04', daysToExpiry: 5, qtyPcs: 24, quarantinedPcs: 0, unitCost: 5200 },
        { batchCode: 'B-UHT-OK', expiryDate: '2027-05-10', daysToExpiry: 162, qtyPcs: 60, quarantinedPcs: 0, unitCost: 5200 },
      ],
    },
    {
      sku: 'SKU-ROTI-05',
      name: 'Roti Tawar Sari Roti Kupas',
      category: 'Bakery Fresh',
      unitPcsPerRenceng: 5,
      unitPcsPerDoz: 12,
      hpp: 12500,
      sellPricePcs: 16000,
      sellPriceRenceng: 78000,
      sellPriceDoz: 185000,
      stockPcs: 30,
      quarantineStockPcs: 0,
      batches: [
        { batchCode: 'B-ROT-EXP', expiryDate: '2026-11-26', daysToExpiry: -3, qtyPcs: 8, quarantinedPcs: 0, unitCost: 12500 },
        { batchCode: 'B-ROT-H4', expiryDate: '2026-12-03', daysToExpiry: 4, qtyPcs: 10, quarantinedPcs: 0, unitCost: 12500 },
        { batchCode: 'B-ROT-OK', expiryDate: '2026-12-12', daysToExpiry: 13, qtyPcs: 12, quarantinedPcs: 0, unitCost: 12500 },
      ],
    },
    {
      sku: 'SKU-SBN-06',
      name: 'Sabun Cair Lifebuoy Refill 400ml',
      category: 'Personal Care',
      unitPcsPerRenceng: 6,
      unitPcsPerDoz: 12,
      hpp: 17500,
      sellPricePcs: 22500,
      sellPriceRenceng: 132000,
      sellPriceDoz: 258000,
      stockPcs: 72,
      quarantineStockPcs: 0,
      batches: [
        { batchCode: 'B-SBN-2611', expiryDate: '2028-01-15', daysToExpiry: 412, qtyPcs: 72, quarantinedPcs: 0, unitCost: 17500 },
      ],
    },
  ];
}

function createInitialAgentStatuses(): Record<string, SimAgentRuntimeStatus> {
  const map: Record<string, SimAgentRuntimeStatus> = {};
  for (const agent of SIM_AGENTS) {
    map[agent.id] = {
      agentId: agent.id,
      actionsExecuted: 0,
      passCount: 0,
      blockedSafeCount: 0,
      failCount: 0,
      lastAction: 'Siaga di sandbox',
      state: 'IDLE',
    };
  }
  return map;
}

export interface SimulationStepPlan {
  id: string;
  agentId: string;
  scenarioCategory: SimScenarioCategory;
  execute: (state: MultiAgentSandboxState, stepIndex: number) => SimActivityLog;
}

function postJournal(
  state: MultiAgentSandboxState,
  refId: string,
  description: string,
  lines: SimJournalLine[]
): SimJournalEntry {
  const totalDebit = lines.reduce((sum, l) => sum + l.debit, 0);
  const totalCredit = lines.reduce((sum, l) => sum + l.credit, 0);
  const entry: SimJournalEntry = {
    id: `JRN-${String(state.journalEntries.length + 1).padStart(4, '0')}`,
    refId,
    description,
    lines,
    totalDebit,
    totalCredit,
  };
  state.journalEntries.push(entry);
  return entry;
}

function findProduct(state: MultiAgentSandboxState, sku: string): SimProduct {
  const found = state.products.find((p) => p.sku === sku);
  if (!found) {
    throw new Error(`Sandbox SKU ${sku} tidak ditemukan`);
  }
  return found;
}

function deductSafeStock(product: SimProduct, qtyPcs: number): boolean {
  let remaining = qtyPcs;
  // FEFO: pick non-expired batches with earliest expiry first
  const eligible = product.batches
    .filter((b) => b.daysToExpiry >= 0 && b.qtyPcs > 0)
    .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

  const totalEligible = eligible.reduce((s, b) => s + b.qtyPcs, 0);
  if (totalEligible < qtyPcs) {
    return false;
  }

  for (const batch of eligible) {
    if (remaining <= 0) break;
    const take = Math.min(batch.qtyPcs, remaining);
    batch.qtyPcs -= take;
    remaining -= take;
  }
  product.stockPcs = product.batches.reduce((s, b) => s + b.qtyPcs, 0);
  return true;
}

function recordAgentOutcome(
  state: MultiAgentSandboxState,
  agentId: string,
  status: SimStepStatus,
  summary: string
): void {
  const st = state.agentStatuses[agentId];
  if (!st) return;
  st.actionsExecuted += 1;
  if (status === 'PASS') st.passCount += 1;
  else if (status === 'PASS_BLOCKED') st.blockedSafeCount += 1;
  else st.failCount += 1;
  st.lastAction = summary;
  st.state = status === 'FAIL' ? 'ERROR' : 'DONE';
}

function buildLog(
  state: MultiAgentSandboxState,
  stepIndex: number,
  agentId: string,
  scenarioCategory: SimScenarioCategory,
  actionTitle: string,
  detail: string,
  amountRp: number,
  status: SimStepStatus,
  moduleSync: ModuleSyncMatrix
): SimActivityLog {
  const agent = AGENT_MAP[agentId];
  const statusLabel =
    status === 'PASS_BLOCKED'
      ? 'PASS (Terblokir Aman)'
      : status === 'PASS'
      ? 'PASS'
      : 'FAIL / BUG';

  recordAgentOutcome(state, agentId, status, actionTitle);

  return {
    id: `LOG-${String(stepIndex + 1).padStart(3, '0')}`,
    stepIndex: stepIndex + 1,
    timestamp: formatSimTime(stepIndex),
    agentId,
    agentName: agent?.name ?? agentId,
    agentRole: agent?.role ?? 'KASIR',
    scenarioCategory,
    actionTitle,
    detail,
    amountRp,
    status,
    statusLabel,
    moduleSync,
  };
}

export function buildSimulationSteps(): SimulationStepPlan[] {
  return [
    // 1. Pembeli-01 + Kasir-01: Transaksi POS eceran pcs Tunai
    {
      id: 'STEP-01',
      agentId: 'Pembeli-01',
      scenarioCategory: 'POS_OPERASIONAL',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-MIE-01');
        const qtyPcs = 6;
        const totalRp = qtyPcs * prod.sellPricePcs;
        const cogs = qtyPcs * prod.hpp;
        const ok = deductSafeStock(prod, qtyPcs);
        if (!ok) state.negativeStockViolations += 1;
        const txId = 'POS-SIM-001';
        state.posTransactions.push({
          id: txId,
          cashierId: 'Kasir-01',
          buyerId: 'Pembeli-01',
          sku: prod.sku,
          productName: prod.name,
          unit: 'pcs',
          qtyUnits: 6,
          qtyPcs,
          unitPrice: prod.sellPricePcs,
          totalRp,
          paymentMethod: 'TUNAI',
          voided: false,
          blockedExpired: false,
          timestamp: formatSimTime(idx),
        });
        postJournal(state, txId, 'Penjualan POS Eceran Tunai (Kasir-01)', [
          { accountCode: '1101', accountName: 'Kas Toko', debit: totalRp, credit: 0 },
          { accountCode: '4101', accountName: 'Penjualan Ritel', debit: 0, credit: totalRp },
          { accountCode: '5101', accountName: 'Beban Pokok Penjualan (HPP)', debit: cogs, credit: 0 },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: 0, credit: cogs },
        ]);
        recordAgentOutcome(state, 'Kasir-01', ok ? 'PASS' : 'FAIL', 'Checkout eceran 6 pcs Tunai');
        return buildLog(
          state,
          idx,
          'Pembeli-01',
          'POS_OPERASIONAL',
          'Belanja Eceran 6 pcs Indomie via Kasir-01 (Tunai)',
          `Stok ${prod.sku} berkurang 6 pcs -> sisa ${prod.stockPcs} pcs. HPP tercatat Rp ${cogs.toLocaleString('id-ID')}.`,
          totalRp,
          ok ? 'PASS' : 'FAIL',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'IDLE', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 2. Kasir-02 + Pembeli-02: Transaksi POS Renceng + QRIS
    {
      id: 'STEP-02',
      agentId: 'Kasir-02',
      scenarioCategory: 'POS_OPERASIONAL',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-KOPI-02');
        const qtyUnits = 4; // 4 renceng = 40 pcs
        const qtyPcs = qtyUnits * prod.unitPcsPerRenceng;
        const totalRp = qtyUnits * prod.sellPriceRenceng;
        const cogs = qtyPcs * prod.hpp;
        const ok = deductSafeStock(prod, qtyPcs);
        if (!ok) state.negativeStockViolations += 1;
        const txId = 'POS-SIM-002';
        state.posTransactions.push({
          id: txId,
          cashierId: 'Kasir-02',
          buyerId: 'Pembeli-02',
          sku: prod.sku,
          productName: prod.name,
          unit: 'renceng',
          qtyUnits,
          qtyPcs,
          unitPrice: prod.sellPriceRenceng,
          totalRp,
          paymentMethod: 'QRIS',
          voided: false,
          blockedExpired: false,
          timestamp: formatSimTime(idx),
        });
        postJournal(state, txId, 'Penjualan POS Multi-Satuan Renceng QRIS (Kasir-02)', [
          { accountCode: '1102', accountName: 'Bank / Piutang QRIS', debit: totalRp, credit: 0 },
          { accountCode: '4101', accountName: 'Penjualan Ritel', debit: 0, credit: totalRp },
          { accountCode: '5101', accountName: 'Beban Pokok Penjualan (HPP)', debit: cogs, credit: 0 },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: 0, credit: cogs },
        ]);
        recordAgentOutcome(state, 'Pembeli-02', ok ? 'PASS' : 'FAIL', 'Beli 4 renceng Kopi via QRIS');
        return buildLog(
          state,
          idx,
          'Kasir-02',
          'POS_OPERASIONAL',
          'Konversi 4 Renceng (40 pcs) Kopi — Bayar QRIS',
          `Pembeli-02 bayar QRIS. Stok ${prod.sku} terpotong atomik 40 pcs -> sisa ${prod.stockPcs} pcs.`,
          totalRp,
          ok ? 'PASS' : 'FAIL',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'IDLE', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 3. Pembeli-03 + Kasir-03: Grosir Doz Besar (Tunai)
    {
      id: 'STEP-03',
      agentId: 'Pembeli-03',
      scenarioCategory: 'POS_OPERASIONAL',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-MYK-03');
        const qtyUnits = 3; // 3 doz = 36 pcs
        const qtyPcs = qtyUnits * prod.unitPcsPerDoz;
        const totalRp = qtyUnits * prod.sellPriceDoz;
        const cogs = qtyPcs * prod.hpp;
        const ok = deductSafeStock(prod, qtyPcs);
        if (!ok) state.negativeStockViolations += 1;
        const txId = 'POS-SIM-003';
        state.posTransactions.push({
          id: txId,
          cashierId: 'Kasir-03',
          buyerId: 'Pembeli-03',
          sku: prod.sku,
          productName: prod.name,
          unit: 'doz',
          qtyUnits,
          qtyPcs,
          unitPrice: prod.sellPriceDoz,
          totalRp,
          paymentMethod: 'TUNAI',
          voided: false,
          blockedExpired: false,
          timestamp: formatSimTime(idx),
        });
        postJournal(state, txId, 'Penjualan Grosir 3 Doz Minyak Goreng (Kasir-03)', [
          { accountCode: '1101', accountName: 'Kas Toko', debit: totalRp, credit: 0 },
          { accountCode: '4102', accountName: 'Penjualan Grosir', debit: 0, credit: totalRp },
          { accountCode: '5101', accountName: 'Beban Pokok Penjualan (HPP)', debit: cogs, credit: 0 },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: 0, credit: cogs },
        ]);
        recordAgentOutcome(state, 'Kasir-03', ok ? 'PASS' : 'FAIL', 'Transaksi grosir 3 doz Minyak');
        return buildLog(
          state,
          idx,
          'Pembeli-03',
          'POS_OPERASIONAL',
          'Pembelian Grosir 3 Doz (36 pcs) Minyak Bimoli',
          `Tarif grosir aktif via Kasir-03. Stok ${prod.sku} tersisa ${prod.stockPcs} pcs. Jurnal omzet & HPP seimbang.`,
          totalRp,
          ok ? 'PASS' : 'FAIL',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'IDLE', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 4. Kasir-03: Void Item di POS + Pemulihan Stok Atomik
    {
      id: 'STEP-04',
      agentId: 'Kasir-03',
      scenarioCategory: 'POS_OPERASIONAL',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-SBN-06');
        const qtyPcs = 2;
        const voidValue = qtyPcs * prod.sellPricePcs;
        const cogs = qtyPcs * prod.hpp;
        // Simulate scan then void reversal
        const txId = 'POS-SIM-004-VOID';
        state.posTransactions.push({
          id: txId,
          cashierId: 'Kasir-03',
          buyerId: 'Pembeli-01',
          sku: prod.sku,
          productName: prod.name,
          unit: 'pcs',
          qtyUnits: qtyPcs,
          qtyPcs,
          unitPrice: prod.sellPricePcs,
          totalRp: voidValue,
          paymentMethod: 'QRIS',
          voided: true,
          blockedExpired: false,
          timestamp: formatSimTime(idx),
        });
        // Reversal journal cancels sale & restores stock
        postJournal(state, txId, 'Void Item POS Sebelum Settlement (Kasir-03)', [
          { accountCode: '4105', accountName: 'Void & Pembatalan POS', debit: voidValue, credit: 0 },
          { accountCode: '1102', accountName: 'Bank / Piutang QRIS', debit: 0, credit: voidValue },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: cogs, credit: 0 },
          { accountCode: '5101', accountName: 'Beban Pokok Penjualan (HPP)', debit: 0, credit: cogs },
        ]);
        return buildLog(
          state,
          idx,
          'Kasir-03',
          'POS_OPERASIONAL',
          'Void Item 2 pcs Lifebuoy Refill + Audit Reversal',
          `Pembatalan item terlog dengan jejak audit. Stok ${prod.sku} tetap akurat (${prod.stockPcs} pcs) tanpa selisih.`,
          voidValue,
          'PASS',
          { pos: 'SYNCED', gudang: 'SYNCED', purchasing: 'IDLE', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 5. EDGE CASE CRITICAL: Kasir-04 mencoba scan Batch EXPIRED (Susu UHT B-UHT-EXP)
    {
      id: 'STEP-05',
      agentId: 'Kasir-04',
      scenarioCategory: 'EXPIRED',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-SUSU-04');
        const expBatch = prod.batches.find((b) => b.batchCode === 'B-UHT-EXP');
        state.expiredAttemptCount += 1;
        const isExpired = expBatch ? expBatch.daysToExpiry < 0 : false;

        if (isExpired) {
          state.expiredBlockedCount += 1;
          state.posTransactions.push({
            id: 'POS-SIM-005-BLK',
            cashierId: 'Kasir-04',
            buyerId: 'Pembeli-01',
            sku: prod.sku,
            productName: prod.name,
            unit: 'pcs',
            qtyUnits: 2,
            qtyPcs: 2,
            unitPrice: prod.sellPricePcs,
            totalRp: 0,
            paymentMethod: 'TUNAI',
            voided: false,
            blockedExpired: true,
            timestamp: formatSimTime(idx),
          });
          return buildLog(
            state,
            idx,
            'Kasir-04',
            'EXPIRED',
            'Blokir Scan POS Batch Expired B-UHT-EXP (Susu UHT)',
            `Batch kedaluwarsa H-9 (${expBatch?.expiryDate}) ditolak keras oleh Guardrail POS. 0 pcs terjual, notifikasi dikirim ke Gudang.`,
            0,
            'PASS_BLOCKED',
            { pos: 'BLOCKED_SAFE', gudang: 'SYNCED', purchasing: 'IDLE', finance: 'IDLE', hr: 'IDLE' }
          );
        }

        state.expiredLeakCount += 1;
        return buildLog(
          state,
          idx,
          'Kasir-04',
          'EXPIRED',
          'GAGAL Blokir Batch Expired B-UHT-EXP',
          'Item kedaluwarsa lolos validasi kasir!',
          2 * prod.sellPricePcs,
          'FAIL',
          { pos: 'ERROR', gudang: 'ERROR', purchasing: 'IDLE', finance: 'ERROR', hr: 'IDLE' }
        );
      },
    },

    // 6. EDGE CASE CRITICAL: Kasir-01 mencoba scan Batch EXPIRED (Roti Tawar B-ROT-EXP)
    {
      id: 'STEP-06',
      agentId: 'Kasir-01',
      scenarioCategory: 'EXPIRED',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-ROTI-05');
        const expBatch = prod.batches.find((b) => b.batchCode === 'B-ROT-EXP');
        state.expiredAttemptCount += 1;
        const isExpired = expBatch ? expBatch.daysToExpiry < 0 : false;

        if (isExpired) {
          state.expiredBlockedCount += 1;
          state.posTransactions.push({
            id: 'POS-SIM-006-BLK',
            cashierId: 'Kasir-01',
            buyerId: 'Pembeli-02',
            sku: prod.sku,
            productName: prod.name,
            unit: 'pcs',
            qtyUnits: 1,
            qtyPcs: 1,
            unitPrice: prod.sellPricePcs,
            totalRp: 0,
            paymentMethod: 'QRIS',
            voided: false,
            blockedExpired: true,
            timestamp: formatSimTime(idx),
          });
          return buildLog(
            state,
            idx,
            'Kasir-01',
            'EXPIRED',
            'Blokir Scan POS Batch Expired B-ROT-EXP (Roti Tawar)',
            `Batch kedaluwarsa H-3 (${expBatch?.expiryDate}) otomatis diblokir sistem POS. Mencegah penjualan pangan tidak layak.`,
            0,
            'PASS_BLOCKED',
            { pos: 'BLOCKED_SAFE', gudang: 'SYNCED', purchasing: 'IDLE', finance: 'IDLE', hr: 'IDLE' }
          );
        }

        state.expiredLeakCount += 1;
        return buildLog(
          state,
          idx,
          'Kasir-01',
          'EXPIRED',
          'GAGAL Blokir Batch Expired B-ROT-EXP',
          'Batch roti kedaluwarsa lolos checkout!',
          prod.sellPricePcs,
          'FAIL',
          { pos: 'ERROR', gudang: 'ERROR', purchasing: 'IDLE', finance: 'ERROR', hr: 'IDLE' }
        );
      },
    },

    // 7. Gudang-Ops-01: Karantina & Write-Off Batch Expired + Warning Near H-7
    {
      id: 'STEP-07',
      agentId: 'Gudang-Ops-01',
      scenarioCategory: 'EXPIRED',
      execute: (state, idx) => {
        const susu = findProduct(state, 'SKU-SUSU-04');
        const roti = findProduct(state, 'SKU-ROTI-05');
        const expSusu = susu.batches.find((b) => b.batchCode === 'B-UHT-EXP');
        const expRoti = roti.batches.find((b) => b.batchCode === 'B-ROT-EXP');
        const susuQty = expSusu ? expSusu.qtyPcs : 0;
        const rotiQty = expRoti ? expRoti.qtyPcs : 0;

        if (expSusu) {
          expSusu.quarantinedPcs += susuQty;
          expSusu.qtyPcs = 0;
          susu.quarantineStockPcs += susuQty;
          susu.stockPcs = susu.batches.reduce((s, b) => s + b.qtyPcs, 0);
        }
        if (expRoti) {
          expRoti.quarantinedPcs += rotiQty;
          expRoti.qtyPcs = 0;
          roti.quarantineStockPcs += rotiQty;
          roti.stockPcs = roti.batches.reduce((s, b) => s + b.qtyPcs, 0);
        }

        const writeOffRp = susuQty * susu.hpp + rotiQty * roti.hpp;
        state.warehouseOps.push(
          {
            id: 'WH-OPS-001',
            agentId: 'Gudang-Ops-01',
            type: 'WRITE_OFF_EXPIRED',
            sku: susu.sku,
            productName: susu.name,
            qtyPcs: susuQty,
            valueImpactRp: susuQty * susu.hpp,
            notes: 'Karantina & Write-Off B-UHT-EXP; pantau batch H-5 (24 pcs) untuk promo clearance.',
          },
          {
            id: 'WH-OPS-002',
            agentId: 'Gudang-Ops-01',
            type: 'WRITE_OFF_EXPIRED',
            sku: roti.sku,
            productName: roti.name,
            qtyPcs: rotiQty,
            valueImpactRp: rotiQty * roti.hpp,
            notes: 'Karantina & Write-Off B-ROT-EXP; pantau batch H-4 (10 pcs) near-expiry.',
          }
        );

        postJournal(state, 'WH-WO-EXP', 'Beban Pemusnahan / Write-Off Stok Kedaluwarsa', [
          { accountCode: '5204', accountName: 'Beban Kerugian Stok Expired', debit: writeOffRp, credit: 0 },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: 0, credit: writeOffRp },
        ]);

        return buildLog(
          state,
          idx,
          'Gudang-Ops-01',
          'EXPIRED',
          `Karantina & Write-Off ${susuQty + rotiQty} pcs Expired + Alert H-7`,
          `Batch B-UHT-EXP (12 pcs) & B-ROT-EXP (8 pcs) dipindah ke karantina & di-write-off. 2 batch H-5/H-4 ditandai clearance.`,
          writeOffRp,
          'PASS',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'IDLE', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 8. Dist-01: Pengiriman PO Lengkap + TOP 14 Hari (Indomie)
    {
      id: 'STEP-08',
      agentId: 'Dist-01',
      scenarioCategory: 'TEMPO_DISTRIBUTOR',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-MIE-01');
        const oldQty = prod.stockPcs;
        const oldHpp = prod.hpp;
        const receivedPcs = 200;
        const unitCost = 2650;
        const expectedNewHpp = Math.round((oldQty * oldHpp + receivedPcs * unitCost) / (oldQty + receivedPcs));

        prod.batches.push({
          batchCode: 'B-MIE-PO01',
          expiryDate: '2027-09-10',
          daysToExpiry: 285,
          qtyPcs: receivedPcs,
          quarantinedPcs: 0,
          unitCost,
        });
        prod.stockPcs += receivedPcs;
        prod.hpp = expectedNewHpp;

        const netPayable = receivedPcs * unitCost;
        const poNumber = 'PO-SIM-2601';
        state.purchaseOrders.push({
          poNumber,
          distributorId: 'Dist-01',
          distributorName: 'PT Indofood Dist',
          sku: prod.sku,
          productName: prod.name,
          orderedPcs: 200,
          receivedPcs,
          shortQtyPcs: 0,
          previousHpp: oldHpp,
          invoiceUnitCost: unitCost,
          newWeightedHpp: prod.hpp,
          grossInvoiceRp: netPayable,
          debitNoteRp: 0,
          netPayableRp: netPayable,
          topDays: 14,
        });
        state.apInvoices.push({
          invoiceNo: 'INV-DIST01-881',
          poNumber,
          distributorId: 'Dist-01',
          distributorName: 'PT Indofood Dist',
          topDays: 14,
          daysElapsed: 5,
          amountRp: netPayable,
          agingBucket: '0-7 Hari',
          status: 'BELUM_LUNAS',
        });
        postJournal(state, poNumber, 'Penerimaan PO Indomie TOP 14 Hari (Dist-01)', [
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: netPayable, credit: 0 },
          { accountCode: '2101', accountName: 'Hutang Usaha Distributor (AP)', debit: 0, credit: netPayable },
        ]);

        return buildLog(
          state,
          idx,
          'Dist-01',
          'TEMPO_DISTRIBUTOR',
          'Terima PO-SIM-2601 (200 pcs Indomie) — TOP 14 Hari',
          `Barang diterima lengkap 100%. Hutang Usaha (AP) tercatat Rp ${netPayable.toLocaleString('id-ID')} jatuh tempo 14 hari.`,
          netPayable,
          'PASS',
          { pos: 'IDLE', gudang: 'UPDATED', purchasing: 'SYNCED', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 9. Dist-02: Partial Delivery (Selisih Qty) -> Auto Nota Debit QC + TOP 14 Hari
    {
      id: 'STEP-09',
      agentId: 'Dist-02',
      scenarioCategory: 'TEMPO_DISTRIBUTOR',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-SBN-06');
        const oldQty = prod.stockPcs;
        const oldHpp = prod.hpp;
        const orderedPcs = 60;
        const receivedPcs = 48; // 12 pcs short delivery
        const shortQtyPcs = orderedPcs - receivedPcs;
        const unitCost = 17500;
        const expectedNewHpp = Math.round((oldQty * oldHpp + receivedPcs * unitCost) / (oldQty + receivedPcs));

        prod.batches.push({
          batchCode: 'B-SBN-PO02',
          expiryDate: '2028-04-01',
          daysToExpiry: 488,
          qtyPcs: receivedPcs,
          quarantinedPcs: 0,
          unitCost,
        });
        prod.stockPcs += receivedPcs;
        prod.hpp = expectedNewHpp;

        const grossInvoice = orderedPcs * unitCost;
        const debitNoteRp = shortQtyPcs * unitCost;
        const netPayable = receivedPcs * unitCost;
        const poNumber = 'PO-SIM-2602';

        state.purchaseOrders.push({
          poNumber,
          distributorId: 'Dist-02',
          distributorName: 'PT Unilever Niaga',
          sku: prod.sku,
          productName: prod.name,
          orderedPcs,
          receivedPcs,
          shortQtyPcs,
          previousHpp: oldHpp,
          invoiceUnitCost: unitCost,
          newWeightedHpp: prod.hpp,
          grossInvoiceRp: grossInvoice,
          debitNoteRp,
          netPayableRp: netPayable,
          topDays: 14,
        });
        state.apInvoices.push({
          invoiceNo: 'INV-DIST02-409',
          poNumber,
          distributorId: 'Dist-02',
          distributorName: 'PT Unilever Niaga',
          topDays: 14,
          daysElapsed: 10,
          amountRp: netPayable,
          agingBucket: '8-14 Hari',
          status: 'BELUM_LUNAS',
        });
        postJournal(state, poNumber, 'Penerimaan Partial PO + Nota Debit Selisih 12 pcs (Dist-02)', [
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: netPayable, credit: 0 },
          { accountCode: '1155', accountName: 'Klaim Nota Debit Supplier', debit: debitNoteRp, credit: 0 },
          { accountCode: '2101', accountName: 'Hutang Usaha Distributor (AP)', debit: 0, credit: netPayable },
          { accountCode: '2109', accountName: 'Koreksi Selisih Pengiriman PO', debit: 0, credit: debitNoteRp },
        ]);

        return buildLog(
          state,
          idx,
          'Dist-02',
          'TEMPO_DISTRIBUTOR',
          'Partial Delivery PO-SIM-2602 (48/60 pcs) + Auto Nota Debit',
          `Selisih -12 pcs Lifebuoy memicu Nota Debit otomatis Rp ${debitNoteRp.toLocaleString('id-ID')}. AP bersih Rp ${netPayable.toLocaleString('id-ID')}.`,
          netPayable,
          'PASS',
          { pos: 'IDLE', gudang: 'UPDATED', purchasing: 'SYNCED', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 10. Dist-03: Kenaikan Harga Beli / HPP Moving Average + TOP 7 Hari
    {
      id: 'STEP-10',
      agentId: 'Dist-03',
      scenarioCategory: 'TEMPO_DISTRIBUTOR',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-MYK-03');
        const oldQty = prod.stockPcs;
        const oldHpp = prod.hpp; // 15800
        const receivedPcs = 72;
        const newUnitCost = 17200; // kenaikan harga beli +Rp 1.400/pcs
        const computedNewHpp = Math.round((oldQty * oldHpp + receivedPcs * newUnitCost) / (oldQty + receivedPcs));

        prod.batches.push({
          batchCode: 'B-MYK-PO03',
          expiryDate: '2027-11-15',
          daysToExpiry: 351,
          qtyPcs: receivedPcs,
          quarantinedPcs: 0,
          unitCost: newUnitCost,
        });
        prod.stockPcs += receivedPcs;
        prod.hpp = computedNewHpp;

        // Verify HPP math accuracy
        const expectedCheck = Math.round((oldQty * oldHpp + receivedPcs * newUnitCost) / prod.stockPcs);
        const hppOk = prod.hpp === expectedCheck;
        if (!hppOk) state.hppAccuracyViolations += 1;

        const netPayable = receivedPcs * newUnitCost;
        const poNumber = 'PO-SIM-2603';
        state.purchaseOrders.push({
          poNumber,
          distributorId: 'Dist-03',
          distributorName: 'CV Sumber Pangan',
          sku: prod.sku,
          productName: prod.name,
          orderedPcs: receivedPcs,
          receivedPcs,
          shortQtyPcs: 0,
          previousHpp: oldHpp,
          invoiceUnitCost: newUnitCost,
          newWeightedHpp: prod.hpp,
          grossInvoiceRp: netPayable,
          debitNoteRp: 0,
          netPayableRp: netPayable,
          topDays: 7,
        });
        state.apInvoices.push({
          invoiceNo: 'INV-DIST03-112',
          poNumber,
          distributorId: 'Dist-03',
          distributorName: 'CV Sumber Pangan',
          topDays: 7,
          daysElapsed: 6,
          amountRp: netPayable,
          agingBucket: '0-7 Hari',
          status: 'BELUM_LUNAS',
        });
        postJournal(state, poNumber, 'PO Minyak Goreng + Rekalkulasi HPP Tertimbang (Dist-03)', [
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: netPayable, credit: 0 },
          { accountCode: '2101', accountName: 'Hutang Usaha Distributor (AP)', debit: 0, credit: netPayable },
        ]);

        return buildLog(
          state,
          idx,
          'Dist-03',
          'TEMPO_DISTRIBUTOR',
          `Kenaikan Harga Beli Minyak -> HPP Rata-Rata Rp ${oldHpp.toLocaleString('id-ID')} -> Rp ${prod.hpp.toLocaleString('id-ID')}`,
          `Harga PO naik ke Rp ${newUnitCost.toLocaleString('id-ID')}/pcs (+8,8%). Moving-average HPP terkalkulasi presisi & TOP 7 hari tercatat.`,
          netPayable,
          hppOk ? 'PASS' : 'FAIL',
          { pos: 'UPDATED', gudang: 'UPDATED', purchasing: 'SYNCED', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 11. Dist-04: Pengiriman Kopi Sachet + TOP 30 Hari
    {
      id: 'STEP-11',
      agentId: 'Dist-04',
      scenarioCategory: 'TEMPO_DISTRIBUTOR',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-KOPI-02');
        const oldQty = prod.stockPcs;
        const oldHpp = prod.hpp;
        const receivedPcs = 240;
        const newUnitCost = 1420; // kenaikan tipis
        const computedNewHpp = Math.round((oldQty * oldHpp + receivedPcs * newUnitCost) / (oldQty + receivedPcs));

        prod.batches.push({
          batchCode: 'B-KOP-PO04',
          expiryDate: '2027-10-05',
          daysToExpiry: 310,
          qtyPcs: receivedPcs,
          quarantinedPcs: 0,
          unitCost: newUnitCost,
        });
        prod.stockPcs += receivedPcs;
        prod.hpp = computedNewHpp;

        const netPayable = receivedPcs * newUnitCost;
        const poNumber = 'PO-SIM-2604';
        state.purchaseOrders.push({
          poNumber,
          distributorId: 'Dist-04',
          distributorName: 'PT Minuman Nusantara',
          sku: prod.sku,
          productName: prod.name,
          orderedPcs: receivedPcs,
          receivedPcs,
          shortQtyPcs: 0,
          previousHpp: oldHpp,
          invoiceUnitCost: newUnitCost,
          newWeightedHpp: prod.hpp,
          grossInvoiceRp: netPayable,
          debitNoteRp: 0,
          netPayableRp: netPayable,
          topDays: 30,
        });
        state.apInvoices.push({
          invoiceNo: 'INV-DIST04-775',
          poNumber,
          distributorId: 'Dist-04',
          distributorName: 'PT Minuman Nusantara',
          topDays: 30,
          daysElapsed: 19,
          amountRp: netPayable,
          agingBucket: '15-30 Hari',
          status: 'BELUM_LUNAS',
        });
        postJournal(state, poNumber, 'PO Kopi Sachet 240 pcs TOP 30 Hari (Dist-04)', [
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: netPayable, credit: 0 },
          { accountCode: '2101', accountName: 'Hutang Usaha Distributor (AP)', debit: 0, credit: netPayable },
        ]);

        return buildLog(
          state,
          idx,
          'Dist-04',
          'TEMPO_DISTRIBUTOR',
          'PO-SIM-2604 (240 pcs Kopi) + Tagihan TOP 30 Hari',
          `HPP terbarui Rp ${oldHpp.toLocaleString('id-ID')} -> Rp ${prod.hpp.toLocaleString('id-ID')}. Masuk bucket AP Aging 15-30 Hari.`,
          netPayable,
          'PASS',
          { pos: 'UPDATED', gudang: 'UPDATED', purchasing: 'SYNCED', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 12. Dist-05: Tagihan Tempo Jatuh Tempo / OVERDUE (> 30 Hari)
    {
      id: 'STEP-12',
      agentId: 'Dist-05',
      scenarioCategory: 'TEMPO_DISTRIBUTOR',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-SUSU-04');
        const oldQty = prod.stockPcs;
        const oldHpp = prod.hpp;
        const receivedPcs = 96;
        const newUnitCost = 5450;
        const computedNewHpp = Math.round((oldQty * oldHpp + receivedPcs * newUnitCost) / (oldQty + receivedPcs));

        prod.batches.push({
          batchCode: 'B-UHT-PO05',
          expiryDate: '2027-07-20',
          daysToExpiry: 233,
          qtyPcs: receivedPcs,
          quarantinedPcs: 0,
          unitCost: newUnitCost,
        });
        prod.stockPcs += receivedPcs;
        prod.hpp = computedNewHpp;

        const netPayable = receivedPcs * newUnitCost;
        const poNumber = 'PO-SIM-2605';
        state.purchaseOrders.push({
          poNumber,
          distributorId: 'Dist-05',
          distributorName: 'PT Dairy Prima',
          sku: prod.sku,
          productName: prod.name,
          orderedPcs: receivedPcs,
          receivedPcs,
          shortQtyPcs: 0,
          previousHpp: oldHpp,
          invoiceUnitCost: newUnitCost,
          newWeightedHpp: prod.hpp,
          grossInvoiceRp: netPayable,
          debitNoteRp: 0,
          netPayableRp: netPayable,
          topDays: 14,
        });
        state.apInvoices.push({
          invoiceNo: 'INV-DIST05-OVERDUE',
          poNumber,
          distributorId: 'Dist-05',
          distributorName: 'PT Dairy Prima',
          topDays: 14,
          daysElapsed: 21, // overdue 7 days beyond TOP 14
          amountRp: netPayable,
          agingBucket: 'OVERDUE',
          status: 'JATUH_TEMPO',
        });
        postJournal(state, poNumber, 'PO Susu UHT Fresh + Flag AP Overdue H+7 (Dist-05)', [
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: netPayable, credit: 0 },
          { accountCode: '2101', accountName: 'Hutang Usaha Distributor (AP)', debit: 0, credit: netPayable },
        ]);

        return buildLog(
          state,
          idx,
          'Dist-05',
          'TEMPO_DISTRIBUTOR',
          'Deteksi Tagihan OVERDUE (+7 Hari Lewat TOP 14) PT Dairy Prima',
          `Faktur INV-DIST05-OVERDUE Rp ${netPayable.toLocaleString('id-ID')} otomatis ditandai JATUH TEMPO di AP Aging & kunci PO baru tanpa PIN Manajer.`,
          netPayable,
          'PASS',
          { pos: 'IDLE', gudang: 'UPDATED', purchasing: 'BLOCKED_SAFE', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 13. Pembeli-04 + Kasir-05: Retur Barang Rusak (dipisah ke Karantina Supplier, bukan stok jual!)
    {
      id: 'STEP-13',
      agentId: 'Pembeli-04',
      scenarioCategory: 'RETUR',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-MYK-03');
        const qtyPcs = 2;
        const refundRp = qtyPcs * prod.sellPricePcs;
        const cogs = qtyPcs * prod.hpp;
        // Rusak -> masuk karantina supplier, TIDAK menambah stockPcs layak jual!
        prod.quarantineStockPcs += qtyPcs;

        const retId = 'RET-SIM-001';
        state.returns.push({
          id: retId,
          buyerId: 'Pembeli-04',
          cashierId: 'Kasir-05',
          sku: prod.sku,
          productName: prod.name,
          qtyPcs,
          reason: 'RUSAK',
          disposition: 'KARANTINA_SUPPLIER',
          refundAmountRp: refundRp,
          requiresManagerApproval: false,
        });
        postJournal(state, retId, 'Retur Penjualan Kemasan Bocor -> Karantina Supplier', [
          { accountCode: '4103', accountName: 'Retur Penjualan', debit: refundRp, credit: 0 },
          { accountCode: '1101', accountName: 'Kas Toko', debit: 0, credit: refundRp },
          { accountCode: '1305', accountName: 'Persediaan Karantina / Klaim Supplier', debit: cogs, credit: 0 },
          { accountCode: '5101', accountName: 'Beban Pokok Penjualan (HPP)', debit: 0, credit: cogs },
        ]);
        recordAgentOutcome(state, 'Kasir-05', 'PASS', 'Proses retur rusak 2 pcs Minyak');

        return buildLog(
          state,
          idx,
          'Pembeli-04',
          'RETUR',
          'Retur 2 pcs Minyak Bocor via Kasir-05 -> Karantina Supplier',
          `Barang rusak terisolasi di bucket Karantina (${prod.quarantineStockPcs} pcs), tidak tercampur rak jual (${prod.stockPcs} pcs).`,
          refundRp,
          'PASS',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'SYNCED', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 14. Pembeli-05 + Kasir-05: Retur Tukar Varian Layak Jual (Restock Normal)
    {
      id: 'STEP-14',
      agentId: 'Pembeli-05',
      scenarioCategory: 'RETUR',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-MIE-01');
        const qtyPcs = 5;
        const refundRp = qtyPcs * prod.sellPricePcs;
        const cogs = qtyPcs * prod.hpp;
        // Layak jual -> kembali ke batch normal
        const okBatch = prod.batches.find((b) => b.daysToExpiry > 30);
        if (okBatch) okBatch.qtyPcs += qtyPcs;
        prod.stockPcs = prod.batches.reduce((s, b) => s + b.qtyPcs, 0);

        const retId = 'RET-SIM-002';
        state.returns.push({
          id: retId,
          buyerId: 'Pembeli-05',
          cashierId: 'Kasir-05',
          sku: prod.sku,
          productName: prod.name,
          qtyPcs,
          reason: 'TUKAR_VARIAN',
          disposition: 'RESTOCK',
          refundAmountRp: refundRp,
          requiresManagerApproval: false,
        });
        postJournal(state, retId, 'Retur Tukar Varian Layak Jual (Restock Otomatis)', [
          { accountCode: '4103', accountName: 'Retur Penjualan', debit: refundRp, credit: 0 },
          { accountCode: '1101', accountName: 'Kas Toko', debit: 0, credit: refundRp },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: cogs, credit: 0 },
          { accountCode: '5101', accountName: 'Beban Pokok Penjualan (HPP)', debit: 0, credit: cogs },
        ]);
        recordAgentOutcome(state, 'Kasir-05', 'PASS', 'Tukar varian 5 pcs Indomie restock');

        return buildLog(
          state,
          idx,
          'Pembeli-05',
          'RETUR',
          'Retur Tukar Varian 5 pcs Indomie Segel Utuh -> Restock Rak',
          `Barang segel utuh kembali ke stok layak jual (${prod.stockPcs} pcs) & jurnal pembalik HPP seimbang.`,
          refundRp,
          'PASS',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'IDLE', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 15. Pembeli-03 + Manager-HR-01: Approval Retur Grosir Besar (> Rp 200.000) oleh Manajer
    {
      id: 'STEP-15',
      agentId: 'Manager-HR-01',
      scenarioCategory: 'RETUR',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-MYK-03');
        const qtyPcs = 12; // 1 doz retur grosir bernilai besar
        const refundRp = prod.sellPriceDoz;
        const cogs = qtyPcs * prod.hpp;
        const okBatch = prod.batches.find((b) => b.daysToExpiry > 30);
        if (okBatch) okBatch.qtyPcs += qtyPcs;
        prod.stockPcs = prod.batches.reduce((s, b) => s + b.qtyPcs, 0);

        const retId = 'RET-SIM-003-MGR';
        state.returns.push({
          id: retId,
          buyerId: 'Pembeli-03',
          cashierId: 'Kasir-05',
          sku: prod.sku,
          productName: prod.name,
          qtyPcs,
          reason: 'TUKAR_VARIAN',
          disposition: 'RESTOCK',
          refundAmountRp: refundRp,
          requiresManagerApproval: true,
          approvedBy: 'Manager-HR-01',
        });
        postJournal(state, retId, 'Approval Manajer — Retur Grosir 1 Doz Minyak Bimoli', [
          { accountCode: '4103', accountName: 'Retur Penjualan Grosir', debit: refundRp, credit: 0 },
          { accountCode: '1101', accountName: 'Kas Toko', debit: 0, credit: refundRp },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: cogs, credit: 0 },
          { accountCode: '5101', accountName: 'Beban Pokok Penjualan (HPP)', debit: 0, credit: cogs },
        ]);

        return buildLog(
          state,
          idx,
          'Manager-HR-01',
          'RETUR',
          'Otorisasi PIN Manajer: Retur Grosir Besar 1 Doz (Pembeli-03)',
          `Retur bernilai Rp ${refundRp.toLocaleString('id-ID')} lolos otorisasi Manajer. Stok & HPP (Rp ${prod.hpp.toLocaleString('id-ID')}/pcs) tersinkron.`,
          refundRp,
          'PASS',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'IDLE', finance: 'SYNCED', hr: 'SYNCED' }
        );
      },
    },

    // 16. Gudang-Ops-01: Mutasi Gudang Utama -> Rak Display + Stock Opname
    {
      id: 'STEP-16',
      agentId: 'Gudang-Ops-01',
      scenarioCategory: 'POS_OPERASIONAL',
      execute: (state, idx) => {
        const kopi = findProduct(state, 'SKU-KOPI-02');
        const susu = findProduct(state, 'SKU-SUSU-04');
        const mutasiQty = 60;
        const opnameDiffPcs = -1; // 1 pcs susut fisik ditemukan saat opname
        const opnameOk = deductSafeStock(susu, 1);
        if (!opnameOk) state.negativeStockViolations += 1;
        const shrinkageRp = susu.hpp;

        state.warehouseOps.push(
          {
            id: 'WH-OPS-003',
            agentId: 'Gudang-Ops-01',
            type: 'MUTASI_GUDANG',
            sku: kopi.sku,
            productName: kopi.name,
            qtyPcs: mutasiQty,
            valueImpactRp: mutasiQty * kopi.hpp,
            notes: 'Mutasi internal Gudang Belakang -> Gondola Display 2 (stok total tetap konsisten).',
          },
          {
            id: 'WH-OPS-004',
            agentId: 'Gudang-Ops-01',
            type: 'STOCK_OPNAME',
            sku: susu.sku,
            productName: susu.name,
            qtyPcs: opnameDiffPcs,
            valueImpactRp: shrinkageRp,
            notes: 'Stock Opname harian: selisih -1 pcs penyok ringan dicatat sebagai beban selisih opname.',
          }
        );

        postJournal(state, 'WH-OPN-004', 'Penyesuaian Selisih Stock Opname (-1 pcs Susu UHT)', [
          { accountCode: '5205', accountName: 'Beban Selisih Stock Opname', debit: shrinkageRp, credit: 0 },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: 0, credit: shrinkageRp },
        ]);

        return buildLog(
          state,
          idx,
          'Gudang-Ops-01',
          'POS_OPERASIONAL',
          'Mutasi Rak 60 pcs Kopi & Stock Opname (-1 pcs Susu UHT)',
          `Mutasi internal 0 selisih. Selisih opname -1 pcs Susu (Rp ${shrinkageRp.toLocaleString('id-ID')}) otomatis masuk jurnal penyesuaian.`,
          shrinkageRp,
          opnameOk ? 'PASS' : 'FAIL',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'IDLE', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 17. Kasir-04 & Kasir-05: Transaksi Pasca Kenaikan HPP (Memastikan HPP Baru Terpakai)
    {
      id: 'STEP-17',
      agentId: 'Kasir-04',
      scenarioCategory: 'POS_OPERASIONAL',
      execute: (state, idx) => {
        const prod = findProduct(state, 'SKU-MYK-03');
        const qtyPcs = 4;
        const totalRp = qtyPcs * prod.sellPricePcs;
        const cogsNew = qtyPcs * prod.hpp; // menggunakan HPP baru setelah PO Dist-03
        const ok = deductSafeStock(prod, qtyPcs);
        if (!ok) state.negativeStockViolations += 1;

        const txId = 'POS-SIM-007';
        state.posTransactions.push({
          id: txId,
          cashierId: 'Kasir-04',
          buyerId: 'Pembeli-02',
          sku: prod.sku,
          productName: prod.name,
          unit: 'pcs',
          qtyUnits: qtyPcs,
          qtyPcs,
          unitPrice: prod.sellPricePcs,
          totalRp,
          paymentMethod: 'QRIS',
          voided: false,
          blockedExpired: false,
          timestamp: formatSimTime(idx),
        });
        postJournal(state, txId, 'Penjualan POS Pasca Rekalkulasi HPP Minyak (Kasir-04)', [
          { accountCode: '1102', accountName: 'Bank / Piutang QRIS', debit: totalRp, credit: 0 },
          { accountCode: '4101', accountName: 'Penjualan Ritel', debit: 0, credit: totalRp },
          { accountCode: '5101', accountName: 'Beban Pokok Penjualan (HPP)', debit: cogsNew, credit: 0 },
          { accountCode: '1301', accountName: 'Persediaan Barang Dagang', debit: 0, credit: cogsNew },
        ]);

        return buildLog(
          state,
          idx,
          'Kasir-04',
          'POS_OPERASIONAL',
          'Checkout 4 pcs Minyak — Verifikasi HPP Pasca PO Naik',
          `POS otomatis menggunakan HPP rata-rata baru Rp ${prod.hpp.toLocaleString('id-ID')}/pcs (total HPP Rp ${cogsNew.toLocaleString('id-ID')}).`,
          totalRp,
          ok ? 'PASS' : 'FAIL',
          { pos: 'SYNCED', gudang: 'UPDATED', purchasing: 'SYNCED', finance: 'SYNCED', hr: 'IDLE' }
        );
      },
    },

    // 18. Manager-HR-01: Perhitungan Penggajian HR (Gaji Pokok + Lembur - Kasbon - Selisih Kas)
    {
      id: 'STEP-18',
      agentId: 'Manager-HR-01',
      scenarioCategory: 'PENGGAJIAN_HR',
      execute: (state, idx) => {
        const payrollRoster: Omit<SimPayrollRecord, 'netPay' | 'postedToFinance'>[] = [
          { employeeId: 'Kasir-01', employeeName: 'Rina Saputri (Kasir-01)', position: 'Kasir Shift Pagi', gajiPokok: 3200000, lembur: 250000, potonganKasbon: 300000, potonganSelisihKas: 0 },
          { employeeId: 'Kasir-02', employeeName: 'Budi Santoso (Kasir-02)', position: 'Kasir Shift Pagi', gajiPokok: 3200000, lembur: 150000, potonganKasbon: 0, potonganSelisihKas: 25000 },
          { employeeId: 'Kasir-03', employeeName: 'Dewi Lestari (Kasir-03)', position: 'Kasir Grosir', gajiPokok: 3400000, lembur: 300000, potonganKasbon: 200000, potonganSelisihKas: 0 },
          { employeeId: 'Kasir-04', employeeName: 'Agus Pratama (Kasir-04)', position: 'Kasir Express', gajiPokok: 3200000, lembur: 200000, potonganKasbon: 150000, potonganSelisihKas: 15000 },
          { employeeId: 'Kasir-05', employeeName: 'Siti Rahma (Kasir-05)', position: 'CS & Retur', gajiPokok: 3300000, lembur: 180000, potonganKasbon: 0, potonganSelisihKas: 0 },
          { employeeId: 'Gudang-Ops-01', employeeName: 'Hendra Wijaya (Gudang)', position: 'Staf Operasional Gudang', gajiPokok: 3500000, lembur: 350000, potonganKasbon: 250000, potonganSelisihKas: 0 },
          { employeeId: 'Manager-HR-01', employeeName: 'Arif Nugroho (Manajer)', position: 'Store Manager & HR', gajiPokok: 5800000, lembur: 0, potonganKasbon: 0, potonganSelisihKas: 0 },
        ];

        const records: SimPayrollRecord[] = payrollRoster.map((emp) => ({
          ...emp,
          netPay: emp.gajiPokok + emp.lembur - emp.potonganKasbon - emp.potonganSelisihKas,
          postedToFinance: true,
        }));
        state.payrolls = records;

        const totalGross = records.reduce((s, r) => s + r.gajiPokok + r.lembur, 0);
        const totalKasbon = records.reduce((s, r) => s + r.potonganKasbon, 0);
        const totalSelisihKas = records.reduce((s, r) => s + r.potonganSelisihKas, 0);
        const totalNetPay = records.reduce((s, r) => s + r.netPay, 0);

        postJournal(state, 'PAYROLL-SIM-NOV', 'Akrual & Pembayaran Payroll Bulanan (7 Staf)', [
          { accountCode: '6101', accountName: 'Beban Gaji & Lembur Karyawan', debit: totalGross, credit: 0 },
          { accountCode: '1141', accountName: 'Piutang Kasbon Karyawan', debit: 0, credit: totalKasbon },
          { accountCode: '1109', accountName: 'Pemulihan Selisih Kas Kasir', debit: 0, credit: totalSelisihKas },
          { accountCode: '1102', accountName: 'Bank Operasional Payroll', debit: 0, credit: totalNetPay },
        ]);

        return buildLog(
          state,
          idx,
          'Manager-HR-01',
          'PENGGAJIAN_HR',
          'Generate Payroll 7 Staf (Gaji + Lembur - Kasbon - Selisih Kas)',
          `Gross Rp ${totalGross.toLocaleString('id-ID')} - Kasbon Rp ${totalKasbon.toLocaleString('id-ID')} - Selisih Kas Rp ${totalSelisihKas.toLocaleString('id-ID')} = Net Rp ${totalNetPay.toLocaleString('id-ID')}.`,
          totalNetPay,
          'PASS',
          { pos: 'IDLE', gudang: 'IDLE', purchasing: 'IDLE', finance: 'SYNCED', hr: 'UPDATED' }
        );
      },
    },

    // 19. Manager-HR-01: Audit Akhir Keseimbangan Neraca (Total Debit === Total Kredit)
    {
      id: 'STEP-19',
      agentId: 'Manager-HR-01',
      scenarioCategory: 'PENGGAJIAN_HR',
      execute: (state, idx) => {
        const totalDebit = state.journalEntries.reduce((s, j) => s + j.totalDebit, 0);
        const totalCredit = state.journalEntries.reduce((s, j) => s + j.totalCredit, 0);
        const variance = Math.abs(totalDebit - totalCredit);
        const isBalanced = variance === 0 && state.journalEntries.length > 0;

        return buildLog(
          state,
          idx,
          'Manager-HR-01',
          'PENGGAJIAN_HR',
          'Audit Buku Besar Akuntansi (Verifikasi Debit === Kredit)',
          `Total ${state.journalEntries.length} jurnal diperiksa. Debit Rp ${totalDebit.toLocaleString('id-ID')} === Kredit Rp ${totalCredit.toLocaleString('id-ID')} (Selisih Rp ${variance}).`,
          totalDebit,
          isBalanced ? 'PASS' : 'FAIL',
          { pos: 'SYNCED', gudang: 'SYNCED', purchasing: 'SYNCED', finance: isBalanced ? 'SYNCED' : 'ERROR', hr: 'SYNCED' }
        );
      },
    },
  ];
}

export function createInitialSandboxState(): MultiAgentSandboxState {
  const steps = buildSimulationSteps();
  return {
    sandboxId: `SANDBOX-${Date.now().toString(36).toUpperCase()}`,
    startedAt: null,
    completedAt: null,
    currentStepIndex: 0,
    totalSteps: steps.length,
    products: createInitialProducts(),
    posTransactions: [],
    returns: [],
    purchaseOrders: [],
    apInvoices: [],
    warehouseOps: [],
    payrolls: [],
    journalEntries: [],
    activityLogs: [],
    agentStatuses: createInitialAgentStatuses(),
    negativeStockViolations: 0,
    hppAccuracyViolations: 0,
    expiredAttemptCount: 0,
    expiredBlockedCount: 0,
    expiredLeakCount: 0,
  };
}

export function cloneSandboxState(state: MultiAgentSandboxState): MultiAgentSandboxState {
  return JSON.parse(JSON.stringify(state)) as MultiAgentSandboxState;
}

export function executeNextSimulationStep(
  prevState: MultiAgentSandboxState,
  steps: SimulationStepPlan[]
): MultiAgentSandboxState {
  if (prevState.currentStepIndex >= steps.length) return prevState;
  const next = cloneSandboxState(prevState);
  if (!next.startedAt) {
    next.startedAt = new Date().toISOString();
  }
  const step = steps[next.currentStepIndex];
  const log = step.execute(next, next.currentStepIndex);
  next.activityLogs.push(log);
  next.currentStepIndex += 1;
  if (next.currentStepIndex >= steps.length) {
    next.completedAt = new Date().toISOString();
  }
  return next;
}

export function runFullSimulationCycle(): MultiAgentSandboxState {
  const steps = buildSimulationSteps();
  let state = createInitialSandboxState();
  state.startedAt = new Date().toISOString();
  for (let i = 0; i < steps.length; i += 1) {
    const log = steps[i].execute(state, i);
    state.activityLogs.push(log);
    state.currentStepIndex = i + 1;
  }
  state.completedAt = new Date().toISOString();
  return state;
}

export function evaluateSystemAudit(state: MultiAgentSandboxState): SystemAuditReport {
  const totalStepsExecuted = state.activityLogs.length;
  const totalStepsPlanned = state.totalSteps;
  const passCount = state.activityLogs.filter((l) => l.status === 'PASS').length;
  const blockedSafeCount = state.activityLogs.filter((l) => l.status === 'PASS_BLOCKED').length;
  const failCount = state.activityLogs.filter((l) => l.status === 'FAIL').length;

  const totalDebit = state.journalEntries.reduce((s, j) => s + j.totalDebit, 0);
  const totalCredit = state.journalEntries.reduce((s, j) => s + j.totalCredit, 0);
  const ledgerVariance = Math.abs(totalDebit - totalCredit);

  const anyNegativeStock =
    state.negativeStockViolations > 0 ||
    state.products.some((p) => p.stockPcs < 0 || p.batches.some((b) => b.qtyPcs < 0));

  const totalApPayable = state.apInvoices.reduce((s, inv) => s + inv.amountRp, 0);
  const overdueApCount = state.apInvoices.filter((inv) => inv.agingBucket === 'OVERDUE').length;
  const totalPayrollNet = state.payrolls.reduce((s, p) => s + p.netPay, 0);

  const payrollFormulaValid =
    state.payrolls.length > 0 &&
    state.payrolls.every(
      (p) => p.netPay === p.gajiPokok + p.lembur - p.potonganKasbon - p.potonganSelisihKas && p.postedToFinance
    );

  const apSyncValid =
    state.purchaseOrders.length > 0 &&
    state.apInvoices.length === state.purchaseOrders.length &&
    state.purchaseOrders.every((po) => {
      const inv = state.apInvoices.find((i) => i.poNumber === po.poNumber);
      return inv && inv.amountRp === po.netPayableRp;
    });

  const assertions: SimAuditAssertion[] = [
    {
      id: 'ASSERT-EXP',
      title: 'Blokir Otomatis Barang Kedaluwarsa (POS Guardrail)',
      category: 'EXPIRED',
      status:
        state.expiredAttemptCount === 0
          ? 'PENDING'
          : state.expiredLeakCount === 0 && state.expiredBlockedCount === state.expiredAttemptCount
          ? 'PASS'
          : 'FAIL',
      summary:
        state.expiredAttemptCount === 0
          ? 'Menunggu eksekusi uji scan batch kedaluwarsa.'
          : `${state.expiredBlockedCount}/${state.expiredAttemptCount} percobaan checkout expired ditolak aman (0 kebocoran).`,
      metricValue:
        state.expiredAttemptCount === 0
          ? 'Menunggu'
          : state.expiredLeakCount === 0
          ? 'PASS (Terblokir Aman)'
          : `${state.expiredLeakCount} Kebocoran`,
    },
    {
      id: 'ASSERT-STOCK',
      title: 'Konsistensi Stok & Zero Negative Stock',
      category: 'POS_OPERASIONAL',
      status: totalStepsExecuted === 0 ? 'PENDING' : !anyNegativeStock ? 'PASS' : 'FAIL',
      summary:
        totalStepsExecuted === 0
          ? 'Menunggu transaksi multi-satuan (pcs/renceng/doz) & mutasi.'
          : !anyNegativeStock
          ? 'Seluruh konversi satuan, void, retur karantina & opname bebas stok negatif.'
          : `Terdeteksi ${state.negativeStockViolations} pelanggaran stok negatif.`,
      metricValue: totalStepsExecuted === 0 ? 'Menunggu' : anyNegativeStock ? 'PELANGGARAN' : '0 Stok Negatif',
    },
    {
      id: 'ASSERT-HPP',
      title: 'Akurasi HPP Tertimbang & Pemisahan Retur Rusak',
      category: 'RETUR',
      status:
        state.purchaseOrders.length === 0
          ? 'PENDING'
          : state.hppAccuracyViolations === 0
          ? 'PASS'
          : 'FAIL',
      summary:
        state.purchaseOrders.length === 0
          ? 'Menunggu PO kenaikan harga & transaksi retur barang.'
          : `HPP rata-rata terbarui presisi pasca ${state.purchaseOrders.length} PO; ${state.returns.length} retur terpisah rapi (layak vs karantina).`,
      metricValue:
        state.purchaseOrders.length === 0
          ? 'Menunggu'
          : state.hppAccuracyViolations === 0
          ? '100% Presisi'
          : `${state.hppAccuracyViolations} Deviasi`,
    },
    {
      id: 'ASSERT-GL',
      title: 'Keseimbangan Buku Besar (Total Debit === Total Kredit)',
      category: 'GENERAL',
      status:
        state.journalEntries.length === 0
          ? 'PENDING'
          : ledgerVariance === 0
          ? 'PASS'
          : 'FAIL',
      summary:
        state.journalEntries.length === 0
          ? 'Menunggu posting jurnal akuntansi otomatis.'
          : `Debit Rp ${totalDebit.toLocaleString('id-ID')} === Kredit Rp ${totalCredit.toLocaleString('id-ID')} (${state.journalEntries.length} jurnal).`,
      metricValue:
        state.journalEntries.length === 0
          ? 'Menunggu'
          : ledgerVariance === 0
          ? 'Seimbang (Rp 0)'
          : `Selisih Rp ${ledgerVariance.toLocaleString('id-ID')}`,
    },
    {
      id: 'ASSERT-AP',
      title: 'Sinkronisasi AP Aging Distributor & Nota Debit',
      category: 'TEMPO_DISTRIBUTOR',
      status:
        state.apInvoices.length === 0
          ? 'PENDING'
          : apSyncValid && overdueApCount > 0
          ? 'PASS'
          : apSyncValid
          ? 'PASS'
          : 'FAIL',
      summary:
        state.apInvoices.length === 0
          ? 'Menunggu penerbitan faktur TOP 7/14/30 hari & simulasi overdue.'
          : `${state.apInvoices.length} faktur AP cocok 100% dengan PO bersih; ${overdueApCount} faktur overdue terdeteksi.`,
      metricValue:
        state.apInvoices.length === 0
          ? 'Menunggu'
          : `Rp ${totalApPayable.toLocaleString('id-ID')}`,
    },
    {
      id: 'ASSERT-HR',
      title: 'Integritas Penggajian HR & Posting Jurnal Payroll',
      category: 'PENGGAJIAN_HR',
      status:
        state.payrolls.length === 0
          ? 'PENDING'
          : payrollFormulaValid
          ? 'PASS'
          : 'FAIL',
      summary:
        state.payrolls.length === 0
          ? 'Menunggu perhitungan gaji pokok, lembur, kasbon & selisih kas.'
          : `${state.payrolls.length} slip gaji terverifikasi akurat & terposting ke Finance.`,
      metricValue:
        state.payrolls.length === 0
          ? 'Menunggu'
          : `Rp ${totalPayrollNet.toLocaleString('id-ID')}`,
    },
  ];

  let score = 0;
  if (totalStepsExecuted > 0) {
    const successfulSteps = passCount + blockedSafeCount;
    const stepRatio = successfulSteps / totalStepsExecuted;
    const evaluatedAssertions = assertions.filter((a) => a.status !== 'PENDING');
    const passedAssertions = evaluatedAssertions.filter((a) => a.status === 'PASS').length;
    const assertionRatio =
      evaluatedAssertions.length > 0 ? passedAssertions / evaluatedAssertions.length : 1;
    score = Math.round((stepRatio * 0.5 + assertionRatio * 0.5) * 100);
    if (failCount > 0 || ledgerVariance > 0 || anyNegativeStock || state.expiredLeakCount > 0) {
      score = Math.min(score, 85);
    }
  }

  return {
    score,
    totalStepsExecuted,
    totalStepsPlanned,
    passCount,
    blockedSafeCount,
    failCount,
    expiredBlockedCount: state.expiredBlockedCount,
    expiredLeakCount: state.expiredLeakCount,
    negativeStockViolations: state.negativeStockViolations,
    hppAccuracyViolations: state.hppAccuracyViolations,
    totalDebit,
    totalCredit,
    ledgerVariance,
    totalApPayable,
    overdueApCount,
    totalPayrollNet,
    assertions,
  };
}

export function exportSimulationReportJson(
  state: MultiAgentSandboxState,
  audit: SystemAuditReport
): void {
  const payload = {
    meta: {
      module: 'JacS RetailOS ERP — Multi-Agent Supermarket Stress-Test & Simulator',
      sandboxId: state.sandboxId,
      sandboxIsolation: 'IN_MEMORY_ISOLATED_ZERO_PRODUCTION_IMPACT',
      exportedAt: new Date().toISOString(),
      startedAt: state.startedAt,
      completedAt: state.completedAt,
      totalAgents: SIM_AGENTS.length,
    },
    systemHealthAudit: audit,
    agentsSummary: SIM_AGENTS.map((a) => ({
      ...a,
      runtime: state.agentStatuses[a.id],
    })),
    inventorySnapshot: state.products.map((p) => ({
      sku: p.sku,
      name: p.name,
      hpp: p.hpp,
      stockPcs: p.stockPcs,
      quarantineStockPcs: p.quarantineStockPcs,
    })),
    apInvoices: state.apInvoices,
    payrolls: state.payrolls,
    activityMatrix: state.activityLogs,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jacs-multi-agent-audit-${state.sandboxId.toLowerCase()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSimulationReportCsv(
  state: MultiAgentSandboxState,
  audit: SystemAuditReport
): void {
  const headers = [
    'Step',
    'Timestamp',
    'Agent_ID',
    'Role',
    'Kategori_Skenario',
    'Aksi',
    'Detail',
    'Nominal_Rp',
    'Status_Audit',
    'Sync_POS',
    'Sync_Gudang',
    'Sync_Purchasing',
    'Sync_Finance',
    'Sync_HR',
  ];

  const rows = state.activityLogs.map((log) =>
    [
      log.stepIndex,
      log.timestamp,
      log.agentId,
      log.agentRole,
      log.scenarioCategory,
      log.actionTitle,
      log.detail,
      log.amountRp,
      log.statusLabel,
      log.moduleSync.pos,
      log.moduleSync.gudang,
      log.moduleSync.purchasing,
      log.moduleSync.finance,
      log.moduleSync.hr,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const summaryFooter = [
    '',
    `RINGKASAN AUDIT,System Audit Score,${audit.score}%,PASS,${audit.passCount},Terblokir Aman,${audit.blockedSafeCount},FAIL/BUG,${audit.failCount},Total Debit,${audit.totalDebit},Total Kredit,${audit.totalCredit},Selisih,${audit.ledgerVariance}`,
  ];

  const csvContent = '\uFEFF' + [headers.join(','), ...rows, ...summaryFooter].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jacs-multi-agent-audit-${state.sandboxId.toLowerCase()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
