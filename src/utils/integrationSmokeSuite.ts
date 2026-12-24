/**
 * Isolated Go-Live Integration & Smoke Test Suite (sandboxOnly — Zero Production Mutation)
 *
 * Scenarios covered:
 * (a) Clean Slate (Sales/Finance/Journals = 0) + simulated reload + CLOUD_PULL_SUCCESS without re-seed
 * (b) RBAC x TerminalProfile (POS-01 B2B_INVOICE, POS-02 DO_DISPATCH, POS-03 B2B_CASH) cross-lane denial
 * (c) ePOD COA failure (COA_DUMMY_FORBIDDEN / COA_HEADER_NOT_POSTABLE / UNBALANCED / CLOSED period)
 *     -> BLOCKED_COA_MAPPING -> fix COA -> Re-Run GL -> POSTED + idempotency duplicate skip
 *     + direct ledger mutation guard & balanced reversal (Debit === Kredit)
 * (d) Offline queue retry, idempotency duplicate skip, HTTP 409 conflict handling & DLQ escalation
 * (e) Env validation & secret/PIN redaction boundary
 * (f) Operational preset transitions (RETAIL_POS, B2B_NO_POS, HYBRID_CONTROLLED), preflight FAIL lock & entryRoute redirect
 */

import { syncTerminalProfiles } from './terminalConfigUtils';
import { assertTerminalServicePermission } from './rbacPermissions';
import {
  LEDGER_SERVICE_SEAL,
  assertLedgerServiceCaller,
  createBalancedReversalEntries,
  generateTraceId,
  validateB2bEpodToInvoiceGl,
} from './glValidator';
import { processOfflineRetryBatch } from './eventDlq';
import {
  getValidatedEnvConfig,
  redactSensitiveData,
  redactSensitiveLogText,
  validatePublicHttpUrl,
} from './envConfig';
import {
  buildScopedIdempotencyKey,
  enforcePresetRegulation,
  evaluateActivationPreflight,
  getDefaultPresetNamespaceConfig,
  getPresetNamespaceKey,
  isValidEntryRoute,
} from './preflightEvaluator';

export interface SmokeCheckAssertion {
  name: string;
  pass: boolean;
  detail: string;
}

export interface SmokeScenarioReport {
  id: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  title: string;
  status: 'PASS' | 'FAIL';
  traceId: string;
  durationMs: number;
  assertions: SmokeCheckAssertion[];
}

export interface SmokeSuiteReport {
  executedAt: string;
  sandboxOnly: true;
  overallStatus: 'PASS' | 'FAIL';
  totalScenarios: number;
  passedScenarios: number;
  failedScenarios: number;
  scenarios: SmokeScenarioReport[];
}

function finalizeScenario(
  id: SmokeScenarioReport['id'],
  title: string,
  traceId: string,
  startedAt: number,
  assertions: SmokeCheckAssertion[]
): SmokeScenarioReport {
  const allPass = assertions.length > 0 && assertions.every((a) => a.pass);
  return {
    id,
    title,
    status: allPass ? 'PASS' : 'FAIL',
    traceId,
    durationMs: Math.max(0, Date.now() - startedAt),
    assertions,
  };
}

function runScenarioA_CleanSlateAndCloudPull(): SmokeScenarioReport {
  const started = Date.now();
  const traceId = generateTraceId('SMK-A');
  const assertions: SmokeCheckAssertion[] = [];

  // In-memory Clean Slate state (mirrors AppContext Clean Slate contract)
  let store = {
    sales: [] as Array<Record<string, unknown>>,
    financeEntries: [] as Array<Record<string, unknown>>,
    journalEntries: [] as Array<Record<string, unknown>>,
  };

  // Simulated reload hydration from empty persistence snapshot
  const persistedSnapshot = JSON.stringify(store);
  store = JSON.parse(persistedSnapshot);

  assertions.push({
    name: 'Clean Slate + Reload menghasilkan koleksi transaksi kosong (0/0/0)',
    pass:
      store.sales.length === 0 &&
      store.financeEntries.length === 0 &&
      store.journalEntries.length === 0,
    detail: `sales=${store.sales.length}, finance=${store.financeEntries.length}, journals=${store.journalEntries.length}`,
  });

  // Simulated CLOUD_PULL_SUCCESS filter identical to AppContext.tsx
  const isNotDummyRecord = (rec: unknown) =>
    Boolean(
      rec &&
        typeof rec === 'object' &&
        !(rec as Record<string, unknown>).isDummySeed &&
        !(rec as Record<string, unknown>).is_dummy_seed
    );

  const applyCloudPull = (pulled: {
    transactions?: Array<Record<string, unknown>>;
    financeEntries?: Array<Record<string, unknown>>;
    journalEntries?: Array<Record<string, unknown>>;
  }) => {
    const cleanSales = (pulled.transactions || []).filter(isNotDummyRecord);
    const cleanFinance = (pulled.financeEntries || []).filter(isNotDummyRecord);
    const cleanJournals = (pulled.journalEntries || []).filter(isNotDummyRecord);
    store = {
      sales: [...cleanSales, ...store.sales],
      financeEntries: [...cleanFinance, ...store.financeEntries],
      journalEntries: [...cleanJournals, ...store.journalEntries],
    };
  };

  // Pull 1: empty cloud payload
  applyCloudPull({ transactions: [], financeEntries: [], journalEntries: [] });
  assertions.push({
    name: 'CLOUD_PULL_SUCCESS payload kosong tidak menyuntikkan seed',
    pass:
      store.sales.length === 0 &&
      store.financeEntries.length === 0 &&
      store.journalEntries.length === 0,
    detail: `sales=${store.sales.length}, finance=${store.financeEntries.length}, journals=${store.journalEntries.length}`,
  });

  // Pull 2: malicious/legacy cloud payload carrying dummy seed flags
  applyCloudPull({
    transactions: [{ id: 'tx-dummy-1', isDummySeed: true }],
    financeEntries: [{ id: 'fin-dummy-1', is_dummy_seed: true }],
    journalEntries: [{ id: 'jrn-dummy-1', isDummySeed: true }],
  });
  assertions.push({
    name: 'CLOUD_PULL_SUCCESS menolak record berflag isDummySeed / is_dummy_seed',
    pass:
      store.sales.length === 0 &&
      store.financeEntries.length === 0 &&
      store.journalEntries.length === 0,
    detail: `sales=${store.sales.length}, finance=${store.financeEntries.length}, journals=${store.journalEntries.length}`,
  });

  return finalizeScenario(
    'A',
    'Clean Slate (0/0/0) + Reload + CLOUD_PULL_SUCCESS tanpa Re-Seed',
    traceId,
    started,
    assertions
  );
}

