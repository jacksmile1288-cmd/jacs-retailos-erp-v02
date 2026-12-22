import { JournalEntry, BusinessDomainConfig } from '../types';

export interface GlValidationIssue {
  code:
    | 'COA_DUMMY_FORBIDDEN'
    | 'COA_HEADER_NOT_POSTABLE'
    | 'GL_DUPLICATE_IDEMPOTENCY'
    | 'COA_MAPPING_MISSING'
    | 'PERIOD_CLOSED_OR_INVALID'
    | 'UNBALANCED_DEBIT_CREDIT';
  message: string;
  severity: 'BLOCKER' | 'WARNING';
}

export interface GlValidationResult {
  valid: boolean;
  status: 'POSTED' | 'BLOCKED_COA_MAPPING' | 'PENDING_GL_REVIEW';
  issues: GlValidationIssue[];
}

export interface GlReRunRecord {
  id: string;
  actor: string;
  timestamp: string;
  beforeMapping: Record<string, string>;
  afterMapping: Record<string, string>;
  resultJournalId?: string;
  status: 'SUCCESS' | 'FAILED';
}

export function validateB2bEpodToInvoiceGl(params: {
  doNumber: string;
  invoiceNo: string;
  tenantId?: string;
  isActiveEntity?: boolean;
  isDummySeed?: boolean;
  periodStatus?: 'OPEN' | 'CLOSED';
  journals: JournalEntry[];
  accountDirectory?: Record<
    string,
    { isHeader?: boolean; isLeaf?: boolean; isActive?: boolean; accountType?: string }
  >;
  idempotencyKey?: string;
  existingIdempotencyKeys?: string[];
}): GlValidationResult {
  const issues: GlValidationIssue[] = [];

  if (params.isDummySeed) {
    issues.push({
      code: 'COA_DUMMY_FORBIDDEN',
      message: 'Transaksi mengandung flag is_dummy_seed=true (data demo dilarang pada mode akuntansi murni).',
      severity: 'BLOCKER',
    });
  }

  if (params.periodStatus === 'CLOSED') {
    issues.push({
      code: 'PERIOD_CLOSED_OR_INVALID',
      message: 'Periode akuntansi target sedang ditutup (CLOSED). Posting jurnal ditolak.',
      severity: 'BLOCKER',
    });
  }

  const existingKeys = new Set(params.existingIdempotencyKeys || []);
  if (params.idempotencyKey && existingKeys.has(params.idempotencyKey)) {
    issues.push({
      code: 'GL_DUPLICATE_IDEMPOTENCY',
      message: `Duplikasi transaksi terdeteksi berdasarkan idempotencyKey: ${params.idempotencyKey}.`,
      severity: 'BLOCKER',
    });
  }

  if (!params.journals || params.journals.length === 0) {
    issues.push({
      code: 'COA_MAPPING_MISSING',
      message: 'Daftar jurnal entri kosong (0 entry) untuk e-POD ini.',
      severity: 'BLOCKER',
    });
  }

  for (const jrn of params.journals) {
    const lines = Array.isArray(jrn.lines) ? jrn.lines : [];
    if (lines.length === 0) {
      issues.push({
        code: 'COA_MAPPING_MISSING',
        message: `Jurnal ${jrn.reference || jrn.id || 'UNKNOWN'} tidak memiliki baris akun (lines).`,
        severity: 'BLOCKER',
      });
    }

    for (const line of lines) {
      if (!line.accountCode) {
        issues.push({
          code: 'COA_MAPPING_MISSING',
          message: `Baris jurnal kehilangan kode akun (accountCode).`,
          severity: 'BLOCKER',
        });
      }

      if (params.accountDirectory) {
        const acc = params.accountDirectory[line.accountCode];
        if (acc?.isHeader) {
          issues.push({
            code: 'COA_HEADER_NOT_POSTABLE',
            message: `Akun header (non-leaf) ${line.accountCode} tidak boleh diposting langsung.`,
            severity: 'BLOCKER',
          });
        }
      }
    }
  }

  const valid = issues.filter((i) => i.severity === 'BLOCKER').length === 0;
  return {
    valid,
    status: valid ? 'POSTED' : 'BLOCKED_COA_MAPPING',
    issues,
  };
}

export const B2B_GL_QUEUE_STORAGE_KEY = 'jacs_b2b_gl_review_queue_v1';

export interface B2bGlQueueJournalDraft {
  id: string;
  journalNo: string;
  date: string;
  period: string;
  referenceNo: string;
  sourceType: string;
  description: string;
  debitAccountCode: string;
  creditAccountCode: string;
  amount: number;
  createdBy: string;
}

