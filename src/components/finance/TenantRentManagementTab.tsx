import React, { useState, useMemo, useEffect } from 'react';
import {
  Building2,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Percent,
  Calendar,
  Wallet,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isDemoSandboxMode } from '../../utils/demoSandbox';

export type RentDirection = 'OPEX_RENT' | 'TENANT_INCOME';
export type RentBillingScheme = 'FIXED_MONTHLY' | 'REVENUE_SHARE';
export type RentPaymentStatus = 'PAID' | 'OVERDUE' | 'UNPAID';

export interface TenantRentContract {
  id: string;
  direction: RentDirection;
  scheme: RentBillingScheme;
  partyName: string; // Pemilik ruko (jika OPEX) atau Nama Tenant (jika Pendapatan)
  unitLocation: string; // Contoh: Ruko Utama Lt. 1-2 / Teras Depan Booth A
  periodLabel: string; // Contoh: November 2026
  dueDate: string; // YYYY-MM-DD
  fixedAmount: number; // Nominal tetap bulanan (Rp)
  revenueSharePct?: number; // Persentase bagi hasil dari omzet POS (%)
  settlementAccount: '1-10002' | '1-10000' | '1-10001';
  status: 'PAID' | 'UNPAID';
  paidAt?: string;
  paidAmount?: number;
  voucherRef?: string;
  notes?: string;
  createdAt: string;
}

export const TENANT_RENT_STORAGE_KEY = 'jacs_tenant_rent_contracts_v1';
const DEMO_TENANT_RENT_STORAGE_KEY = 'jacs_demo_sandbox_tenant_rent_contracts_v1';

const getRentStorageKey = () =>
  isDemoSandboxMode() ? DEMO_TENANT_RENT_STORAGE_KEY : TENANT_RENT_STORAGE_KEY;

const ACCOUNT_OPTIONS: Array<{
  code: '1-10002' | '1-10000' | '1-10001';
  label: string;
  paymentMethod: 'TRANSFER' | 'CASH';
}> = [
  { code: '1-10002', label: '1-10002 · Bank Operasional', paymentMethod: 'TRANSFER' },
  { code: '1-10000', label: '1-10000 · Kas Utama / Brankas', paymentMethod: 'CASH' },
  { code: '1-10001', label: '1-10001 · Kas Kasir / Laci POS', paymentMethod: 'CASH' },
];

const getDefaultPeriodLabel = () => {
  try {
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 7);
  }
};

const getDefaultDueDate = (dayOffset = 5) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  return d.toISOString().slice(0, 10);
};

const createSeedContracts = (): TenantRentContract[] => {
  const nowIso = new Date().toISOString();
  const periodLabel = getDefaultPeriodLabel();
  const pastDue = new Date();
  pastDue.setDate(pastDue.getDate() - 3);
  const futureDue = new Date();
  futureDue.setDate(futureDue.getDate() + 10);

  return [
    {
      id: 'RENT-OPEX-001',
      direction: 'OPEX_RENT',
      scheme: 'FIXED_MONTHLY',
      partyName: 'PT Graha Niaga Properti',
      unitLocation: 'Ruko Operasional Utama Lt. 1–2',
      periodLabel,
      dueDate: futureDue.toISOString().slice(0, 10),
      fixedAmount: 8500000,
      settlementAccount: '1-10002',
      status: 'UNPAID',
      notes: 'Sewa bangunan utama bulanan (termasuk service charge)',
      createdAt: nowIso,
    },
    {
      id: 'RENT-TEN-001',
      direction: 'TENANT_INCOME',
      scheme: 'FIXED_MONTHLY',
      partyName: 'Booth Kopi & Roti Teras',
      unitLocation: 'Area Teras Depan — Kavling T-01',
      periodLabel,
      dueDate: pastDue.toISOString().slice(0, 10),
      fixedAmount: 2500000,
      settlementAccount: '1-10002',
      status: 'UNPAID',
      notes: 'Sewa lapak teras tetap per bulan + listrik sub-meter',
      createdAt: nowIso,
    },
    {
      id: 'RENT-TEN-002',
      direction: 'TENANT_INCOME',
      scheme: 'REVENUE_SHARE',
      partyName: 'Tenant Kios Camilan Nusantara',
      unitLocation: 'Area Samping Kasir — Kavling K-02',
      periodLabel,
      dueDate: futureDue.toISOString().slice(0, 10),
      fixedAmount: 0,
      revenueSharePct: 8,
      settlementAccount: '1-10000',
      status: 'UNPAID',
      notes: 'Skema bagi hasil 8% dari total omzet POS berjalan',
      createdAt: nowIso,
    },
  ];
};