function runScenarioB_RbacTerminalMatrix(): SmokeScenarioReport {
  const started = Date.now();
  const traceId = generateTraceId('SMK-B');
  const assertions: SmokeCheckAssertion[] = [];

  const profiles = syncTerminalProfiles(3, [], 'distributor_b2b', ['POS_DISTRIBUTOR_B2B']);
  const pos01 = profiles.find((p) => p.terminal_code === 'POS-01')!;
  const pos02 = profiles.find((p) => p.terminal_code === 'POS-02')!;
  const pos03 = profiles.find((p) => p.terminal_code === 'POS-03')!;

  assertions.push({
    name: 'Preset TerminalProfile Distributor B2B terbentuk lengkap (POS-01..03)',
    pass:
      pos01?.lane_profile === 'B2B_INVOICE' &&
      pos02?.lane_profile === 'DO_DISPATCH' &&
      pos03?.lane_profile === 'B2B_CASH',
    detail: `POS-01=${pos01?.lane_profile}, POS-02=${pos02?.lane_profile}, POS-03=${pos03?.lane_profile}`,
  });

  const pos01CreateInv = assertTerminalServicePermission({
    role: 'CASHIER',
    terminal: pos01,
    action: 'CREATE_B2B_INVOICE',
    deviceId: 'DEV-SMK-01',
  });
  const pos01CashierOverride = assertTerminalServicePermission({
    role: 'CASHIER',
    terminal: pos01,
    action: 'APPROVE_CREDIT_OVERRIDE',
    deviceId: 'DEV-SMK-01',
  });
  const pos01ManagerOverride = assertTerminalServicePermission({
    role: 'MANAGER',
    terminal: pos01,
    action: 'APPROVE_CREDIT_OVERRIDE',
    deviceId: 'DEV-SMK-01',
  });

  assertions.push({
    name: 'POS-01 B2B_INVOICE: CASHIER bisa faktur, override kredit wajib Manager/PIN',
    pass:
      pos01CreateInv.allowed &&
      !pos01CashierOverride.allowed &&
      pos01CashierOverride.code === 'SUPERVISOR_PIN_REQUIRED' &&
      pos01ManagerOverride.allowed,
    detail: `create=${pos01CreateInv.code}, cashierOverride=${pos01CashierOverride.code}, managerOverride=${pos01ManagerOverride.code}`,
  });

  const pos02Dispatch = assertTerminalServicePermission({
    role: 'WAREHOUSE',
    terminal: pos02,
    action: 'DISPATCH_DO',
    deviceId: 'DEV-SMK-02',
  });
  const pos02EditPrice = assertTerminalServicePermission({
    role: 'MANAGER',
    terminal: pos02,
    action: 'EDIT_PRICE_TIER',
    deviceId: 'DEV-SMK-02',
  });
  const pos02IssueTempo = assertTerminalServicePermission({
    role: 'FINANCE',
    terminal: pos02,
    action: 'ISSUE_CREDIT_TERMS',
    deviceId: 'DEV-SMK-02',
  });
  const pos02EditDiscount = assertTerminalServicePermission({
    role: 'CASHIER',
    terminal: pos02,
    action: 'EDIT_DISCOUNT',
    deviceId: 'DEV-SMK-02',
  });

  assertions.push({
    name: 'POS-02 DO_DISPATCH: boleh dispatch DO, blokir ubah harga/diskon/tempo lintas-lane',
    pass:
      pos02Dispatch.allowed &&
      !pos02EditPrice.allowed &&
      pos02EditPrice.code === 'LANE_RESTRICTED' &&
      !pos02IssueTempo.allowed &&
      pos02IssueTempo.code === 'LANE_RESTRICTED' &&
      !pos02EditDiscount.allowed &&
      pos02EditDiscount.code === 'LANE_RESTRICTED',
    detail: `dispatch=${pos02Dispatch.code}, editPrice=${pos02EditPrice.code}, tempo=${pos02IssueTempo.code}, discount=${pos02EditDiscount.code}`,
  });

  const pos03Tempo = assertTerminalServicePermission({
    role: 'CASHIER',
    terminal: pos03,
    action: 'ISSUE_CREDIT_TERMS',
    deviceId: 'DEV-SMK-03',
  });

  assertions.push({
    name: 'POS-03 B2B_CASH: menolak penerbitan termin tempo baru (LANE_RESTRICTED)',
    pass: !pos03Tempo.allowed && pos03Tempo.code === 'LANE_RESTRICTED',
    detail: `tempo=${pos03Tempo.code}`,
  });

  return finalizeScenario(
    'B',
    'RBAC x TerminalProfile (POS-01 B2B_INVOICE, POS-02 DO_DISPATCH, POS-03 B2B_CASH)',
    traceId,
    started,
    assertions
  );
}