export interface B2bGlQueueItem {
  id: string;
  doNumber: string;
  invoiceNo: string;
  outletName?: string;
  amount: number;
  status: 'BLOCKED_COA_MAPPING' | 'PENDING_GL_REVIEW' | 'POSTED';
  issues: GlValidationIssue[];
  idempotencyKey?: string;
  updatedAt: string;
  draftJournals?: B2bGlQueueJournalDraft[];
  reRunHistory?: GlReRunRecord[];
}

export function loadB2bGlQueue(): B2bGlQueueItem[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = localStorage.getItem(B2B_GL_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveB2bGlQueue(items: B2bGlQueueItem[]): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(B2B_GL_QUEUE_STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('jacs_b2b_gl_queue_updated'));
  } catch {}
}

export function clearB2bGlQueue(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(B2B_GL_QUEUE_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('jacs_b2b_gl_queue_updated'));
  } catch {}
}

export const STANDARD_B2B_COA_ACCOUNTS: Array<{
  code: string;
  name: string;
  category: 'ASET' | 'LIABILITAS' | 'EKUITAS' | 'PENDAPATAN' | 'HPP' | 'BEBAN';
  normalBalance: 'DEBIT' | 'KREDIT';
}> = [
  { code: '1101', name: 'Kas Operasional & Kolektor B2B', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1102', name: 'Bank BCA — 128-045-9910', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1103', name: 'Bank Mandiri — 152-00-1884210-9', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1104', name: 'Bank BNI — 0884-2190-55', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1201', name: 'Piutang Usaha B2B (Accounts Receivable)', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1202', name: 'Piutang Giro Mundur (PDC Pending Kliring)', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1205', name: 'Piutang Klaim Prinsipal & Trade Rebate', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1301', name: 'Persediaan Barang Dagang (MAIN/DEPO/VAN)', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1302', name: 'Persediaan Dalam Perjalanan (In-Transit)', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '1305', name: 'Persediaan Rusak / Karantina Retur', category: 'ASET', normalBalance: 'DEBIT' },
  { code: '2101', name: 'Hutang Dagang Prinsipal (Accounts Payable)', category: 'LIABILITAS', normalBalance: 'KREDIT' },
  { code: '2103', name: 'Titipan Pembayaran / Uang Muka Toko', category: 'LIABILITAS', normalBalance: 'KREDIT' },
  { code: '2201', name: 'PPN Keluaran B2B (Faktur Pajak 11%)', category: 'LIABILITAS', normalBalance: 'KREDIT' },
  { code: '3101', name: 'Modal Disetor JacS Enterprise', category: 'EKUITAS', normalBalance: 'KREDIT' },
  { code: '4101', name: 'Pendapatan Penjualan B2B (FMCG/B2B)', category: 'PENDAPATAN', normalBalance: 'KREDIT' },
  { code: '4102', name: 'Pendapatan Ongkos Kirim Armada', category: 'PENDAPATAN', normalBalance: 'KREDIT' },
  { code: '4201', name: 'Diskon Penjualan & Promosi Prinsipal', category: 'PENDAPATAN', normalBalance: 'DEBIT' },
  { code: '5101', name: 'Beban Pokok Penjualan (HPP Distribusi)', category: 'HPP', normalBalance: 'DEBIT' },
  { code: '5201', name: 'Beban Kerusakan / Selisih Stok e-POD', category: 'BEBAN', normalBalance: 'DEBIT' },
  { code: '6101', name: 'Beban Bahan Bakar & Tol Armada', category: 'BEBAN', normalBalance: 'DEBIT' },
  { code: '6102', name: 'Beban Gaji & Komisi Sales Kanvaser', category: 'BEBAN', normalBalance: 'DEBIT' },
];