export const loadTenantRentContracts = (): TenantRentContract[] => {
  try {
    const key = getRentStorageKey();
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    const seeded = createSeedContracts();
    localStorage.setItem(key, JSON.stringify(seeded));
    return seeded;
  } catch {
    return [];
  }
};

interface TenantRentManagementTabProps {
  isLight: boolean;
}

export const TenantRentManagementTab: React.FC<TenantRentManagementTabProps> = ({ isLight }) => {
  const {
    sales,
    addFinanceEntry,
    postGeneralJournalVoucher,
    showToast,
    currentUser,
    activeUser,
    businessProfile,
    isLedgerReset,
  } = useApp();

  const [contracts, setContracts] = useState<TenantRentContract[]>(() => {
    if (isLedgerReset) {
      try {
        const raw = localStorage.getItem(getRentStorageKey());
        if (raw) {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        }
      } catch {}
      return [];
    }
    return loadTenantRentContracts();
  });

  const [directionFilter, setDirectionFilter] = useState<'ALL' | RentDirection>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedAccounts, setSelectedAccounts] = useState<Record<string, '1-10002' | '1-10000' | '1-10001'>>({});

  const [formState, setFormState] = useState<{
    direction: RentDirection;
    scheme: RentBillingScheme;
    partyName: string;
    unitLocation: string;
    periodLabel: string;
    dueDate: string;
    fixedAmount: string;
    revenueSharePct: string;
    settlementAccount: '1-10002' | '1-10000' | '1-10001';
    notes: string;
  }>({
    direction: 'OPEX_RENT',
    scheme: 'FIXED_MONTHLY',
    partyName: '',
    unitLocation: '',
    periodLabel: getDefaultPeriodLabel(),
    dueDate: getDefaultDueDate(7),
    fixedAmount: '5000000',
    revenueSharePct: '10',
    settlementAccount: '1-10002',
    notes: '',
  });

  useEffect(() => {
    try {
      localStorage.setItem(getRentStorageKey(), JSON.stringify(contracts));
    } catch {}
  }, [contracts]);

  useEffect(() => {
    const handleStorage = () => {
      try {
        const raw = localStorage.getItem(getRentStorageKey());
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setContracts(parsed);
        }
      } catch {}
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('jacs_tenant_rent_updated', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('jacs_tenant_rent_updated', handleStorage);
    };
  }, []);

  // Total omzet POS aktif untuk basis kalkulasi Bagi Hasil (%)
  const currentPosRevenueBase = useMemo(() => {
    return (sales || [])
      .filter((s) => s.status !== 'VOIDED' && s.status !== 'CANCELLED')
      .reduce((acc, s) => acc + (Number(s.total_amount) || 0), 0);
  }, [sales]);

  const computeEffectiveAmount = (c: TenantRentContract): number => {
    if (c.status === 'PAID' && typeof c.paidAmount === 'number') {
      return c.paidAmount;
    }
    if (c.direction === 'TENANT_INCOME' && c.scheme === 'REVENUE_SHARE') {
      const pct = Math.max(0, Number(c.revenueSharePct) || 0);
      return Math.round((currentPosRevenueBase * pct) / 100);
    }
    return Math.max(0, Number(c.fixedAmount) || 0);
  };

  const resolveDisplayStatus = (c: TenantRentContract): RentPaymentStatus => {
    if (c.status === 'PAID') return 'PAID';
    const todayStr = new Date().toISOString().slice(0, 10);
    if (c.dueDate && c.dueDate < todayStr) return 'OVERDUE';
    return 'UNPAID';
  };

  const summary = useMemo(() => {
    let totalOpexRent = 0;
    let paidOpexRent = 0;
    let totalTenantIncome = 0;
    let paidTenantIncome = 0;
    let overdueCount = 0;
    let unpaidCount = 0;

    contracts.forEach((c) => {
      const amt = computeEffectiveAmount(c);
      const st = resolveDisplayStatus(c);
      if (st === 'OVERDUE') overdueCount++;
      if (st === 'UNPAID') unpaidCount++;

      if (c.direction === 'OPEX_RENT') {
        totalOpexRent += amt;
        if (c.status === 'PAID') paidOpexRent += amt;
      } else {
        totalTenantIncome += amt;
        if (c.status === 'PAID') paidTenantIncome += amt;
      }
    });

    return {
      totalOpexRent,
      paidOpexRent,
      totalTenantIncome,
      paidTenantIncome,
      overdueCount,
      unpaidCount,
      netProfitImpact: paidTenantIncome - paidOpexRent,
    };
  }, [contracts, currentPosRevenueBase]);

  const filteredContracts = useMemo(() => {
    if (directionFilter === 'ALL') return contracts;
    return contracts.filter((c) => c.direction === directionFilter);
  }, [contracts, directionFilter]);

  const handleAddContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.partyName.trim() || !formState.unitLocation.trim()) {
      showToast('Mohon isi Nama Pihak/Tenant dan Lokasi Unit Gerai terlebih dahulu.', 'warning');
      return;
    }

    const scheme: RentBillingScheme =
      formState.direction === 'OPEX_RENT' ? 'FIXED_MONTHLY' : formState.scheme;
    const fixedAmt = Math.max(0, Number(formState.fixedAmount) || 0);
    const sharePct = Math.max(0, Math.min(100, Number(formState.revenueSharePct) || 0));

    if (scheme === 'FIXED_MONTHLY' && fixedAmt <= 0) {
      showToast('Nominal sewa bulanan harus lebih dari Rp 0.', 'warning');
      return;
    }
    if (scheme === 'REVENUE_SHARE' && sharePct <= 0) {
      showToast('Persentase bagi hasil omzet harus lebih dari 0%.', 'warning');
      return;
    }

    const newContract: TenantRentContract = {
      id: `${formState.direction === 'OPEX_RENT' ? 'RENT-OPEX' : 'RENT-TEN'}-${Date.now().toString().slice(-5)}`,
      direction: formState.direction,
      scheme,
      partyName: formState.partyName.trim(),
      unitLocation: formState.unitLocation.trim(),
      periodLabel: formState.periodLabel.trim() || getDefaultPeriodLabel(),
      dueDate: formState.dueDate || getDefaultDueDate(7),
      fixedAmount: scheme === 'FIXED_MONTHLY' ? fixedAmt : 0,
      revenueSharePct: scheme === 'REVENUE_SHARE' ? sharePct : undefined,
      settlementAccount: formState.settlementAccount,
      status: 'UNPAID',
      notes: formState.notes.trim(),
      createdAt: new Date().toISOString(),
    };

    setContracts((prev) => [newContract, ...prev]);
    setShowAddForm(false);
    setFormState((prev) => ({
      ...prev,
      partyName: '',
      unitLocation: '',
      notes: '',
    }));
    showToast(
      `Kontrak ${newContract.direction === 'OPEX_RENT' ? 'Beban Sewa Gerai (OPEX)' : 'Pendapatan Sewa Tenant'} berhasil ditambahkan.`,
      'success'
    );
  };

  const handleSettleContract = (contract: TenantRentContract) => {
    if (contract.status === 'PAID') return;

    const amount = computeEffectiveAmount(contract);
    if (amount <= 0) {
      showToast(
        contract.scheme === 'REVENUE_SHARE'
          ? 'Nominal bagi hasil Rp 0 karena belum ada omzet POS tercatat. Lakukan transaksi POS terlebih dahulu atau ubah ke sewa tetap.'
          : 'Nominal pelunasan harus lebih dari Rp 0.',
        'warning'
      );
      return;
    }

    const accountCode = selectedAccounts[contract.id] || contract.settlementAccount || '1-10002';
    const accMeta = ACCOUNT_OPTIONS.find((a) => a.code === accountCode) || ACCOUNT_OPTIONS[0];
    const todayStr = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();
    const voucherRef = `RENT-${Date.now().toString().slice(-6)}`;
    const operatorName = currentUser?.name || activeUser?.name || 'Finance Officer';

    if (contract.direction === 'OPEX_RENT') {
      const desc = `Pelunasan Beban Sewa Gerai (${contract.unitLocation}) — ${contract.partyName} [${contract.periodLabel}]`;

      // 1. Catat ke Buku Kas / Finance Entries (OPEX -> otomatis mengurangi Laba Bersih di Executive & Finance)
      addFinanceEntry({
        date: todayStr,
        type: 'EXPENSE',
        category: 'Beban Sewa Gerai (OPEX)',
        description: desc,
        amount,
        reference: voucherRef,
        payment_method: accMeta.paymentMethod,
        account_target: `6-10201 · Beban Sewa Gerai & Ruko (OPEX)`,
        created_at: nowIso,
      });

      // 2. Posting Jurnal Double-Entry (Debit 6-10201 OPEX Sewa, Credit Kas/Bank)
      postGeneralJournalVoucher({
        voucherNo: voucherRef,
        transactionDate: todayStr,
        documentType: 'PAYMENT_VOUCHER',
        sector: businessProfile?.businessType || 'OPERATIONAL',
        terminal: 'FINANCE-DESK',
        branch: 'MAIN',
        referenceNo: contract.id,
        generalMemo: `${desc} (oleh ${operatorName})`,
        lines: [
          {
            accountCode: '6-10201',
            accountName: 'Beban Sewa Gerai & Ruko (OPEX)',
            description: desc,
            debit: amount,
            credit: 0,
          },
          {
            accountCode: accMeta.code,
            accountName: accMeta.label.split(' · ')[1] || 'Bank Operasional',
            description: `Pembayaran sewa ke ${contract.partyName}`,
            debit: 0,
            credit: amount,
          },
        ],
      });
    } else {
      const schemeNote =
        contract.scheme === 'REVENUE_SHARE'
          ? `Bagi Hasil ${contract.revenueSharePct || 0}% dari Omzet POS Rp ${currentPosRevenueBase.toLocaleString('id-ID')}`
          : 'Sewa Tetap Bulanan';
      const desc = `Penerimaan Sewa Tenant (${contract.unitLocation}) — ${contract.partyName} [${contract.periodLabel} · ${schemeNote}]`;

      // 1. Catat ke Buku Kas / Finance Entries (Pendapatan Lain-Lain)
      addFinanceEntry({
        date: todayStr,
        type: 'INCOME',
        category: 'Pendapatan Lain-Lain (Sewa Tenant)',
        description: desc,
        amount,
        reference: voucherRef,
        payment_method: accMeta.paymentMethod,
        account_target: `4-10999 · Pendapatan Lain-Lain / Sewa Tenant`,
        created_at: nowIso,
      });

      // 2. Posting Jurnal Double-Entry (Debit Kas/Bank, Credit 4-10999 Pendapatan Lain-Lain)
      postGeneralJournalVoucher({
        voucherNo: voucherRef,
        transactionDate: todayStr,
        documentType: 'RECEIPT_VOUCHER',
        sector: businessProfile?.businessType || 'OPERATIONAL',
        terminal: 'FINANCE-DESK',
        branch: 'MAIN',
        referenceNo: contract.id,
        generalMemo: `${desc} (oleh ${operatorName})`,
        lines: [
          {
            accountCode: accMeta.code,
            accountName: accMeta.label.split(' · ')[1] || 'Bank Operasional',
            description: `Penerimaan sewa dari ${contract.partyName}`,
            debit: amount,
            credit: 0,
          },
          {
            accountCode: '4-10999',
            accountName: 'Pendapatan Lain-Lain / Sewa Tenant',
            description: desc,
            debit: 0,
            credit: amount,
          },
        ],
      });
    }

    setContracts((prev) =>
      prev.map((c) =>
        c.id === contract.id
          ? {
              ...c,
              status: 'PAID',
              paidAt: nowIso,
              paidAmount: amount,
              voucherRef,
              settlementAccount: accountCode,
            }
          : c
      )
    );

    showToast(
      contract.direction === 'OPEX_RENT'
        ? `Pelunasan Beban Sewa Rp ${amount.toLocaleString('id-ID')} dicatat ke OPEX (6-10201) & ${accMeta.label}.`
        : `Pendapatan Sewa Tenant Rp ${amount.toLocaleString('id-ID')} dicatat ke Pendapatan Lain-Lain (4-10999) & ${accMeta.label}.`,
      'success'
    );
  };

  const handleRenewPeriod = (contract: TenantRentContract) => {
    const nextDue = new Date(contract.dueDate || new Date().toISOString().slice(0, 10));
    nextDue.setMonth(nextDue.getMonth() + 1);
    const nextPeriod = (() => {
      try {
        return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(nextDue);
      } catch {
        return nextDue.toISOString().slice(0, 7);
      }
    })();

    setContracts((prev) =>
      prev.map((c) =>
        c.id === contract.id
          ? {
              ...c,
              status: 'UNPAID',
              dueDate: nextDue.toISOString().slice(0, 10),
              periodLabel: nextPeriod,
              paidAt: undefined,
              paidAmount: undefined,
              voucherRef: undefined,
            }
          : c
      )
    );
    showToast(`Tagihan periode berikutnya (${nextPeriod}) siap ditagih/dibayar.`, 'info');
  };

  const handleDeleteContract = (id: string) => {
    setContracts((prev) => prev.filter((c) => c.id !== id));
    showToast('Kontrak sewa berhasil dihapus dari daftar.', 'info');
  };

  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-xs'
    : 'bg-slate-900/90 border-slate-800 text-slate-100';

  return (
    <div className="space-y-5">
      {/* Header & CTA */}
      <div className={`p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardSurface}`}>
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-cyan-500 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold tracking-tight">
              Manajemen Sewa Tenant &amp; Gerai (2 Arah Transaksi)
            </h3>
            <p className={`text-xs mt-0.5 leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Kelola kontrak <strong>Beban Sewa Gerai (OPEX 6-10201)</strong> maupun{' '}
              <strong>Pendapatan Sewa Tenant / Bagi Hasil (4-10999)</strong> yang otomatis terhubung ke Buku Besar, Laba Rugi, dan Dashboard Executive.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.98] shrink-0 shadow-md shadow-cyan-600/20"
        >
          <Plus className="w-4 h-4" />
          <span>{showAddForm ? 'Tutup Form Kontrak' : 'Tambah Kontrak Sewa'}</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`p-4 rounded-xl border ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Beban Sewa Gerai (OPEX)</span>
            <ArrowDownRight className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-lg font-mono font-extrabold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            Rp {summary.totalOpexRent.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Terbayar ke OPEX: <strong className="font-mono">Rp {summary.paidOpexRent.toLocaleString('id-ID')}</strong>
          </div>
        </div>

        <div className={`p-4 rounded-xl border ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pendapatan Sewa Tenant</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-lg font-mono font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            Rp {summary.totalTenantIncome.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Diterima (4-10999): <strong className="font-mono">Rp {summary.paidTenantIncome.toLocaleString('id-ID')}</strong>
          </div>
        </div>

        <div className={`p-4 rounded-xl border ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Basis Omzet POS (Bagi Hasil)</span>
            <Percent className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="text-lg font-mono font-extrabold text-cyan-600 dark:text-cyan-400 mt-1 tabular-nums">
            Rp {currentPosRevenueBase.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Otomatis menghitung nilai kontrak skema % omzet
          </div>
        </div>

        <div className={`p-4 rounded-xl border ${cardSurface}`}>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Status Tagihan Aktif</span>
            <Calendar className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-center gap-3 mt-1.5">
            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30">
              {summary.overdueCount} Jatuh Tempo
            </span>
            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
              {summary.unpaidCount} Belum Bayar
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5">
            Dampak Laba Terealisasi:{' '}
            <strong className={`font-mono ${summary.netProfitImpact >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
              {summary.netProfitImpact >= 0 ? '+' : ''}Rp {summary.netProfitImpact.toLocaleString('id-ID')}
            </strong>
          </div>
        </div>
      </div>

      {/* Form Tambah Kontrak Sewa */}
      {showAddForm && (
        <form onSubmit={handleAddContract} className={`p-5 rounded-2xl border space-y-4 ${cardSurface}`}>
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h4 className="text-sm font-bold">Buat Kontrak Sewa Gerai / Tenant Baru</h4>
            <span className="text-[11px] font-mono text-cyan-500">Auto-Integrasi COA &amp; Laba Rugi</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFormState((p) => ({ ...p, direction: 'OPEX_RENT', scheme: 'FIXED_MONTHLY' }))}
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                formState.direction === 'OPEX_RENT'
                  ? 'border-rose-500 bg-rose-500/10'
                  : isLight
                  ? 'border-slate-200 hover:bg-slate-50'
                  : 'border-slate-800 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold text-rose-500">
                <ArrowDownRight className="w-4 h-4" />
                <span>Beban Sewa Gerai (Cost / OPEX)</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Toko menyewa lapak/ruko. Otomatis masuk OPEX (6-10201) &amp; mengurangi Laba Bersih.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFormState((p) => ({ ...p, direction: 'TENANT_INCOME' }))}
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                formState.direction === 'TENANT_INCOME'
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : isLight
                  ? 'border-slate-200 hover:bg-slate-50'
                  : 'border-slate-800 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-500">
                <ArrowUpRight className="w-4 h-4" />
                <span>Pendapatan Sewa Tenant / Bagi Hasil</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Toko menyewakan gerai/teras (Sewa Tetap atau Bagi Hasil % Omzet POS) ke Pendapatan Lain-Lain (4-10999).
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1 text-slate-500">
                {formState.direction === 'OPEX_RENT' ? 'Nama Pemilik Ruko / Pengelola *' : 'Nama Tenant / Penyewa *'}
              </label>
              <input
                type="text"
                required
                value={formState.partyName}
                onChange={(e) => setFormState((p) => ({ ...p, partyName: e.target.value }))}
                placeholder={formState.direction === 'OPEX_RENT' ? 'PT Graha Niaga / Bpk. Hendra' : 'Kedai Boba Teras / Booth Dimsum'}
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1 text-slate-500">
                Unit / Lokasi Gerai *
              </label>
              <input
                type="text"
                required
                value={formState.unitLocation}
                onChange={(e) => setFormState((p) => ({ ...p, unitLocation: e.target.value }))}
                placeholder="Ruko Utama Lt. 1 / Teras Kavling A"
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1 text-slate-500">
                Periode Tagihan
              </label>
              <input
                type="text"
                value={formState.periodLabel}
                onChange={(e) => setFormState((p) => ({ ...p, periodLabel: e.target.value }))}
                placeholder="November 2026"
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
            {formState.direction === 'TENANT_INCOME' && (
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-slate-500">
                  Skema Tarif Tenant
                </label>
                <select
                  value={formState.scheme}
                  onChange={(e) => setFormState((p) => ({ ...p, scheme: e.target.value as RentBillingScheme }))}
                  className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                    isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                  }`}
                >
                  <option value="FIXED_MONTHLY">Sewa Tetap Bulanan (Rp)</option>
                  <option value="REVENUE_SHARE">Bagi Hasil (% Omzet POS)</option>
                </select>
              </div>
            )}

            {formState.direction === 'TENANT_INCOME' && formState.scheme === 'REVENUE_SHARE' ? (
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-slate-500">
                  Persentase Bagi Hasil (%)
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={100}
                  step={0.5}
                  value={formState.revenueSharePct}
                  onChange={(e) => setFormState((p) => ({ ...p, revenueSharePct: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                    isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                  }`}
                />
                <span className="text-[10px] text-emerald-500 font-mono mt-0.5 block">
                  Est: Rp {Math.round((currentPosRevenueBase * (Number(formState.revenueSharePct) || 0)) / 100).toLocaleString('id-ID')}
                </span>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-slate-500">
                  Nominal Sewa Bulanan (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formState.fixedAmount}
                  onChange={(e) => setFormState((p) => ({ ...p, fixedAmount: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                    isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                  }`}
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold mb-1 text-slate-500">
                Tanggal Jatuh Tempo
              </label>
              <input
                type="date"
                value={formState.dueDate}
                onChange={(e) => setFormState((p) => ({ ...p, dueDate: e.target.value }))}
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1 text-slate-500">
                Akun Kas / Bank Default
              </label>
              <select
                value={formState.settlementAccount}
                onChange={(e) =>
                  setFormState((p) => ({
                    ...p,
                    settlementAccount: e.target.value as '1-10002' | '1-10000' | '1-10001',
                  }))
                }
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                }`}
              >
                {ACCOUNT_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <input
              type="text"
              value={formState.notes}
              onChange={(e) => setFormState((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Catatan kontrak (opsional, misal: termasuk air & listrik sub-meter)"
              className={`flex-1 px-3 py-2 rounded-xl border text-xs outline-none ${
                isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
              }`}
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className={`px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                Simpan Kontrak
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter & Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Semua Kontrak (${contracts.length})` },
                {
                  id: 'OPEX_RENT',
                  label: `Beban Sewa Gerai / OPEX (${contracts.filter((c) => c.direction === 'OPEX_RENT').length})`,
                },
                {
                  id: 'TENANT_INCOME',
                  label: `Pendapatan Sewa Tenant (${contracts.filter((c) => c.direction === 'TENANT_INCOME').length})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDirectionFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                  directionFilter === f.id
                    ? 'bg-cyan-600 text-white'
                    : isLight
                    ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-500">
            Klik <strong>Catat Pelunasan</strong> untuk posting otomatis ke Buku Kas &amp; Jurnal Umum
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b text-[11px] uppercase tracking-wider ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-950/60 border-slate-800 text-slate-400'
              }`}>
                <th className="py-3 px-4 font-semibold">Arah &amp; Pihak</th>
                <th className="py-3 px-4 font-semibold">Unit Gerai &amp; Skema</th>
                <th className="py-3 px-4 font-semibold">Periode &amp; Jatuh Tempo</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal (Rp)</th>
                <th className="py-3 px-4 font-semibold text-center">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Pelunasan Kas / Bank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {filteredContracts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Belum ada kontrak sewa gerai atau tenant. Klik <strong>Tambah Kontrak Sewa</strong> untuk mulai mencatat.
                  </td>
                </tr>
              ) : (
                filteredContracts.map((c) => {
                  const effAmount = computeEffectiveAmount(c);
                  const displayStatus = resolveDisplayStatus(c);
                  const currentAcc = selectedAccounts[c.id] || c.settlementAccount || '1-10002';

                  return (
                    <tr
                      key={c.id}
                      className={isLight ? 'hover:bg-slate-50/80' : 'hover:bg-slate-800/40'}
                    >
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${
                              c.direction === 'OPEX_RENT'
                                ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                                : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                            }`}
                          >
                            {c.direction === 'OPEX_RENT' ? 'Beban OPEX (6-10201)' : 'Pendapatan Tenant (4-10999)'}
                          </span>
                        </div>
                        <div className="font-bold text-[13px]">{c.partyName}</div>
                        {c.notes && (
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-[240px]">{c.notes}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold">{c.unitLocation}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {c.scheme === 'REVENUE_SHARE' ? (
                            <span className="text-cyan-600 dark:text-cyan-400 font-semibold">
                              Bagi Hasil {c.revenueSharePct || 0}% Omzet POS
                            </span>
                          ) : (
                            <span>Sewa Tetap Bulanan</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold">{c.periodLabel}</div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          Tempo: {c.dueDate}
                        </div>
                        {c.voucherRef && (
                          <div className="text-[10px] font-mono text-emerald-500 mt-0.5">
                            Ref: {c.voucherRef}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right">
                        <div
                          className={`font-mono font-extrabold text-[13px] tabular-nums ${
                            c.direction === 'OPEX_RENT'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {c.direction === 'OPEX_RENT' ? '-' : '+'}Rp {effAmount.toLocaleString('id-ID')}
                        </div>
                        {c.paidAt && (
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            Lunas {c.paidAt.slice(0, 10)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-center">
                        {displayStatus === 'PAID' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Lunas
                          </span>
                        ) : displayStatus === 'OVERDUE' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Jatuh Tempo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                            <Clock className="w-3.5 h-3.5" />
                            Belum Bayar
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {c.status !== 'PAID' ? (
                            <>
                              <select
                                value={currentAcc}
                                onChange={(e) =>
                                  setSelectedAccounts((prev) => ({
                                    ...prev,
                                    [c.id]: e.target.value as '1-10002' | '1-10000' | '1-10001',
                                  }))
                                }
                                aria-label="Pilih Akun Kas/Bank Pelunasan"
                                className={`px-2 py-1.5 rounded-lg border text-[11px] outline-none ${
                                  isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
                                }`}
                              >
                                {ACCOUNT_OPTIONS.map((opt) => (
                                  <option key={opt.code} value={opt.code}>
                                    {opt.label.split(' · ')[1]}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => handleSettleContract(c)}
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition active:scale-95 ${
                                  c.direction === 'OPEX_RENT'
                                    ? 'bg-rose-600 hover:bg-rose-500'
                                    : 'bg-emerald-600 hover:bg-emerald-500'
                                }`}
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                <span>Catat Pelunasan</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRenewPeriod(c)}
                              title="Buat tagihan untuk periode bulan berikutnya"
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                                isLight
                                  ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Periode Berikutnya</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteContract(c.id)}
                            title="Hapus kontrak"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TenantRentManagementTab;
