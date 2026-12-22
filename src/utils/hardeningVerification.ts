import { resolveDomainPresentation } from './businessDomainConfig';
import {
  assertTerminalServicePermission,
  evaluateTerminalActionPermission,
} from './rbacPermissions';
import { validateB2bEpodToInvoiceGl } from './glValidator';

export function runHardeningUnitTests(): { passed: boolean; testResults: { name: string; success: boolean; details: string }[] } {
  const results: { name: string; success: boolean; details: string }[] = [];

  // Test 1: resolveDomainPresentation
  try {
    const pres = resolveDomainPresentation({ primaryBusinessModel: 'DISTRIBUTOR_B2B', mechanismFamily: 'RETAIL_GENERAL' } as any);
    const success = Boolean(pres.displayLabel && pres.technicalMechanism === 'RETAIL_GENERAL');
    results.push({
      name: 'resolveDomainPresentation Test',
      success,
      details: success ? `Label resolved: ${pres.displayLabel}` : 'Failed to resolve presentation label.',
    });
  } catch (err: any) {
    results.push({ name: 'resolveDomainPresentation Test', success: false, details: err?.message || 'Error' });
  }

  // Test 2: TerminalProfile guard (DO_DISPATCH restriction)
  try {
    const term = {
      terminal_code: 'POS-02',
      lane_profile: 'DO_DISPATCH' as const,
      display_label: 'POS-02 · DO Dispatch',
      doc_prefix: { invoice: 'INV-B2B', do: 'DO-ARM', creditNote: 'CN-B2B' },
      permissions: { can_create_b2b_invoice: false, can_approve_credit_override: false, can_dispatch_do: true, can_edit_price_tier: false, can_issue_credit_terms: false },
      pin_scope: 'TERMINAL_SESSION' as const,
    };
    const evalRes = evaluateTerminalActionPermission('CASHIER', term, 'EDIT_PRICE_TIER');
    const success = !evalRes.allowed;
    results.push({
      name: 'TerminalProfile Guard (DO_DISPATCH restriction)',
      success,
      details: success ? 'Successfully blocked edit price on DO_DISPATCH lane.' : 'Expected blocked action on DO_DISPATCH.',
    });
  } catch (err: any) {
    results.push({ name: 'TerminalProfile Guard Test', success: false, details: err?.message || 'Error' });
  }

  // Test 3: Service-Layer Role x TerminalProfile Guard
  try {
    const b2bCashTerm = {
      terminal_code: 'POS-03',
      lane_profile: 'B2B_CASH' as const,
      display_label: 'POS-03 · Kasir Tunai B2B',
      doc_prefix: { invoice: 'CSH-B2B', do: 'DO-B2B', creditNote: 'CN-B2B' },
      permissions: { can_create_b2b_invoice: true, can_approve_credit_override: false, can_dispatch_do: false, can_edit_price_tier: false, can_issue_credit_terms: false },
      pin_scope: 'TERMINAL_SESSION' as const,
    };
    const doTerm = {
      terminal_code: 'POS-02',
      lane_profile: 'DO_DISPATCH' as const,
      display_label: 'POS-02 · Loket DO & Armada',
      doc_prefix: { invoice: 'INV-B2B', do: 'DO-ARM', creditNote: 'CN-B2B' },
      permissions: { can_create_b2b_invoice: false, can_approve_credit_override: false, can_dispatch_do: true, can_edit_price_tier: false, can_issue_credit_terms: false },
      pin_scope: 'TERMINAL_SESSION' as const,
    };
    const creditBlock = assertTerminalServicePermission({
      role: 'OWNER',
      terminal: b2bCashTerm,
      action: 'ISSUE_CREDIT_TERMS',
      deviceId: 'DEV-TEST-01',
    });
    const warehouseDispatch = assertTerminalServicePermission({
      role: 'WAREHOUSE',
      terminal: doTerm,
      action: 'DISPATCH_DO',
      deviceId: 'DEV-TEST-01',
    });
    const warehouseInvoiceBlock = assertTerminalServicePermission({
      role: 'WAREHOUSE',
      terminal: b2bCashTerm,
      action: 'CREATE_B2B_INVOICE',
      deviceId: 'DEV-TEST-01',
    });
    const success =
      !creditBlock.allowed &&
      creditBlock.code === 'LANE_RESTRICTED' &&
      warehouseDispatch.allowed &&
      !warehouseInvoiceBlock.allowed &&
      warehouseInvoiceBlock.code === 'ROLE_DENIED';
    results.push({
      name: 'Service-Layer Role × TerminalProfile Guard',
      success,
      details: success
        ? 'Verified lane lock (B2B_CASH credit blocked) and role intersection (WAREHOUSE DO allowed, invoice denied).'
        : 'Service-layer Role × TerminalProfile guard assertion failed.',
    });
  } catch (err: any) {
    results.push({ name: 'Service-Layer Role × TerminalProfile Guard', success: false, details: err?.message || 'Error' });
  }

  // Test 4: validateB2bEpodToInvoiceGl (COA_DUMMY_FORBIDDEN)
  try {
    const valRes = validateB2bEpodToInvoiceGl({
      doNumber: 'DO-TEST-01',
      invoiceNo: 'INV-TEST-01',
      isDummySeed: true,
      journals: [{
        id: 'j1',
        date: '2026-12-21',
        reference: 'INV-1',
        description: 'Test',
        lines: [
          { accountCode: '1201', accountName: 'Piutang', debit: 1000, credit: 0 },
          { accountCode: '4101', accountName: 'Penjualan', debit: 0, credit: 1000 }
        ]
      }],
    });
    const success = !valRes.valid && valRes.issues.some((i) => i.code === 'COA_DUMMY_FORBIDDEN');
    results.push({
      name: 'GL Validator: COA_DUMMY_FORBIDDEN',
      success,
      details: success ? 'Successfully caught is_dummy_seed=true.' : 'Expected COA_DUMMY_FORBIDDEN blocker.',
    });
  } catch (err: any) {
    results.push({ name: 'GL Validator Test 1', success: false, details: err?.message || 'Error' });
  }

  // Test 5: validateB2bEpodToInvoiceGl (COA_HEADER_NOT_POSTABLE)
  try {
    const valRes = validateB2bEpodToInvoiceGl({
      doNumber: 'DO-TEST-02',
      invoiceNo: 'INV-TEST-02',
      isDummySeed: false,
      accountDirectory: { '1-HEAD': { isHeader: true, isLeaf: false } },
      journals: [{
        id: 'j2',
        date: '2026-12-21',
        reference: 'INV-2',
        description: 'Test Header',
        lines: [
          { accountCode: '1-HEAD', accountName: 'Header Account', debit: 1000, credit: 0 },
          { accountCode: '4101', accountName: 'Penjualan', debit: 0, credit: 1000 }
        ]
      }],
    });
    const success = !valRes.valid && valRes.issues.some((i) => i.code === 'COA_HEADER_NOT_POSTABLE');
    results.push({
      name: 'GL Validator: COA_HEADER_NOT_POSTABLE',
      success,
      details: success ? 'Successfully blocked posting to header account.' : 'Expected COA_HEADER_NOT_POSTABLE blocker.',
    });
  } catch (err: any) {
    results.push({ name: 'GL Validator Test 2', success: false, details: err?.message || 'Error' });
  }

  // Test 6: validateB2bEpodToInvoiceGl (GL_DUPLICATE_IDEMPOTENCY)
  try {
    const valRes = validateB2bEpodToInvoiceGl({
      doNumber: 'DO-TEST-03',
      invoiceNo: 'INV-TEST-03',
      isDummySeed: false,
      idempotencyKey: 'KEY-DUP-999',
      existingIdempotencyKeys: ['KEY-DUP-999'],
      journals: [{
        id: 'j3',
        date: '2026-12-21',
        reference: 'INV-3',
        description: 'Test Idempotency',
        lines: [
          { accountCode: '1201', accountName: 'Piutang', debit: 1000, credit: 0 },
          { accountCode: '4101', accountName: 'Penjualan', debit: 0, credit: 1000 }
        ]
      }],
    });
    const success = !valRes.valid && valRes.issues.some((i) => i.code === 'GL_DUPLICATE_IDEMPOTENCY');
    results.push({
      name: 'GL Validator: GL_DUPLICATE_IDEMPOTENCY',
      success,
      details: success ? 'Successfully caught duplicate idempotency key.' : 'Expected GL_DUPLICATE_IDEMPOTENCY blocker.',
    });
  } catch (err: any) {
    results.push({ name: 'GL Validator Test 3', success: false, details: err?.message || 'Error' });
  }

  const passed = results.every((r) => r.success);
  return { passed, testResults: results };
}