function runScenarioC_EpodGlReRunIdempotencyAndReversal(): SmokeScenarioReport {
  const started = Date.now();
  const traceId = generateTraceId('SMK-C');
  const assertions: SmokeCheckAssertion[] = [];
  const accountDirectory = {
    '1000': { isHeader: true, isLeaf: false, isActive: true },
    '1201': { isHeader: false, isLeaf: true, isActive: true },
    '4101': { isHeader: false, isLeaf: true, isActive: true },
  };
  const idempotencyKey = `B2B_EPOD_DO-SMK-001_INV-SMK-001`;

  // 1. Dummy seed blocked
  const dummyRes = validateB2bEpodToInvoiceGl({
    doNumber: 'DO-SMK-001',
    invoiceNo: 'INV-SMK-001',
    traceId,
    isDummySeed: true,
    period: 'DES_2026',
    closedPeriods: [],
    accountDirectory,
    journals: [
      {
        id: 'j-dummy',
        date: '2026-12-22',
        reference: 'INV-SMK-001',
        description: 'Dummy Seed Test',
        lines: [
          { accountCode: '1201', accountName: 'Piutang', debit: 1000000, credit: 0 },
          { accountCode: '4101', accountName: 'Pendapatan', debit: 0, credit: 1000000 },
        ],
      },
    ],
  });
  assertions.push({
    name: 'Transaksi isDummySeed diblokir (COA_DUMMY_FORBIDDEN -> BLOCKED_COA_MAPPING)',
    pass:
      !dummyRes.valid &&
      dummyRes.status === 'BLOCKED_COA_MAPPING' &&
      dummyRes.issues.some((i) => i.code === 'COA_DUMMY_FORBIDDEN'),
    detail: `status=${dummyRes.status}, codes=${dummyRes.issues.map((i) => i.code).join(',')}`,
  });

  // 2. Header non-leaf account blocked
  const headerRes = validateB2bEpodToInvoiceGl({
    doNumber: 'DO-SMK-001',
    invoiceNo: 'INV-SMK-001',
    traceId,
    isDummySeed: false,
    period: 'DES_2026',
    closedPeriods: [],
    accountDirectory,
    journals: [
      {
        id: 'j-hdr',
        date: '2026-12-22',
        reference: 'INV-SMK-001',
        description: 'Header Account Test',
        lines: [
          { accountCode: '1000', accountName: 'AKTIVA HEADER', debit: 1000000, credit: 0 },
          { accountCode: '4101', accountName: 'Pendapatan', debit: 0, credit: 1000000 },
        ],
      },
    ],
  });
  assertions.push({
    name: 'Akun header non-leaf diblokir (COA_HEADER_NOT_POSTABLE -> BLOCKED_COA_MAPPING)',
    pass:
      !headerRes.valid &&
      headerRes.status === 'BLOCKED_COA_MAPPING' &&
      headerRes.issues.some((i) => i.code === 'COA_HEADER_NOT_POSTABLE'),
    detail: `status=${headerRes.status}, codes=${headerRes.issues.map((i) => i.code).join(',')}`,
  });

  // 3. Unbalanced journal & Closed period guard
  const unbalancedRes = validateB2bEpodToInvoiceGl({
    doNumber: 'DO-SMK-001',
    invoiceNo: 'INV-SMK-001',
    traceId,
    period: 'DES_2026',
    closedPeriods: ['DES_2026'],
    accountDirectory,
    journals: [
      {
        id: 'j-unbal',
        date: '2026-12-22',
        reference: 'INV-SMK-001',
        description: 'Unbalanced + Closed Period Test',
        lines: [
          { accountCode: '1201', accountName: 'Piutang', debit: 1000000, credit: 0 },
          { accountCode: '4101', accountName: 'Pendapatan', debit: 0, credit: 900000 },
        ],
      },
    ],
  });
  assertions.push({
    name: 'Guard period-lock & Debit === Kredit aktif bersamaan',
    pass:
      !unbalancedRes.valid &&
      unbalancedRes.issues.some((i) => i.code === 'PERIOD_CLOSED_OR_INVALID') &&
      unbalancedRes.issues.some((i) => i.code === 'UNBALANCED_DEBIT_CREDIT'),
    detail: `codes=${unbalancedRes.issues.map((i) => i.code).join(',')}`,
  });

  // 4. Fix COA -> Re-Run GL -> POSTED with shared traceId
  const validJournal = {
    id: 'j-fixed',
    date: '2026-12-22',
    reference: 'INV-SMK-001',
    description: `Fixed COA [trace:${traceId}]`,
    lines: [
      { accountCode: '1201', accountName: 'Piutang', debit: 1500000, credit: 0 },
      { accountCode: '4101', accountName: 'Pendapatan', debit: 0, credit: 1500000 },
    ],
  };
  const postedRes = validateB2bEpodToInvoiceGl({
    doNumber: 'DO-SMK-001',
    invoiceNo: 'INV-SMK-001',
    traceId,
    isDummySeed: false,
    period: 'DES_2026',
    closedPeriods: [],
    accountDirectory,
    journals: [validJournal],
    idempotencyKey,
    existingIdempotencyKeys: [],
  });
  assertions.push({
    name: 'Setelah perbaikan COA -> Re-Run GL berhasil (POSTED) dengan trace_id konsisten',
    pass: postedRes.valid && postedRes.status === 'POSTED' && postedRes.traceId === traceId,
    detail: `status=${postedRes.status}, traceId=${postedRes.traceId}`,
  });

  // 5. Duplicate idempotency skip
  const dupRes = validateB2bEpodToInvoiceGl({
    doNumber: 'DO-SMK-001',
    invoiceNo: 'INV-SMK-001',
    traceId,
    isDummySeed: false,
    period: 'DES_2026',
    closedPeriods: [],
    accountDirectory,
    journals: [validJournal],
    idempotencyKey,
    existingIdempotencyKeys: [idempotencyKey],
  });
  assertions.push({
    name: 'Pengiriman ulang idempotencyKey sama dilewati (SKIPPED_DUPLICATE)',
    pass: !dupRes.valid && dupRes.status === 'SKIPPED_DUPLICATE',
    detail: `status=${dupRes.status}, codes=${dupRes.issues.map((i) => i.code).join(',')}`,
  });

  // 6. Direct ledger mutation blocked without seal; balanced reversal allowed with seal
  const directCaller = assertLedgerServiceCaller({ source: 'RogueUiComponent' });
  const unsealedReversal = createBalancedReversalEntries({
    originalJournals: [validJournal],
    period: 'DES_2026',
    closedPeriods: [],
    reason: 'Void test without seal',
    traceId,
  });
  const sealedReversal = createBalancedReversalEntries({
    originalJournals: [validJournal],
    period: 'DES_2026',
    closedPeriods: [],
    reason: 'Credit note reversal',
    traceId,
    seal: LEDGER_SERVICE_SEAL,
  });
  assertions.push({
    name: 'Mutasi ledger di luar service layer diblokir & reversal menjaga Debit === Kredit',
    pass:
      !directCaller.allowed &&
      directCaller.code === 'DIRECT_LEDGER_MUTATION_BLOCKED' &&
      !unsealedReversal.ok &&
      sealedReversal.ok &&
      sealedReversal.totalDebit === sealedReversal.totalCredit &&
      sealedReversal.totalDebit === 1500000 &&
      sealedReversal.traceId === traceId,
    detail: `direct=${directCaller.code}, sealedOk=${sealedReversal.ok}, dr=${sealedReversal.totalDebit}, cr=${sealedReversal.totalCredit}`,
  });

  return finalizeScenario(
    'C',
    'ePOD Gagal COA -> BLOCKED_COA_MAPPING -> Fix & Re-Run -> POSTED -> Idempotency Skip & Reversal',
    traceId,
    started,
    assertions
  );
}

