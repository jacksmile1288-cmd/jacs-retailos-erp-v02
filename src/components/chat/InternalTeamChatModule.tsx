import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Boxes,
  ChevronLeft,
  CreditCard,
  Globe,
  HelpCircle,
  Lock,
  Megaphone,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smile,
  ThumbsUp,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { InternalChatDivisionKey, InternalChatMessage } from '../../types';
import {
  RBAC_ROLE_META,
  RbacRole,
  TEAM_CHAT_ACCESS_DENIED_HEADLINE,
  canAccessInternalTeamChat,
  canAccessPrivateChatDivision,
  getDivisionKeyFromThreadId,
  resolveRbacRole,
} from '../../utils/rbacPermissions';
import { normalizeAppLanguage } from '../../utils/moduleHeaderConfig';
import {
  filterRealTeamChatMessages,
  isUnreadRealTeamChatMessage,
} from '../../utils/chatMessageFilters';

type SimpleChatTab = 'UMUM' | 'PRIBADI' | 'BANTUAN';

interface PrivateDivisionOption {
  key: InternalChatDivisionKey;
  threadId: string;
  label: { id: string; en: string };
  shortLabel: { id: string; en: string };
  subtitle: { id: string; en: string };
  privacyNote: { id: string; en: string };
  icon: React.ComponentType<{ className?: string }>;
}

interface QuickHelpChip {
  id: string;
  label: { id: string; en: string };
  query: { id: string; en: string };
}

export interface InternalTeamChatModuleProps {
  compactFloating?: boolean;
  onMinimize?: () => void;
}

const GENERAL_THREAD_ID = '#umum-operasional';

const PRIVATE_DIVISIONS: PrivateDivisionOption[] = [
  {
    key: 'WAREHOUSE',
    threadId: 'div:warehouse',
    label: { id: 'Gudang & Logistik', en: 'Warehouse & Logistics' },
    shortLabel: { id: 'Gudang', en: 'Warehouse' },
    subtitle: {
      id: 'Stok, penerimaan barang & label rak',
      en: 'Inventory, goods receipt & shelf labels',
    },
    privacyNote: {
      id: 'Privat Divisi Gudang + Owner / Supervisor',
      en: 'Private to Warehouse Division + Owner / Supervisor',
    },
    icon: Boxes,
  },
  {
    key: 'PURCHASING',
    threadId: 'div:purchasing',
    label: { id: 'Pembelian / PO', en: 'Purchasing / PO' },
    shortLabel: { id: 'Pembelian', en: 'Purchasing' },
    subtitle: {
      id: 'PO supplier, harga beli & jadwal kirim',
      en: 'Supplier POs, purchase pricing & delivery schedule',
    },
    privacyNote: {
      id: 'Privat Divisi Pembelian + Owner / Supervisor',
      en: 'Private to Purchasing Division + Owner / Supervisor',
    },
    icon: ShoppingBag,
  },
  {
    key: 'FINANCE',
    threadId: 'div:finance',
    label: { id: 'Keuangan & Akuntansi', en: 'Finance & Accounting' },
    shortLabel: { id: 'Keuangan', en: 'Finance' },
    subtitle: {
      id: 'Rekonsiliasi kas, Z-Report & jurnal',
      en: 'Cash reconciliation, Z-Report & journals',
    },
    privacyNote: {
      id: 'Privat Divisi Keuangan + Owner / Supervisor',
      en: 'Private to Finance Division + Owner / Supervisor',
    },
    icon: CreditCard,
  },
  {
    key: 'MANAGEMENT',
    threadId: 'div:management',
    label: { id: 'Supervisor & Manajemen', en: 'Supervisor & Management' },
    shortLabel: { id: 'Manajemen', en: 'Management' },
    subtitle: {
      id: 'Audit void/diskon, margin & PIN',
      en: 'Void/discount audit, margins & PIN policy',
    },
    privacyNote: {
      id: 'Privat Khusus Owner & Supervisor',
      en: 'Private to Owner & Supervisor only',
    },
    icon: ShieldCheck,
  },
];

const QUICK_REACTIONS = ['👍', '❤️', '✅', '🔥', '🙏', '😂'];
const COMPOSER_EMOJIS = ['👍', '❤️', '✅', '🔥', '🙏', '😂', '📦', '🧾', '📊', '🔒', '👏'];

