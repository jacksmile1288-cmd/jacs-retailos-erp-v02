import { Product, Sale, User, PurchaseOrder, InventoryRecord, StockMutation, Terminal, FinanceEntry, AuditLog, SheetConfig, GoodsReceipt, SupplierMaster, CustomerMaster } from '../types';

export const INITIAL_SPREADSHEET_ID = '1XBHEBs5mvsquGLthUEqgsp4wffZhIzNWim4Ax4AIn-g';

export const INITIAL_SHEET_CONFIG: SheetConfig = {
  spreadsheetId: INITIAL_SPREADSHEET_ID,
  apiKey: '',
  appsScriptUrl: '',
  autoSync: false,
  lastSyncTime: '',
  syncStatus: 'connected',
};

export const INITIAL_PROMOTIONS: any[] = [];
export const INITIAL_INVOICES_DUE: any[] = [];

export const INITIAL_TERMINALS: Terminal[] = [
  {
    id: 'T-01',
    name: 'KASIR 01',
    code: 'POS-01',
    colorHex: '#06b6d4',
    neonBorderClass: 'border-[#06b6d4] shadow-[0_0_15px_rgba(6,182,212,0.45)]',
    neonBgClass: 'bg-[#06b6d4]/10 hover:bg-[#06b6d4]/20',
    neonTextClass: 'text-[#06b6d4]',
    location: 'Retail & Wholesaler Modern',
    businessModel: 'Retail & Wholesaler Modern',
    subLabel: 'Data Master',
    modelType: 'retail',
    isActive: true,
    isLocked: true,
    activeOrdersToday: 0,
  },
  {
    id: 'T-02',
    name: 'KASIR 02',
    code: 'POS-02',
    colorHex: '#f59e0b',
    neonBorderClass: 'border-[#f59e0b] shadow-[0_0_15px_rgba(245,158,11,0.45)]',
    neonBgClass: 'bg-[#f59e0b]/10 hover:bg-[#f59e0b]/20',
    neonTextClass: 'text-[#f59e0b]',
    location: 'Food & Beverage (F&B)',
    businessModel: 'Food & Beverage (F&B)',
    subLabel: 'Data Master',
    modelType: 'fnb',
    isActive: false,
    isLocked: true,
    activeOrdersToday: 0,
  },
];

export const INITIAL_USERS: User[] = [
  {
    user_id: 'USR-001',
    id: 'USR-001',
    name: 'Administrator Utama',
    email: 'admin@jacs-erp.com',
    division: 'Super Admin',
    role: 'Super Admin',
    status: 'Active',
    pin: '1234',
    avatar: null,
    avatarUrl: null,
  },
  {
    user_id: 'USR-002',
    id: 'USR-002',
    name: 'Manager Eksekutif',
    email: 'manager@jacs-erp.com',
    division: 'Executive Manager',
    role: 'Manager',
    status: 'Active',
    pin: '1234',
    avatar: null,
    avatarUrl: null,
  },
  {
    user_id: 'USR-003',
    id: 'USR-003',
    name: 'Kasir Utama 01',
    email: 'kasir01@jacs-erp.com',
    division: 'POS & Kasir',
    role: 'Kasir',
    status: 'Active',
    pin: '1101',
    assignedTerminalId: 'T-01',
    avatar: null,
    avatarUrl: null,
  },
];

export const INITIAL_SUPPLIERS: SupplierMaster[] = [];
export const INITIAL_CUSTOMERS: CustomerMaster[] = [];
export const INITIAL_PRODUCTS: Product[] = [];
export const INITIAL_SALES: Sale[] = [];
export const INITIAL_FINANCE: FinanceEntry[] = [];
export const INITIAL_PURCHASING: PurchaseOrder[] = [];
export const INITIAL_GOODS_RECEIPTS: GoodsReceipt[] = [];
export const initialGoodsReceipts: GoodsReceipt[] = [];
export const INITIAL_INVENTORY: InventoryRecord[] = [];
export const INITIAL_STOCK_MUTATIONS: StockMutation[] = [];
export const INITIAL_AUDIT_LOGS: AuditLog[] = [];
export const INITIAL_PURCHASE_REQUESTS: import('../types').PurchaseRequest[] = [];
export const INITIAL_APPROVALS: import('../types').ApprovalItem[] = [];

import { generateTerminalConfigs } from '../utils/terminalConfigUtils';
import { createBusinessDomainConfig } from '../utils/businessDomainConfig';

export const DEFAULT_BUSINESS_PROFILE: import('../types').BusinessEntityProfile = {
  name: '',
  category: 'Minimarket',
  address: '',
  npwp: '',
  phone: '',
  email: '',
  logoUrl: '',
  headerNote: '',
  footerNote: 'Terima kasih atas kunjungan & kepercayaan Anda.',
  bankName: '',
  bankAccountNumber: '',
  bankAccountHolder: '',
  directorName: '',
  stampLabel: '',
  isConfigured: false,
  domainConfig: createBusinessDomainConfig('MINIMARKET', {
    isHybridMultiUnit: false,
    activeStationCount: 2,
  }),
  posUnitCount: 2,
  cashierArchitecture: 'CENTRALIZED_FRONTEND',
  terminalConfigs: generateTerminalConfigs(2, 'CENTRALIZED_FRONTEND', 'Minimarket'),
};