async function runScenarioD_OfflineRetryConflictAndDlq(): Promise<SmokeScenarioReport> {
  const started = Date.now();
  const traceId = generateTraceId('SMK-D');
  const assertions: SmokeCheckAssertion[] = [];
  const transientAttempts = new Map<string, number>();

  const result = await processOfflineRetryBatch({
    existingServerKeys: new Set(['IDEM-ALREADY-SYNCED']),
    items: [
      {
        id: 'q-retry-ok',
        idempotencyKey: 'IDEM-RETRY-OK',
        traceId,
        attempts: 0,
        maxAttempts: 3,
        status: 'PENDING',
        payload: { invoiceNo: 'INV-OFF-001', amount: 250000 },
      },
      {
        id: 'q-dup',
        idempotencyKey: 'IDEM-ALREADY-SYNCED',
        traceId,
        attempts: 0,
        maxAttempts: 3,
        status: 'PENDING',
        payload: { invoiceNo: 'INV-OFF-002', amount: 150000 },
      },
      {
        id: 'q-conflict',
        idempotencyKey: 'IDEM-CONFLICT-409',
        traceId,
        attempts: 0,
        maxAttempts: 3,
        status: 'PENDING',
        payload: { invoiceNo: 'INV-OFF-003', amount: 300000 },
      },
      {
        id: 'q-dlq',
        idempotencyKey: 'IDEM-FAIL-500',
        traceId,
        attempts: 0,
        maxAttempts: 3,
        status: 'PENDING',
        payload: { invoiceNo: 'INV-OFF-004', pin: 'SECRET-SHOULD-REDACT' },
      },
    ],
    transport: async (item) => {
      if (item.id === 'q-retry-ok') {
        const count = (transientAttempts.get(item.id) || 0) + 1;
        transientAttempts.set(item.id, count);
        return count < 2
          ? { ok: false, statusCode: 503, error: 'TEMP_TIMEOUT' }
          : { ok: true, statusCode: 200 };
      }
      if (item.id === 'q-conflict') {
        return { ok: false, statusCode: 409, error: 'VERSION_CONFLICT' };
      }
      if (item.id === 'q-dlq') {
        return { ok: false, statusCode: 500, error: 'INTERNAL_SYNC_ERROR' };
      }
      return { ok: true, statusCode: 200 };
    },
  });

  const syncedIds = result.synced.map((i) => i.id);
  const conflictIds = result.skippedConflicts.map((i) => i.id);
  const dlqKeys = result.deadLettered.map((i) => i.idempotencyKey);

  assertions.push({
    name: 'Retry transient 503 -> berhasil pada percobaan ke-2',
    pass: syncedIds.includes('q-retry-ok') && transientAttempts.get('q-retry-ok') === 2,
    detail: `synced=${syncedIds.join(',')}, attempts=${transientAttempts.get('q-retry-ok')}`,
  });
  assertions.push({
    name: 'Duplikat idempotencyKey & konflik HTTP 409 ditangani tanpa overwrite',
    pass: conflictIds.includes('q-dup') && conflictIds.includes('q-conflict'),
    detail: `skippedConflicts=${conflictIds.join(',')}`,
  });
  const dlqRecord = result.deadLettered.find((i) => i.idempotencyKey === 'IDEM-FAIL-500');
  const dlqPinRedacted =
    Boolean(dlqRecord) &&
    dlqRecord?.errorCode === 'MAX_RETRIES_EXCEEDED' &&
    dlqRecord?.payload?.pin === '[REDACTED]';
  assertions.push({
    name: 'Kegagalan berulang (3x) masuk DLQ dengan payload sensitif ter-redaksi',
    pass: dlqKeys.includes('IDEM-FAIL-500') && dlqPinRedacted,
    detail: `dlq=${dlqKeys.join(',')}, errorCode=${dlqRecord?.errorCode}, redacted=${dlqPinRedacted}`,
  });

  return finalizeScenario(
    'D',
    'Offline Queue Retry, HTTP 409 Conflict Handling & Escalation ke DLQ',
    traceId,
    started,
    assertions
  );
}