const QUICK_HELP_CHIPS: QuickHelpChip[] = [
  {
    id: 'master',
    label: { id: 'Kolom Master', en: 'Master Columns' },
    query: {
      id: 'Apa struktur kolom standar Master Data produk?',
      en: 'What is the standard column structure for Master Data products?',
    },
  },
  {
    id: 'sheets',
    label: { id: '5 Tab Sheets', en: '5 Sheet Tabs' },
    query: {
      id: 'Jelaskan 5 tab Google Sheets dan Supabase Sync.',
      en: 'Explain the 5 Google Sheets tabs and Supabase Sync.',
    },
  },
  {
    id: 'pin',
    label: { id: 'PIN & Privasi', en: 'PIN & Privacy' },
    query: {
      id: 'Bagaimana aturan PIN Supervisor dan Privasi Divisi?',
      en: 'How do Supervisor PIN and Division Privacy rules work?',
    },
  },
  {
    id: 'sop',
    label: { id: 'SOP Divisi', en: 'Division SOP' },
    query: {
      id: 'Ringkas SOP cara kerja per divisi.',
      en: 'Summarize the standard operating procedures per division.',
    },
  },
  {
    id: 'thermal',
    label: { id: 'Thermal & WA', en: 'Thermal & WA' },
    query: {
      id: 'Panduan struk thermal 58/80mm, label rak, dan WA Z-Report.',
      en: 'Guide for 58/80mm thermal receipts, shelf labels, and WhatsApp Z-Report.',
    },
  },
];

function buildQuickHelpReply(rawQuery: string, storeName: string, isEn: boolean): string {
  const q = rawQuery.toLowerCase();

  if (
    q.includes('kolom') ||
    q.includes('column') ||
    q.includes('master') ||
    q.includes('barcode') ||
    q.includes('excel')
  ) {
    return isEn
      ? [
          'Standard Master Data Columns:',
          'No / barcode / ID / CAT / NOCAT / Product Name / VARIANT / UNIT / UNIT-QTY / PRICE / BRAND / MANUFACTURE / SUPPLIER',
          '• Use Download Template or AI Smart Mapper in Master Data.',
        ].join('\n')
      : [
          'Kolom Standar Master Data:',
          'No urut / barcode / ID / CAT / NOCAT / nama Product / VARIANT / SATUAN / UNIT-JUMLAH / HARGA / BRAND / MANUFACTURE / SUPLIER',
          '• Gunakan Unduh Template atau AI Smart Mapper di Master Data.',
        ].join('\n');
  }

  if (q.includes('sheet') || q.includes('supabase') || q.includes('sync') || q.includes('cloud')) {
    return isEn
      ? [
          '5 Google Sheets Tabs & Supabase Sync:',
          '1) SNAPSHOT_SYSTEM · 2) MASTER_PRODUK · 3) TRANSAKSI_POS · 4) ARUS_KEUANGAN · 5) JURNAL_AKUNTANSI',
          '• Supabase table: jacs_erp_snapshots (auto-syncs team chat & operational snapshots).',
        ].join('\n')
      : [
          '5 Tab Google Sheets & Supabase:',
          '1) SNAPSHOT_SYSTEM · 2) MASTER_PRODUK · 3) TRANSAKSI_POS · 4) ARUS_KEUANGAN · 5) JURNAL_AKUNTANSI',
          '• Tabel Supabase: jacs_erp_snapshots (otomatis menyimpan chat tim & data operasional).',
        ].join('\n');
  }

  if (
    q.includes('pin') ||
    q.includes('privasi') ||
    q.includes('privacy') ||
    q.includes('rbac') ||
    q.includes('kasir') ||
    q.includes('cashier')
  ) {
    return isEn
      ? [
          'Privacy & Supervisor PIN Rules:',
          '• Division Private Chats are isolated (only authorized division members + Owner/Supervisor).',
          '• POS Cashiers are excluded from Team Chat to keep checkout fast and focused.',
          '• Void, item removal, manual discounts & cash drawer open require Supervisor PIN (default 123456).',
        ].join('\n')
      : [
          'Aturan Privasi & PIN Supervisor:',
          '• Chat Pribadi per Divisi terisolasi (hanya divisi terkait + Owner/Supervisor).',
          '• Kasir POS dikecualikan dari Chat Tim agar transaksi tetap fokus.',
          '• Void, hapus item, diskon manual & buka laci wajib PIN Supervisor (default 123456).',
        ].join('\n');
  }

  if (
    q.includes('thermal') ||
    q.includes('struk') ||
    q.includes('receipt') ||
    q.includes('wa') ||
    q.includes('whatsapp') ||
    q.includes('label')
  ) {
    return isEn
      ? [
          `Thermal Receipts, Labels & WhatsApp (${storeName}):`,
          '• Thermal Receipts: 58mm (32 chars) & 80mm (48 chars) + Auto-Print.',
          '• Shelf Labels: 60x35mm, 70x40mm, 40x25mm.',
          '• Customer Digital WhatsApp Receipt & Owner Z-Report WhatsApp are active.',
        ].join('\n')
      : [
          `Struk Thermal, Label & WA (${storeName}):`,
          '• Struk Thermal: 58mm (32 char) & 80mm (48 char) + Auto-Print.',
          '• Label Rak: 60x35mm, 70x40mm, 40x25mm.',
          '• Struk Digital WA pelanggan & Z-Report WA Owner aktif otomatis.',
        ].join('\n');
  }

  if (q.includes('sop') || q.includes('divisi') || q.includes('division') || q.includes('kerja')) {
    return isEn
      ? [
          'Division SOP Summary:',
          '• Warehouse: Check expiry, process GRN, print shelf labels, stock opname.',
          '• Purchasing: Monitor low stock thresholds & issue supplier POs.',
          '• Finance: Reconcile Z-Reports, cashflow & accounting journals.',
          '• Management: Audit voids/discounts & monitor Cloud Sync health.',
        ].join('\n')
      : [
          'Ringkas SOP Divisi:',
          '• Gudang: Cek ED, input PO masuk, cetak label rak, opname.',
          '• Pembelian: Pantau stok minimum & terbitkan PO.',
          '• Keuangan: Rekonsiliasi Z-Report, kas & jurnal.',
          '• Manajemen: Audit void/diskon & pantau Cloud Sync.',
        ].join('\n');
  }

  return isEn
    ? [
        `JacS Quick Help (${storeName}):`,
        'Click any topic chip above or type a question about Master Columns, 5 Sheet Tabs, PIN & Privacy, Division SOP, or Thermal & WA.',
      ].join('\n')
    : [
        `Bantuan Cepat JacS (${storeName}):`,
        'Klik salah satu tombol topik di atas atau ketik pertanyaan soal Kolom Master, 5 Tab Sheets, PIN & Privasi, SOP Divisi, atau Thermal & WA.',
      ].join('\n');
}