export function reRunB2bGlQueueItem(params: {
  itemId: string;
  accountOverrides?: Record<string, { debitAccountCode: string; creditAccountCode: string }>;
  actorName?: string;
  closedPeriods?: string[];
  onJournalPosted?: (journal: JournalEntry) => void;
}): {
  success: boolean;
  message: string;
  issues?: GlValidationIssue[];
  updatedItem?: B2bGlQueueItem;
} {
  const currentQueue = loadB2bGlQueue();
  const target = currentQueue.find((q) => q.id === params.itemId);
  if (!target) {
    return { success: false, message: `Item antrean dengan ID ${params.itemId} tidak ditemukan.` };
  }

  const drafts = Array.isArray(target.draftJournals) ? target.draftJournals : [];
  if (drafts.length === 0) {
    return { success: false, message: 'Draf jurnal kosong (0 entry). Re-run tidak dapat dilakukan.' };
  }

  const resolvedJournals: JournalEntry[] = drafts.map((d, idx) => {
    const override = params.accountOverrides?.[d.id];
    const drCode = (override?.debitAccountCode ?? d.debitAccountCode).trim();
    const crCode = (override?.creditAccountCode ?? d.creditAccountCode).trim();
    return {
      id: `${d.id}-rerun-${Date.now()}-${idx}`,
      date: d.date || new Date().toISOString().slice(0, 10),
      reference: d.referenceNo || target.invoiceNo,
      description: d.description || `Re-Run GL Faktur ${target.invoiceNo}`,
      lines: [
        { accountCode: drCode, accountName: drCode, debit: d.amount, credit: 0 },
        { accountCode: crCode, accountName: crCode, debit: 0, credit: d.amount },
      ],
    };
  });

  const accountDirectory: Record<
    string,
    { isHeader?: boolean; isLeaf?: boolean; isActive?: boolean; accountType?: string }
  > = {};
  STANDARD_B2B_COA_ACCOUNTS.forEach((acc) => {
    accountDirectory[acc.code] = { isHeader: false, isLeaf: true, isActive: true, accountType: acc.category };
  });

  const targetPeriod = drafts[0]?.period || 'DES_2026';
  const isPeriodClosed = Array.isArray(params.closedPeriods) && params.closedPeriods.includes(targetPeriod);

  const validation = validateB2bEpodToInvoiceGl({
    doNumber: target.doNumber,
    invoiceNo: target.invoiceNo,
    isDummySeed: false,
    periodStatus: isPeriodClosed ? 'CLOSED' : 'OPEN',
    journals: resolvedJournals,
    accountDirectory,
    idempotencyKey: target.idempotencyKey,
    existingIdempotencyKeys: [],
  });

  if (!validation.valid) {
    const updatedQueue = currentQueue.map((q) =>
      q.id === params.itemId
        ? {
            ...q,
            status: 'BLOCKED_COA_MAPPING' as const,
            issues: validation.issues,
            updatedAt: new Date().toISOString(),
            draftJournals: drafts.map((d) => {
              const override = params.accountOverrides?.[d.id];
              return override ? { ...d, ...override } : d;
            }),
          }
        : q
    );
    saveB2bGlQueue(updatedQueue);
    return {
      success: false,
      message: `Re-Run GL gagal: ${validation.issues.map((i) => i.message).join(' | ')}`,
      issues: validation.issues,
    };
  }

  // Post journals via callback if provided
  if (params.onJournalPosted) {
    resolvedJournals.forEach((j) => params.onJournalPosted?.(j));
  }

  let updatedTargetItem: B2bGlQueueItem | undefined;
  const updatedQueue = currentQueue.map((q) => {
    if (q.id === params.itemId) {
      const updated: B2bGlQueueItem = {
        ...q,
        status: 'POSTED' as const,
        issues: [],
        updatedAt: new Date().toISOString(),
        reRunHistory: [
          {
            id: `rr-${Date.now()}`,
            actor: params.actorName || 'SUPERADMIN',
            timestamp: new Date().toISOString(),
            beforeMapping: Object.fromEntries(
              drafts.map((d) => [d.id, `${d.debitAccountCode}/${d.creditAccountCode}`])
            ),
            afterMapping: Object.fromEntries(
              resolvedJournals.map((j, idx) => [
                drafts[idx]?.id || j.id,
                `${j.lines?.[0]?.accountCode}/${j.lines?.[1]?.accountCode}`,
              ])
            ),
            resultJournalId: resolvedJournals[0]?.reference,
            status: 'SUCCESS' as const,
          },
          ...(q.reRunHistory || []),
        ],
      };
      updatedTargetItem = updated;
      return updated;
    }
    return q;
  });

  saveB2bGlQueue(updatedQueue);
  return {
    success: true,
    message: `Re-Run GL sukses! ${resolvedJournals.length} jurnal ${target.invoiceNo} telah divalidasi dan diposting ke Buku Besar.`,
    updatedItem: updatedTargetItem,
  };
}

export function getB2bGlStatusCounts(): {
  blockedCoaMappingCount: number;
  pendingGlReviewCount: number;
  postedCount: number;
  totalActionRequired: number;
  items: B2bGlQueueItem[];
} {
  const queueItems = loadB2bGlQueue();
  const blockedCoaMappingCount = queueItems.filter(
    (item) => item.status === 'BLOCKED_COA_MAPPING'
  ).length;
  const pendingGlReviewCount = queueItems.filter(
    (item) => item.status === 'PENDING_GL_REVIEW'
  ).length;
  const postedCount = queueItems.filter((item) => item.status === 'POSTED').length;
  return {
    blockedCoaMappingCount,
    pendingGlReviewCount,
    postedCount,
    totalActionRequired: blockedCoaMappingCount + pendingGlReviewCount,
    items: queueItems,
  };
}