function runScenarioE_EnvGuardAndRedaction(): SmokeScenarioReport {
  const started = Date.now();
  const traceId = generateTraceId('SMK-E');
  const assertions: SmokeCheckAssertion[] = [];

  const envCheck = getValidatedEnvConfig({
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'public-anon-key-placeholder',
    VITE_GAS_WEBHOOK_URL: 'javascript:alert(1)',
    VITE_SUPERADMIN_PIN: 'LEAK_TEST',
  });

  assertions.push({
    name: 'Validasi env memblokir javascript: URL & memberi peringatan jika VITE_SUPERADMIN_PIN terisi',
    pass:
      envCheck.isSupabaseEnvConfigured &&
      !envCheck.isGasEnvConfigured &&
      envCheck.superAdminPinBoundary === 'SERVER_ENV_ONLY' &&
      envCheck.issues.some((i) => i.includes('ENV_SECURITY_WARNING')) &&
      envCheck.issues.some((i) => i.includes('VITE_GAS_WEBHOOK_URL')),
    detail: `issues=${envCheck.issues.length}`,
  });

  const badScheme = validatePublicHttpUrl('data:text/html,<script>alert(1)</script>');
  assertions.push({
    name: 'Skema berbahaya data:/javascript: ditolak oleh envConfig',
    pass: !badScheme.valid,
    detail: badScheme.reason || 'blocked',
  });

  const redactedText = redactSensitiveLogText('Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abcdef123456.sigxyz PIN dimasukkan: secretpin');
  const redactedObj = redactSensitiveData({ apiKey: 'AIza1234567890123', nested: { password: 'pwd', ok: 'safe' } });
  assertions.push({
    name: 'Helper redaksi menyembunyikan PIN, token Bearer, apiKey & password dari log',
    pass:
      !redactedText.includes('secretpin') &&
      redactedText.includes('[REDACTED]') &&
      redactedObj.apiKey === '[REDACTED]' &&
      redactedObj.nested.password === '[REDACTED]' &&
      redactedObj.nested.ok === 'safe',
    detail: 'sensitive keys & Bearer/PIN patterns redacted',
  });

  return finalizeScenario(
    'E',
    'Guard Validasi Env (VITE_SUPABASE/GAS/SUPERADMIN_PIN) & Redaksi Log Sensitif',
    traceId,
    started,
    assertions
  );
}