function formatTimeShort(iso: string, isEn: boolean): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString(isEn ? 'en-US' : 'id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const InternalTeamChatModule: React.FC<InternalTeamChatModuleProps> = ({
  compactFloating = false,
  onMinimize,
}) => {
  const {
    theme,
    language,
    currentUser,
    isSuperAdminAuthenticated,
    setActiveNav,
    businessProfile,
    internalChatMessages,
    setActiveInternalChatRoom,
    sendInternalChatMessage,
    toggleInternalChatReaction,
    markInternalChatThreadRead,
    callAllNonCashierToGeneralChat,
  } = useApp();

  const isLight = theme === 'light';
  const lang = normalizeAppLanguage(language);
  const isEn = lang === 'en';
  const activeRbacRole: RbacRole = resolveRbacRole(currentUser, isSuperAdminAuthenticated);
  const canUseChat = canAccessInternalTeamChat(activeRbacRole);

  const [activeTab, setActiveTab] = useState<SimpleChatTab>('UMUM');
  const [openedPrivateDivision, setOpenedPrivateDivision] =
    useState<InternalChatDivisionKey | null>(null);
  const [draftText, setDraftText] = useState('');
  const [openReactionForId, setOpenReactionForId] = useState<string | null>(null);
  const [isEmojiTrayOpen, setIsEmojiTrayOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const storeName = businessProfile?.companyName || businessProfile?.name || 'Unit Bisnis Aktif';

  const currentActorKey = useMemo(() => {
    if (currentUser?.id) return `user:${currentUser.id}`;
    return `role:${activeRbacRole}`;
  }, [currentUser?.id, activeRbacRole]);

  const currentActorName = currentUser?.name || RBAC_ROLE_META[activeRbacRole].label;
  const currentActorDivision = useMemo(() => {
    if (activeRbacRole === 'OWNER') return isEn ? 'Owner / Management' : 'Owner / Manajemen';
    if (activeRbacRole === 'MANAGER') return isEn ? 'Supervisor / Management' : 'Supervisor / Manajemen';
    if (activeRbacRole === 'WAREHOUSE') return isEn ? 'Warehouse & Purchasing' : 'Gudang & Pembelian';
    return 'Back-Office';
  }, [activeRbacRole, isEn]);

  const activeDivisionOption = useMemo(() => {
    if (!openedPrivateDivision) return null;
    return PRIVATE_DIVISIONS.find((d) => d.key === openedPrivateDivision) || null;
  }, [openedPrivateDivision]);

  const isCurrentPrivateAuthorized = useMemo(() => {
    if (activeTab !== 'PRIBADI' || !activeDivisionOption) return true;
    return canAccessPrivateChatDivision(activeDivisionOption.key, activeRbacRole, currentUser);
  }, [activeTab, activeDivisionOption, activeRbacRole, currentUser]);

  const activeThreadId = useMemo(() => {
    if (activeTab === 'UMUM') return GENERAL_THREAD_ID;
    if (activeTab === 'BANTUAN') return 'info-assistant';
    if (activeDivisionOption) return activeDivisionOption.threadId;
    return null;
  }, [activeTab, activeDivisionOption]);

  const authorizedMessages = useMemo(() => {
    return filterRealTeamChatMessages(internalChatMessages).filter((msg) => {
      if (msg.mode === 'DIVISION' || msg.isPrivateDivision) {
        const divKey = msg.divisionKey || getDivisionKeyFromThreadId(msg.threadId);
        if (divKey && !canAccessPrivateChatDivision(divKey, activeRbacRole, currentUser)) {
          return false;
        }
      }
      return true;
    });
  }, [internalChatMessages, activeRbacRole, currentUser]);

  const threadMessages = useMemo(() => {
    if (!activeThreadId || !isCurrentPrivateAuthorized) return [];
    return authorizedMessages
      .filter((m) => m.threadId === activeThreadId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [authorizedMessages, activeThreadId, isCurrentPrivateAuthorized]);

  const unreadByThread = useMemo(() => {
    const map: Record<string, number> = {};
    for (const msg of authorizedMessages) {
      if (!isUnreadRealTeamChatMessage(msg, currentActorKey, currentUser?.id)) continue;
      map[msg.threadId] = (map[msg.threadId] || 0) + 1;
    }
    return map;
  }, [authorizedMessages, currentActorKey, currentUser?.id]);

  const unreadUmum = unreadByThread[GENERAL_THREAD_ID] || 0;
  const unreadPribadi = useMemo(() => {
    return PRIVATE_DIVISIONS.reduce((sum, div) => {
      if (!canAccessPrivateChatDivision(div.key, activeRbacRole, currentUser)) return sum;
      return sum + (unreadByThread[div.threadId] || 0);
    }, 0);
  }, [unreadByThread, activeRbacRole, currentUser]);

  // Sinkronkan ruang aktif ke AppContext agar tombol melayang kanan bawah tahu status aktif/divisi
  useEffect(() => {
    if (!canUseChat) {
      setActiveInternalChatRoom(null);
      return;
    }

    if (activeTab === 'UMUM') {
      setActiveInternalChatRoom({
        mode: 'PUBLIC',
        threadId: GENERAL_THREAD_ID,
        label: isEn ? 'General Chat' : 'Chat Umum',
        shortLabel: isEn ? 'General Chat' : 'Chat Umum',
        isPrivateDivision: false,
        openedAt: new Date().toISOString(),
      });
    } else if (activeTab === 'PRIBADI' && activeDivisionOption && isCurrentPrivateAuthorized) {
      setActiveInternalChatRoom({
        mode: 'DIVISION',
        threadId: activeDivisionOption.threadId,
        label: activeDivisionOption.label[lang],
        shortLabel: activeDivisionOption.shortLabel[lang],
        divisionKey: activeDivisionOption.key,
        isPrivateDivision: true,
        openedAt: new Date().toISOString(),
      });
    } else if (activeTab === 'BANTUAN') {
      setActiveInternalChatRoom({
        mode: 'INFO',
        threadId: 'info-assistant',
        label: isEn ? 'Help' : 'Bantuan',
        shortLabel: isEn ? 'Help' : 'Bantuan',
        isPrivateDivision: false,
        openedAt: new Date().toISOString(),
      });
    } else {
      setActiveInternalChatRoom(null);
    }
  }, [
    canUseChat,
    activeTab,
    activeDivisionOption,
    isCurrentPrivateAuthorized,
    setActiveInternalChatRoom,
    isEn,
    lang,
  ]);

  useEffect(() => {
    if (!canUseChat || !activeThreadId || !isCurrentPrivateAuthorized) return;
    markInternalChatThreadRead(activeThreadId, currentActorKey);
  }, [
    canUseChat,
    activeThreadId,
    isCurrentPrivateAuthorized,
    currentActorKey,
    markInternalChatThreadRead,
    threadMessages.length,
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThreadId, threadMessages.length]);

  if (!canUseChat) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center p-6">
        <div
          className={`max-w-md w-full p-6 rounded-2xl border text-center space-y-3 ${
            isLight
              ? 'bg-white border-rose-300 text-slate-900'
              : 'bg-slate-900 border-rose-500/40 text-slate-100'
          }`}
        >
          <div className="w-11 h-11 mx-auto rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-500 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-rose-500">
            {isEn
              ? 'Access Denied — Team Chat is restricted to Back-Office divisions'
              : TEAM_CHAT_ACCESS_DENIED_HEADLINE}
          </h2>
          <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            {isEn
              ? 'POS Cashier role is excluded from Team Chat to keep checkout fast and distraction-free.'
              : 'Peran Kasir POS dikecualikan dari Chat Tim agar transaksi kasir tetap cepat.'}
          </p>
          <button
            type="button"
            onClick={() => setActiveNav('pos')}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEn ? 'Back to POS Cashier' : 'Kembali ke Kasir POS'}</span>
          </button>
        </div>
      </div>
    );
  }

  const handleCallAll = () => {
    callAllNonCashierToGeneralChat({
      senderId: currentActorKey,
      senderName: currentActorName,
      senderRole: activeRbacRole,
      senderDivision: currentActorDivision,
    });
    setActiveTab('UMUM');
    setOpenedPrivateDivision(null);
    setOpenReactionForId(null);
    setIsEmojiTrayOpen(false);
  };

  const handleSend = (overrideText?: string) => {
    if (!activeThreadId || !isCurrentPrivateAuthorized) return;
    const text = (overrideText ?? draftText).trim();
    if (!text) return;

    const mode =
      activeTab === 'UMUM' ? 'PUBLIC' : activeTab === 'PRIBADI' ? 'DIVISION' : 'INFO';

    sendInternalChatMessage({
      mode,
      threadId: activeThreadId,
      divisionKey:
        activeTab === 'PRIBADI' && activeDivisionOption ? activeDivisionOption.key : undefined,
      isPrivateDivision: activeTab === 'PRIBADI',
      senderId: currentActorKey,
      senderName: currentActorName,
      senderRole: activeRbacRole,
      senderDivision: currentActorDivision,
      content: text,
      readBy: [currentActorKey],
    });

    setDraftText('');
    setIsEmojiTrayOpen(false);
    setOpenReactionForId(null);

    if (activeTab === 'BANTUAN') {
      sendInternalChatMessage({
        mode: 'INFO',
        threadId: 'info-assistant',
        senderId: 'jacs-info-bot',
        senderName: isEn ? 'JacS Help' : 'Bantuan JacS',
        senderRole: 'SYSTEM',
        senderDivision: isEn ? 'Help Center' : 'Pusat Bantuan',
        isInfoBot: true,
        content: buildQuickHelpReply(text, storeName, isEn),
        readBy: [currentActorKey],
      });
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    setDraftText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${emoji} `);
    inputRef.current?.focus();
  };

  const handleClosePanel = () => {
    setActiveInternalChatRoom(null);
    setOpenReactionForId(null);
    setIsEmojiTrayOpen(false);
    if (onMinimize) {
      onMinimize();
    } else {
      setActiveNav('executive');
    }
  };

  const totalUnreadCount = unreadUmum + unreadPribadi;

  const isRoomActiveGreen =
    activeTab === 'UMUM' ||
    activeTab === 'BANTUAN' ||
    (activeTab === 'PRIBADI' && Boolean(activeDivisionOption) && isCurrentPrivateAuthorized);

  const hasHeaderActivity = isRoomActiveGreen || totalUnreadCount > 0;

  const containerSizeClass = compactFloating
    ? 'w-[356px] sm:w-[372px] max-w-[calc(100vw-1.5rem)] h-[510px] max-h-[calc(100vh-7.5rem)] shadow-2xl'
    : 'w-full max-w-[380px] mx-auto h-[540px] shadow-xl';

  const shellTone = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#111722] border-slate-700/80 text-slate-100';

  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const activeStatusLine =
    activeTab === 'UMUM'
      ? isEn
        ? 'Active · General Chat'
        : 'Aktif · Chat Umum'
      : activeTab === 'BANTUAN'
      ? isEn
        ? 'Active · Help'
        : 'Aktif · Bantuan'
      : activeDivisionOption
      ? isCurrentPrivateAuthorized
        ? `${isEn ? 'Active' : 'Aktif'} · ${activeDivisionOption.shortLabel[lang]}`
        : isEn
        ? 'Inactive · Locked'
        : 'Tidak Aktif · Terkunci'
      : isEn
      ? 'Select Division'
      : 'Pilih Divisi';

  return (
    <div
      id="panel-floating-team-chat"
      className={`rounded-2xl border overflow-hidden flex flex-col ${containerSizeClass} ${shellTone}`}
    >
      {/* Header Chat Ringkas + Tombol Keluar "X" di Kanan Atas */}
      <header
        className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0c111a] border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`relative w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all ${
              hasHeaderActivity
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/40 ring-2 ring-emerald-400/50'
                : isLight
                ? 'bg-slate-200 text-slate-500'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            {totalUnreadCount > 0 ? (
              <span
                className={`absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-mono font-bold flex items-center justify-center ring-2 ${
                  isLight ? 'ring-slate-50' : 'ring-[#0c111a]'
                }`}
              >
                {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
              </span>
            ) : (
              <span
                className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ${
                  isRoomActiveGreen ? 'bg-emerald-400' : 'bg-slate-400'
                } ${isLight ? 'ring-slate-50' : 'ring-[#0c111a]'}`}
              />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-[13px] font-bold leading-tight truncate">
              {isEn ? 'Team Chat' : 'Chat Tim'}
            </h2>
            <div className="flex items-center gap-1.5 text-[10.5px] leading-tight mt-0.5">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isRoomActiveGreen ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <span
                className={
                  isRoomActiveGreen
                    ? 'text-emerald-500 font-semibold truncate'
                    : 'text-slate-400 font-medium truncate'
                }
              >
                {activeStatusLine}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Tombol 1-Klik Panggil Semua / Call All ke Chat Umum */}
          <button
            type="button"
            id="btn-chat-call-all"
            onClick={handleCallAll}
            className={`h-7 px-2 rounded-lg border text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
              isLight
                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
            }`}
            title={
              isEn
                ? 'Call all non-cashier team members into General Chat'
                : 'Panggil seluruh anggota non-kasir masuk ke Chat Umum'
            }
          >
            <Megaphone className="w-3 h-3 shrink-0" />
            <span>{isEn ? 'Call All' : 'Panggil Semua'}</span>
          </button>

          <button
            type="button"
            id="btn-chat-close-x"
            onClick={handleClosePanel}
            className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-rose-50 hover:border-rose-300 border-slate-200 text-slate-600 hover:text-rose-600'
                : 'bg-slate-900 hover:bg-rose-950/60 hover:border-rose-500/50 border-slate-700 text-slate-300 hover:text-rose-400'
            }`}
            title={isEn ? 'Close Team Chat' : 'Tutup Chat Tim'}
            aria-label={isEn ? 'Close Team Chat' : 'Tutup Chat Tim'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 3 Tab Sederhana: Umum / General · Pribadi / Private · Bantuan / Help */}
      <nav
        className={`px-2.5 py-2 border-b grid grid-cols-3 gap-1 shrink-0 ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#111722] border-slate-800'
        }`}
      >
        {(
          [
            { id: 'UMUM', label: isEn ? 'General' : 'Umum', icon: Globe, unread: unreadUmum },
            { id: 'PRIBADI', label: isEn ? 'Private' : 'Pribadi', icon: Lock, unread: unreadPribadi },
            { id: 'BANTUAN', label: isEn ? 'Help' : 'Bantuan', icon: HelpCircle, unread: 0 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          const hasTabUnread = tab.unread > 0;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setOpenReactionForId(null);
                setIsEmojiTrayOpen(false);
                if (tab.id === 'PRIBADI') {
                  setOpenedPrivateDivision(null);
                }
              }}
              className={`h-8 px-2 rounded-lg text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/35 ring-1 ring-emerald-400/60'
                  : hasTabUnread
                  ? isLight
                    ? 'bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800'
                    : 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300'
                  : isLight
                  ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {hasTabUnread && (
                <span className="min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9.5px] font-mono font-bold inline-flex items-center justify-center shadow-xs shadow-red-500/40">
                  {tab.unread > 99 ? '99+' : tab.unread}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* BODY UTAMA */}
      {activeTab === 'PRIBADI' && !activeDivisionOption ? (
        /* DAFTAR PILIH DIVISI — Klik Langsung Masuk ke Ruang Pribadi Divisi */
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className={`text-[11px] font-semibold ${mutedText}`}>
              {isEn ? 'Select Division (Private Chat)' : 'Pilih Divisi (Chat Pribadi)'}
            </span>
            <span className={`text-[10px] inline-flex items-center gap-1 ${mutedText}`}>
              <Lock className="w-2.5 h-2.5" />
              {isEn ? 'Private' : 'Privat'}
            </span>
          </div>

          {PRIVATE_DIVISIONS.map((div) => {
            const Icon = div.icon;
            const isAllowed = canAccessPrivateChatDivision(div.key, activeRbacRole, currentUser);
            const unread = isAllowed ? unreadByThread[div.threadId] || 0 : 0;
            const hasDivUnread = unread > 0;

            return (
              <button
                key={div.key}
                type="button"
                onClick={() => setOpenedPrivateDivision(div.key)}
                className={`w-full text-left p-2.5 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer ${
                  hasDivUnread
                    ? isLight
                      ? 'bg-emerald-50/75 hover:bg-emerald-50 border-emerald-300 text-slate-900'
                      : 'bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/45 text-slate-100'
                    : isLight
                    ? 'bg-slate-50 hover:bg-emerald-50/60 border-slate-200 hover:border-emerald-300 text-slate-900'
                    : 'bg-slate-900/70 hover:bg-slate-800/90 border-slate-800 hover:border-emerald-500/40 text-slate-100'
                } ${!isAllowed ? 'opacity-70' : ''}`}
              >
                <div
                  className={`relative w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                    hasDivUnread
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/35 ring-2 ring-emerald-400/50'
                      : isAllowed
                      ? isLight
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                        : 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-400'
                      : isLight
                      ? 'bg-slate-200/80 border border-slate-300 text-slate-500'
                      : 'bg-slate-800 border border-slate-700 text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span
                    className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ${
                      hasDivUnread
                        ? 'bg-red-500'
                        : isAllowed
                        ? 'bg-emerald-500'
                        : 'bg-slate-400'
                    } ${isLight ? 'ring-white' : 'ring-slate-900'}`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold truncate">{div.label[lang]}</span>
                    {hasDivUnread ? (
                      <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-red-500 text-white text-[10px] font-mono font-bold inline-flex items-center justify-center shadow-xs shadow-red-500/40 shrink-0">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    ) : (
                      <span
                        className={`text-[10px] font-medium shrink-0 ${
                          isAllowed ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      >
                        {isAllowed ? (isEn ? 'Active' : 'Aktif') : isEn ? 'Locked' : 'Terkunci'}
                      </span>
                    )}
                  </div>
                  <p className={`text-[11px] truncate mt-0.5 ${mutedText}`}>{div.subtitle[lang]}</p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* RUANG CHAT AKTIF (Umum / Pribadi Divisi Terpilih / Bantuan) */
        <>
          {/* Sub-bar untuk Ruang Pribadi Divisi yang Sedang Dibuka */}
          {activeTab === 'PRIBADI' && activeDivisionOption && (
            <div
              className={`px-3 py-1.5 border-b flex items-center justify-between gap-2 shrink-0 ${
                isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-slate-950/50 border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setOpenedPrivateDivision(null)}
                className={`text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer hover:underline ${
                  isLight ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Divisions' : 'Divisi'}</span>
              </button>

              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isCurrentPrivateAuthorized ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                <span className="text-[11.5px] font-bold truncate">
                  {activeDivisionOption.label[lang]}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-semibold border shrink-0 ${
                    isCurrentPrivateAuthorized
                      ? isLight
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-slate-500/15 border-slate-500/35 text-slate-400'
                  }`}
                >
                  <Lock className="w-2.5 h-2.5" />
                  {isCurrentPrivateAuthorized
                    ? isEn
                      ? 'Private'
                      : 'Privat'
                    : isEn
                    ? 'Locked'
                    : 'Terkunci'}
                </span>
              </div>
            </div>
          )}

          {/* Quick Chips khusus Tab Bantuan */}
          {activeTab === 'BANTUAN' && (
            <div
              className={`px-3 py-2 border-b flex items-center gap-1.5 overflow-x-auto shrink-0 ${
                isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-slate-950/40 border-slate-800'
              }`}
            >
              {QUICK_HELP_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleSend(chip.query[lang])}
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    isLight
                      ? 'bg-white hover:bg-emerald-50 border-slate-200 hover:border-emerald-300 text-slate-700'
                      : 'bg-slate-900 hover:bg-emerald-950/50 border-slate-700 hover:border-emerald-600/60 text-slate-200'
                  }`}
                >
                  {chip.label[lang]}
                </button>
              ))}
            </div>
          )}

          {/* Jika Divisi Privat Terkunci bagi Peran Aktif */}
          {activeTab === 'PRIBADI' && activeDivisionOption && !isCurrentPrivateAuthorized ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-5 space-y-3">
              <div className="w-11 h-11 rounded-xl bg-slate-500/15 border border-slate-500/35 text-slate-400 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold">
                  {isEn ? 'Private Room Locked' : 'Ruang Privat Terkunci'}
                </p>
                <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                  {activeDivisionOption.privacyNote[lang]}.{' '}
                  {isEn
                    ? 'Messages in this division cannot be accessed from other divisions.'
                    : 'Pesan divisi ini tidak dapat diakses dari divisi lain.'}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOpenedPrivateDivision(null)}
                  className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                  }`}
                >
                  {isEn ? 'Choose Another Division' : 'Pilih Divisi Lain'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('UMUM');
                    setOpenedPrivateDivision(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                >
                  {isEn ? 'Go to General Chat' : 'Ke Chat Umum'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Daftar Pesan Standar */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
                {threadMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-1.5">
                    <MessageSquare className={`w-6 h-6 ${mutedText}`} />
                    <p className="text-xs font-semibold">
                      {isEn ? 'No messages yet' : 'Belum ada pesan'}
                    </p>
                    <p className={`text-[11px] ${mutedText}`}>
                      {isEn
                        ? 'Start the conversation by typing a message below.'
                        : 'Mulai percakapan dengan mengetik pesan di bawah.'}
                    </p>
                  </div>
                ) : (
                  threadMessages.map((msg: InternalChatMessage) => {
                    const isOwn = msg.senderId === currentActorKey;
                    const reactionEntries = Object.entries(msg.reactions || {}).filter(
                      ([, usersList]) => Array.isArray(usersList) && usersList.length > 0
                    );
                    const hasLiked = Boolean(msg.reactions?.['👍']?.includes(currentActorKey));

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-1 mb-0.5 px-1 text-[10px]">
                          <span className="font-semibold">
                            {isOwn ? (isEn ? 'You' : 'Anda') : msg.senderName}
                          </span>
                          <span className={mutedText}>·</span>
                          <span className={`font-mono ${mutedText}`}>
                            {formatTimeShort(msg.createdAt, isEn)}
                          </span>
                        </div>

                        <div className="max-w-[88%] relative">
                          <div
                            className={`px-3 py-2 rounded-2xl border text-[12px] leading-relaxed whitespace-pre-line break-words ${
                              msg.isCallAll
                                ? isLight
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                  : 'bg-emerald-500/15 border-emerald-500/45 text-emerald-100'
                                : isOwn
                                ? isLight
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-emerald-500/20 text-slate-100 border-emerald-500/40'
                                : isLight
                                ? 'bg-slate-100 text-slate-900 border-slate-200'
                                : 'bg-slate-900 text-slate-100 border-slate-800'
                            }`}
                          >
                            {msg.isCallAll && (
                              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-500 mb-1">
                                <Megaphone className="w-3 h-3" />
                                <span>
                                  {isEn ? 'Call All · Team Chat' : 'Panggil Semua · Chat Bersama'}
                                </span>
                              </div>
                            )}
                            {msg.content}
                          </div>

                          {/* Reaksi Emoticon Ringkas */}
                          <div
                            className={`mt-1 flex flex-wrap items-center gap-1 ${
                              isOwn ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {reactionEntries.map(([emoji, usersList]) => {
                              const reacted = usersList.includes(currentActorKey);
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() =>
                                    toggleInternalChatReaction(msg.id, emoji, currentActorKey)
                                  }
                                  className={`px-1.5 py-0.5 rounded-md border text-[10px] font-mono inline-flex items-center gap-0.5 cursor-pointer ${
                                    reacted
                                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-500 font-bold'
                                      : isLight
                                      ? 'bg-white border-slate-200 text-slate-700'
                                      : 'bg-slate-900 border-slate-700 text-slate-300'
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  <span>{usersList.length}</span>
                                </button>
                              );
                            })}

                            <button
                              type="button"
                              onClick={() =>
                                toggleInternalChatReaction(msg.id, '👍', currentActorKey)
                              }
                              className={`p-1 rounded-md border text-[10px] inline-flex items-center cursor-pointer transition-colors ${
                                hasLiked
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                                  : isLight
                                  ? 'border-transparent hover:bg-slate-100 text-slate-400 hover:text-slate-700'
                                  : 'border-transparent hover:bg-slate-800 text-slate-500 hover:text-slate-200'
                              }`}
                              title={isEn ? 'Like (👍)' : 'Suka (👍)'}
                              aria-label={isEn ? 'Like' : 'Suka'}
                            >
                              <ThumbsUp className="w-2.5 h-2.5" />
                            </button>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenReactionForId((prev) =>
                                    prev === msg.id ? null : msg.id
                                  )
                                }
                                className={`p-1 rounded-md text-[10px] inline-flex items-center cursor-pointer transition-colors ${
                                  isLight
                                    ? 'hover:bg-slate-100 text-slate-400 hover:text-slate-700'
                                    : 'hover:bg-slate-800 text-slate-500 hover:text-slate-200'
                                }`}
                                title={isEn ? 'Emoji' : 'Emoticon'}
                                aria-label={isEn ? 'Pick emoji' : 'Pilih emoticon'}
                              >
                                <Smile className="w-2.5 h-2.5" />
                              </button>

                              {openReactionForId === msg.id && (
                                <div
                                  className={`absolute bottom-full mb-1 ${
                                    isOwn ? 'right-0' : 'left-0'
                                  } z-30 p-1 rounded-lg border shadow-lg flex items-center gap-0.5 ${
                                    isLight
                                      ? 'bg-white border-slate-200'
                                      : 'bg-slate-900 border-slate-700'
                                  }`}
                                >
                                  {QUICK_REACTIONS.map((emoji) => (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={() => {
                                        toggleInternalChatReaction(
                                          msg.id,
                                          emoji,
                                          currentActorKey
                                        );
                                        setOpenReactionForId(null);
                                      }}
                                      className={`w-6 h-6 rounded text-xs flex items-center justify-center cursor-pointer ${
                                        isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                                      }`}
                                    >
                                      {emoji}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Pesan Ringkas */}
              <footer
                className={`px-2.5 py-2 border-t shrink-0 space-y-1.5 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0c111a] border-slate-800'
                }`}
              >
                {isEmojiTrayOpen && (
                  <div
                    className={`p-1.5 rounded-xl border flex flex-wrap items-center gap-0.5 ${
                      isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-700'
                    }`}
                  >
                    {COMPOSER_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleInsertEmoji(emoji)}
                        className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center cursor-pointer ${
                          isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex items-center gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => setIsEmojiTrayOpen((v) => !v)}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      isEmojiTrayOpen
                        ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-500'
                        : isLight
                        ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                    title={isEn ? 'Emoji' : 'Emoticon'}
                    aria-label={isEn ? 'Emoji' : 'Emoticon'}
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  <input
                    ref={inputRef}
                    type="text"
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder={
                      activeTab === 'UMUM'
                        ? isEn
                          ? 'Write a message in General Chat...'
                          : 'Tulis pesan di Chat Umum...'
                        : activeTab === 'PRIBADI' && activeDivisionOption
                        ? isEn
                          ? `Private message to ${activeDivisionOption.shortLabel.en}...`
                          : `Pesan privat ke ${activeDivisionOption.shortLabel.id}...`
                        : isEn
                        ? 'Ask quick help...'
                        : 'Tanya bantuan cepat...'
                    }
                    className={`flex-1 h-8 px-3 rounded-lg border text-xs outline-none transition-colors ${
                      isLight
                        ? 'bg-white border-slate-200 focus:border-emerald-500 text-slate-900 placeholder:text-slate-400'
                        : 'bg-slate-900 border-slate-700 focus:border-emerald-500 text-slate-100 placeholder:text-slate-500'
                    }`}
                  />

                  <button
                    type="submit"
                    disabled={!draftText.trim()}
                    className="h-8 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-xs inline-flex items-center justify-center cursor-pointer shrink-0"
                    title={isEn ? 'Send message' : 'Kirim pesan'}
                    aria-label={isEn ? 'Send message' : 'Kirim pesan'}
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </footer>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default InternalTeamChatModule;