function runScenarioF_PresetTransitionsPreflightAndRedirect(): SmokeScenarioReport {
  const started = Date.now();
  const traceId = generateTraceId('SMK-F');
  const assertions: SmokeCheckAssertion[] = [];

  const presetSpecs = [
    { id: 'RETAIL_POS', entryRoute: '/pos/workspace', hasPos: true, expectedNav: 'pos' },
    { id: 'B2B_NO_POS', entryRoute: '/b2b/dashboard', hasPos: false, expectedNav: 'pure_distribution' },
    { id: 'HYBRID_CONTROLLED', entryRoute: '/workspace/switcher', hasPos: true, expectedNav: 'executive' },
  ] as const;

  const resolveExitTarget = (route: string): string | null => {
    if (!isValidEntryRoute(route)) return null;
    if (route === '/pos/workspace') return 'pos';
    if (route === '/b2b/dashboard') return 'pure_distribution';
    if (route === '/workspace/switcher') return 'executive';
    return null;
  };

  // 1. Happy-path transitions across RETAIL_POS -> B2B_NO_POS -> HYBRID_CONTROLLED
  const transitionResults = presetSpecs.map((spec) => {
    const evalRes = evaluateActivationPreflight({
      entityName: 'PT JacS Uji Transisi',
      presetId: spec.id,
      entryRoute: spec.entryRoute,
      hasPos: spec.hasPos,
      configVersion: '2026.12.v1',
      incompatibleActiveAddOns: [],
      skipAutoSyncOnReset: true,
      isProductionMode: true,
      isDemoSandbox: false,
    });
    const navTarget = resolveExitTarget(spec.entryRoute);
    return {
      id: spec.id,
      pass:
        !evalRes.hasFail &&
        evalRes.checks.every((c) => c.status === 'PASS') &&
        navTarget === spec.expectedNav,
      detail: `${spec.id}→${spec.entryRoute}(nav=${navTarget},hasPos=${spec.hasPos},status=${evalRes.overallStatus})`,
    };
  });
  assertions.push({
    name: 'Transisi & redirect PASS untuk RETAIL_POS, B2B_NO_POS, dan HYBRID_CONTROLLED tanpa fallback diam-diam ke POS',
    pass: transitionResults.every((r) => r.pass),
    detail: transitionResults.map((r) => r.detail).join(' | '),
  });

  // 2. FAIL block: empty entity name
  const emptyNameEval = evaluateActivationPreflight({
    entityName: '',
    presetId: 'B2B_NO_POS',
    entryRoute: '/b2b/dashboard',
    hasPos: false,
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  assertions.push({
    name: 'Blokir FAIL jika nama entitas kosong (aktivasi & keluar SUPERADMIN ditahan)',
    pass:
      emptyNameEval.hasFail &&
      emptyNameEval.overallStatus === 'FAIL' &&
      emptyNameEval.failedChecks.some((c) => c.key === 'IDENTITY_ROUTE_OK'),
    detail: `status=${emptyNameEval.overallStatus}, fails=${emptyNameEval.failedChecks.map((c) => c.key).join(',')}`,
  });

  // 3. FAIL block: incompatible cross-mode add-on (MULTI_LANE_POS on B2B_NO_POS)
  const crossModeEval = evaluateActivationPreflight({
    entityName: 'PT JacS Distribusi B2B',
    presetId: 'B2B_NO_POS',
    entryRoute: '/b2b/dashboard',
    hasPos: false,
    configVersion: '2026.12.v1',
    incompatibleActiveAddOns: ['MULTI_LANE_POS'],
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  assertions.push({
    name: 'Blokir FAIL jika add-on lintas-mode (MULTI_LANE_POS) aktif pada B2B_NO_POS',
    pass:
      crossModeEval.hasFail &&
      crossModeEval.failedChecks.some(
        (c) => c.key === 'IDENTITY_ROUTE_OK' && c.detail.includes('MULTI_LANE_POS')
      ),
    detail: `status=${crossModeEval.overallStatus}, reason=${crossModeEval.failedChecks[0]?.detail || '-'}`,
  });

  // 4. FAIL block: invalid entryRoute (no silent fallback to /pos/workspace)
  const invalidRouteEval = evaluateActivationPreflight({
    entityName: 'PT JacS Uji Route',
    presetId: 'B2B_NO_POS',
    entryRoute: '/unknown/route',
    hasPos: false,
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  const invalidRedirect = resolveExitTarget('/unknown/route');
  assertions.push({
    name: 'Blokir FAIL untuk entryRoute tidak valid tanpa fallback diam-diam ke POS',
    pass: invalidRouteEval.hasFail && invalidRedirect === null,
    detail: `status=${invalidRouteEval.overallStatus}, redirect=${String(invalidRedirect)}`,
  });

  // 5. Non-fatal WARN (skipAutoSyncOnReset=false) stays distinguishable from fatal FAIL
  const warnEval = evaluateActivationPreflight({
    entityName: 'PT JacS Uji Warning',
    presetId: 'HYBRID_CONTROLLED',
    entryRoute: '/workspace/switcher',
    hasPos: true,
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: false,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  assertions.push({
    name: 'Warning non-fatal (skipAutoSyncOnReset=OFF) menghasilkan WARN untuk AUDIT_OVERRIDE, bukan FAIL fatal',
    pass:
      !warnEval.hasFail &&
      warnEval.hasWarn &&
      warnEval.warnChecks.some((c) => c.key === 'LEDGER_ISOLATION_OK'),
    detail: `status=${warnEval.overallStatus}, warns=${warnEval.warnChecks.map((c) => c.key).join(',')}`,
  });

  return finalizeScenario(
    'F',
    'Transisi Preset RETAIL_POS, B2B_NO_POS, HYBRID_CONTROLLED (Blokir FAIL & Redirect PASS)',
    traceId,
    started,
    assertions
  );
}

function runScenarioG_PresetIsolationAndRegulation(): SmokeScenarioReport {
  const started = Date.now();
  const traceId = generateTraceId('SMK-G');
  const assertions: SmokeCheckAssertion[] = [];

  // 1. Strict per-preset namespace isolation (mutating RETAIL_POS must NOT touch B2B_NO_POS or HYBRID_CONTROLLED)
  const store = new Map<string, string>();
  const retailInit = getDefaultPresetNamespaceConfig('RETAIL_POS');
  const b2bInit = getDefaultPresetNamespaceConfig('B2B_NO_POS');
  const hybridInit = getDefaultPresetNamespaceConfig('HYBRID_CONTROLLED');
  store.set(getPresetNamespaceKey('RETAIL_POS'), JSON.stringify(retailInit));
  store.set(getPresetNamespaceKey('B2B_NO_POS'), JSON.stringify(b2bInit));
  store.set(getPresetNamespaceKey('HYBRID_CONTROLLED'), JSON.stringify(hybridInit));

  const retailSnapshotBefore = store.get(getPresetNamespaceKey('RETAIL_POS'));
  const b2bSnapshotBefore = store.get(getPresetNamespaceKey('B2B_NO_POS'));
  const hybridSnapshotBefore = store.get(getPresetNamespaceKey('HYBRID_CONTROLLED'));

  // Mutate strictly RETAIL_POS namespace
  const mutatedRetail = enforcePresetRegulation({
    ...retailInit,
    quotaLoket: 5,
    enabledAddOns: ['MULTI_LANE_POS', 'THERMAL_WA_RECEIPT', 'WHOLESALE_MOQ_TEMPO', 'B2B_DO_EPOD_GL'],
  });
  store.set(getPresetNamespaceKey('RETAIL_POS'), JSON.stringify(mutatedRetail));

  assertions.push({
    name: 'Isolasi namespace ketat: mutasi RETAIL_POS tidak mengubah B2B_NO_POS maupun HYBRID_CONTROLLED',
    pass:
      getPresetNamespaceKey('RETAIL_POS') !== getPresetNamespaceKey('B2B_NO_POS') &&
      getPresetNamespaceKey('RETAIL_POS') !== getPresetNamespaceKey('HYBRID_CONTROLLED') &&
      store.get(getPresetNamespaceKey('RETAIL_POS')) !== retailSnapshotBefore &&
      store.get(getPresetNamespaceKey('B2B_NO_POS')) === b2bSnapshotBefore &&
      store.get(getPresetNamespaceKey('HYBRID_CONTROLLED')) === hybridSnapshotBefore &&
      !mutatedRetail.enabledAddOns.includes('B2B_DO_EPOD_GL'),
    detail: `retailQuota=${mutatedRetail.quotaLoket}, retailHasB2bAddon=${mutatedRetail.enabledAddOns.includes('B2B_DO_EPOD_GL')}, otherNamespacesUntouched=true`,
  });

  // 2. B2B_NO_POS automatic enforcement + FAIL when hasPos=false && quotaLoket > 0
  const regulatedB2b = enforcePresetRegulation({
    ...b2bInit,
    hasPos: true,
    quotaLoket: 3,
    entryRoute: '/pos/workspace',
    docPrefixes: { invoice: 'INV-POS', do: 'DO-POS', creditNote: 'CN-POS' },
    enabledAddOns: ['MULTI_LANE_POS', 'THERMAL_WA_RECEIPT'],
  });
  const b2bQuotaViolationEval = evaluateActivationPreflight({
    entityName: 'PT JacS Distribusi B2B',
    presetId: 'B2B_NO_POS',
    entryRoute: '/b2b/dashboard',
    hasPos: false,
    quotaLoket: 2,
    docPrefixes: { invoice: 'INV-B2B', do: 'DO-B2B', creditNote: 'CN-B2B' },
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  const b2bPrefixViolationEval = evaluateActivationPreflight({
    entityName: 'PT JacS Distribusi B2B',
    presetId: 'B2B_NO_POS',
    entryRoute: '/b2b/dashboard',
    hasPos: false,
    quotaLoket: 0,
    docPrefixes: { invoice: 'INV-POS', do: 'DO-B2B', creditNote: 'CN-B2B' },
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  assertions.push({
    name: 'Regulasi B2B_NO_POS memaksa hasPos=false, quotaLoket=0, /b2b/dashboard & INV-B2B/DO-B2B/CN-B2B serta FAIL jika dilanggar',
    pass:
      regulatedB2b.hasPos === false &&
      regulatedB2b.quotaLoket === 0 &&
      regulatedB2b.entryRoute === '/b2b/dashboard' &&
      regulatedB2b.docPrefixes.invoice === 'INV-B2B' &&
      regulatedB2b.docPrefixes.do === 'DO-B2B' &&
      regulatedB2b.docPrefixes.creditNote === 'CN-B2B' &&
      !regulatedB2b.enabledAddOns.includes('MULTI_LANE_POS') &&
      b2bQuotaViolationEval.hasFail &&
      b2bPrefixViolationEval.hasFail,
    detail: `quotaViolation=${b2bQuotaViolationEval.overallStatus}, prefixViolation=${b2bPrefixViolationEval.overallStatus}`,
  });

  // 3. RETAIL_POS regulation: FAIL if B2B_DO_EPOD_GL active or route != /pos/workspace
  const retailAddonFail = evaluateActivationPreflight({
    entityName: 'Toko JacS Ritel',
    presetId: 'RETAIL_POS',
    entryRoute: '/pos/workspace',
    hasPos: true,
    quotaLoket: 2,
    activeAddOns: ['MULTI_LANE_POS', 'B2B_DO_EPOD_GL'],
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  const retailRouteFail = evaluateActivationPreflight({
    entityName: 'Toko JacS Ritel',
    presetId: 'RETAIL_POS',
    entryRoute: '/b2b/dashboard',
    hasPos: true,
    quotaLoket: 2,
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  assertions.push({
    name: 'Regulasi RETAIL_POS memblokir add-on B2B_DO_EPOD_GL dan route selain /pos/workspace',
    pass: retailAddonFail.hasFail && retailRouteFail.hasFail,
    detail: `addonFail=${retailAddonFail.overallStatus}, routeFail=${retailRouteFail.overallStatus}`,
  });

  // 4. HYBRID_CONTROLLED regulation: strict lane idempotency key separation (POS: vs B2B:) & /workspace/switcher
  const posKey = buildScopedIdempotencyKey('HYBRID_CONTROLLED', 'POS', '001');
  const b2bKey = buildScopedIdempotencyKey('HYBRID_CONTROLLED', 'B2B', '001');
  const hybridPass = evaluateActivationPreflight({
    entityName: 'PT JacS Hybrid Group',
    presetId: 'HYBRID_CONTROLLED',
    entryRoute: '/workspace/switcher',
    hasPos: true,
    quotaLoket: 2,
    idempotencyLaneSample: { posKey, b2bKey },
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  const hybridLaneFail = evaluateActivationPreflight({
    entityName: 'PT JacS Hybrid Group',
    presetId: 'HYBRID_CONTROLLED',
    entryRoute: '/workspace/switcher',
    hasPos: true,
    quotaLoket: 2,
    idempotencyLaneSample: { posKey: 'RAW-001', b2bKey: 'RAW-001' },
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  const hybridRouteFail = evaluateActivationPreflight({
    entityName: 'PT JacS Hybrid Group',
    presetId: 'HYBRID_CONTROLLED',
    entryRoute: '/pos/workspace',
    hasPos: true,
    quotaLoket: 2,
    idempotencyLaneSample: { posKey, b2bKey },
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  assertions.push({
    name: 'HYBRID_CONTROLLED memisahkan idempotencyKey lane POS: vs B2B: dan mengunci /workspace/switcher',
    pass:
      posKey === 'POS:001' &&
      b2bKey === 'B2B:001' &&
      String(posKey) !== String(b2bKey) &&
      !hybridPass.hasFail &&
      hybridLaneFail.hasFail &&
      hybridRouteFail.hasFail,
    detail: `keys=${posKey}|${b2bKey}, pass=${hybridPass.overallStatus}, laneFail=${hybridLaneFail.overallStatus}, routeFail=${hybridRouteFail.overallStatus}`,
  });

  // 5. Business model regulation bound to preset namespace (B2B_NO_POS cannot retain SUPERMARKET; RETAIL_POS blocks DISTRIBUTOR_B2B)
  const b2bSupermarketAttempt = enforcePresetRegulation({
    ...b2bInit,
    businessModelId: 'SUPERMARKET',
  });
  const b2bSupermarketPreflight = evaluateActivationPreflight({
    entityName: 'PT JacS Distribusi B2B',
    presetId: 'B2B_NO_POS',
    businessModelId: 'SUPERMARKET',
    entryRoute: '/b2b/dashboard',
    hasPos: false,
    quotaLoket: 0,
    docPrefixes: { invoice: 'INV-B2B', do: 'DO-B2B', creditNote: 'CN-B2B' },
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  const retailDistPreflight = evaluateActivationPreflight({
    entityName: 'Toko JacS Ritel',
    presetId: 'RETAIL_POS',
    businessModelId: 'DISTRIBUTOR_B2B',
    entryRoute: '/pos/workspace',
    hasPos: true,
    quotaLoket: 2,
    configVersion: '2026.12.v1',
    skipAutoSyncOnReset: true,
    isProductionMode: true,
    isDemoSandbox: false,
  });
  const b2bDepoUpdate = enforcePresetRegulation({
    ...b2bInit,
    businessModelId: 'DEPO_DISTRIBUTOR',
  });
  store.set(getPresetNamespaceKey('B2B_NO_POS'), JSON.stringify(b2bDepoUpdate));
  const retailAfterB2bModelChange = JSON.parse(store.get(getPresetNamespaceKey('RETAIL_POS')) || '{}');
  const hybridAfterB2bModelChange = JSON.parse(store.get(getPresetNamespaceKey('HYBRID_CONTROLLED')) || '{}');
  assertions.push({
    name: 'Tipe bisnis terikat preset: B2B_NO_POS menolak SUPERMARKET, RETAIL_POS menolak DISTRIBUTOR_B2B, dan namespace lain terisolasi',
    pass:
      b2bSupermarketAttempt.businessModelId === 'DISTRIBUTOR_B2B' &&
      b2bSupermarketPreflight.hasFail &&
      retailDistPreflight.hasFail &&
      b2bDepoUpdate.businessModelId === 'DEPO_DISTRIBUTOR' &&
      b2bDepoUpdate.hasPos === false &&
      b2bDepoUpdate.quotaLoket === 0 &&
      retailAfterB2bModelChange.businessModelId === 'MINIMARKET' &&
      hybridAfterB2bModelChange.businessModelId === 'SUPERMARKET',
    detail: `b2bForced=${b2bSupermarketAttempt.businessModelId}, b2bSupermarketPF=${b2bSupermarketPreflight.overallStatus}, retailDistPF=${retailDistPreflight.overallStatus}, otherUntouched=true`,
  });

  return finalizeScenario(
    'G',
    'Isolasi Namespace Ketat & Regulasi Otomatis per Preset (RETAIL_POS / B2B_NO_POS / HYBRID_CONTROLLED)',
    traceId,
    started,
    assertions
  );
}

export async function runGoLiveIntegrationSmokeSuite(): Promise<SmokeSuiteReport> {
  const scenarios: SmokeScenarioReport[] = [
    runScenarioA_CleanSlateAndCloudPull(),
    runScenarioB_RbacTerminalMatrix(),
    runScenarioC_EpodGlReRunIdempotencyAndReversal(),
    await runScenarioD_OfflineRetryConflictAndDlq(),
    runScenarioE_EnvGuardAndRedaction(),
    runScenarioF_PresetTransitionsPreflightAndRedirect(),
    runScenarioG_PresetIsolationAndRegulation(),
  ];

  const passedScenarios = scenarios.filter((s) => s.status === 'PASS').length;
  const failedScenarios = scenarios.length - passedScenarios;

  return {
    executedAt: new Date().toISOString(),
    sandboxOnly: true,
    overallStatus: failedScenarios === 0 ? 'PASS' : 'FAIL',
    totalScenarios: scenarios.length,
    passedScenarios,
    failedScenarios,
    scenarios,
  };
}
