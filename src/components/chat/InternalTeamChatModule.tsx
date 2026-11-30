import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Boxes,
  Check,
  CornerUpLeft,
  CreditCard,
  Globe,
  Hash,
  Info,
  Lock,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smile,
  ThumbsUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  InternalChatDivisionKey,
  InternalChatMessage,
  InternalChatMode,
  InternalChatReplyRef,
} from '../../types';
import {
  RBAC_ROLE_META,
  RbacRole,
  TEAM_CHAT_ACCESS_DENIED_HEADLINE,
  canAccessInternalTeamChat,
  canAccessPrivateChatDivision,
  getDivisionKeyFromThreadId,
  resolveRbacRole,
} from '../../utils/rbacPermissions';

interface DivisionRoomMeta {
  key: InternalChatDivisionKey;
  threadId: string;
  label: string;
  shortLabel: string;
  description: string;
  privacyScopeLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  activeIconBg: string;
  activeBorderLight: string;
  activeBorderDark: string;
  activeDotColor: string;
}

interface DirectContactMeta {
  id: string;
  threadId: string;
  name: string;
  division: string;
  roleLabel: string;
  initials: string;
  status: 'Online' | 'Siaga';
}

interface QuickInfoChip {
  id: string;
  label: string;
  query: string;
}

const PUBLIC_GENERAL_CHANNEL = {
  id: '#umum-operasional',
  label: '#umum-operasional',
  shortLabel: 'Chat Umum',
  description:
    'Ruang koordinasi bersama seluruh divisi pengguna PC/Laptop (Owner, Supervisor, Gudang, Purchasing, Finance & Back-Office).',
};

const PRIVATE_DIVISION_ROOMS: DivisionRoomMeta[] = [
  {
    key: 'WAREHOUSE',
    threadId: 'div:warehouse',
    label: 'Divisi Gudang & Logistik',
    shortLabel: 'Gudang',
    description: 'Penerimaan barang, cek ED, opname stok, mutasi antar-gudang & label rak.',
    privacyScopeLabel: 'Khusus Divisi Gudang + Owner / Supervisor',
    icon: Boxes,
    activeIconBg: 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/35 ring-2 ring-emerald-400/50',
    activeBorderLight: 'bg-emerald-50/90 border-emerald-300 text-slate-900',
    activeBorderDark: 'bg-emerald-500/15 border-emerald-500/50 text-white',
    activeDotColor: 'bg-emerald-400',
  },
  {
    key: 'PURCHASING',
    threadId: 'div:purchasing',
    label: 'Divisi Pembelian / PO',
    shortLabel: 'Pembelian / PO',
    description: 'Perencanaan PO supplier, negosiasi harga beli, jadwal kirim & retur pembelian.',
    privacyScopeLabel: 'Khusus Divisi Pembelian + Owner / Supervisor',
    icon: ShoppingBag,
    activeIconBg: 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/35 ring-2 ring-sky-400/50',
    activeBorderLight: 'bg-sky-50/90 border-sky-300 text-slate-900',
    activeBorderDark: 'bg-sky-500/15 border-sky-500/50 text-white',
    activeDotColor: 'bg-sky-400',
  },
  {
    key: 'FINANCE',
    threadId: 'div:finance',
    label: 'Divisi Keuangan & Akuntansi',
    shortLabel: 'Keuangan',
    description: 'Rekonsiliasi kas, Z-Report, jurnal akuntansi, faktur jatuh tempo & audit.',
    privacyScopeLabel: 'Khusus Divisi Keuangan + Owner / Supervisor',
    icon: CreditCard,
    activeIconBg: 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/35 ring-2 ring-amber-400/50',
    activeBorderLight: 'bg-amber-50/90 border-amber-300 text-slate-900',
    activeBorderDark: 'bg-amber-500/15 border-amber-500/50 text-white',
    activeDotColor: 'bg-amber-400',
  },
  {
    key: 'MANAGEMENT',
    threadId: 'div:management',
    label: 'Divisi Supervisor & Manajemen',
    shortLabel: 'Manajemen',
    description: 'Evaluasi omzet, audit void/diskon, margin laba & kebijakan PIN Otorisasi.',
    privacyScopeLabel: 'Khusus Owner & Supervisor / Manajer',
    icon: ShieldCheck,
    activeIconBg: 'bg-indigo-500 text-white shadow-md shadow-indigo-500/35 ring-2 ring-indigo-400/50',
    activeBorderLight: 'bg-indigo-50/90 border-indigo-300 text-slate-900',
    activeBorderDark: 'bg-indigo-500/15 border-indigo-500/50 text-white',
    activeDotColor: 'bg-indigo-400',
  },
];

const DIRECT_CONTACTS: DirectContactMeta[] = [
  {
    id: 'owner-01',
    threadId: 'dm:owner-01',
    name: 'Owner / SuperAdmin',
    division: 'Manajemen Pusat',
    roleLabel: 'OWNER',
    initials: 'OW',
    status: 'Online',
  },
  {
    id: 'manager-01',
    threadId: 'dm:manager-01',
    name: 'Supervisor / Manajer Toko',
    division: 'Operasional Toko',
    roleLabel: 'MANAGER',
    initials: 'SP',
    status: 'Online',
  },
  {
    id: 'warehouse-01',
    threadId: 'dm:warehouse-01',
    name: 'Admin Gudang & Logistik',
    division: 'Divisi Gudang & Logistik',
    roleLabel: 'WAREHOUSE',
    initials: 'GD',
    status: 'Online',
  },
  {
    id: 'purchasing-01',
    threadId: 'dm:purchasing-01',
    name: 'Staf Purchasing & PO',
    division: 'Divisi Pembelian / PO',
    roleLabel: 'PURCHASING',
    initials: 'PO',
    status: 'Siaga',
  },
  {
    id: 'finance-01',
    threadId: 'dm:finance-01',
    name: 'Staf Finance & Akuntansi',
    division: 'Divisi Keuangan & Akuntansi',
    roleLabel: 'FINANCE',
    initials: 'FN',
    status: 'Online',
  },
  {
    id: 'backoffice-01',
    threadId: 'dm:backoffice-01',
    name: 'Admin Back-Office & Master',
    division: 'Administrasi Data',
    roleLabel: 'BACK-OFFICE',
    initials: 'BO',
    status: 'Siaga',
  },
];

const REACTION_EMOJIS = ['👍', '❤️', '✅', '🔥', '🙏', '😂', '⚠️'];
const COMPOSER_EMOJIS = ['👍', '❤️', '✅', '🔥', '🙏', '😂', '⚠️', '📦', '🧾', '💼', '📊', '🔒', '🚀', '👏'];

const QUICK_INFO_CHIPS: QuickInfoChip[] = [
  {
    id: 'master-columns',
    label: 'Kolom Master Data',
    query: 'Apa struktur kolom standar Master Data produk JacS?',
  },
  {
    id: 'cloud-sheets',
    label: '5 Tab Sheets & Supabase',
    query: 'Jelaskan 5 tab Google Sheets dan tabel Supabase Cloud Sync.',
  },
  {
    id: 'rbac-pin',
    label: 'PIN Supervisor & Privasi',
    query: 'Bagaimana aturan PIN Supervisor, Privasi Divisi, dan hak akses RBAC?',
  },
  {
    id: 'sop-divisi',
    label: 'SOP per Divisi',
    query: 'Ringkas SOP cara kerja per divisi operasional toko.',
  },
  {
    id: 'autoconnect-publish',
    label: 'Magic Link & Publish',
    query: 'Cara pakai Magic Link Auto-Connect dan Publish ke GitHub/Vercel?',
  },
  {
    id: 'thermal-wa',
    label: 'Thermal 58/80mm & WA',
    query: 'Panduan cetak struk thermal, label rak, dan struk WhatsApp + Z-Report.',
  },
];

function buildInfoAssistantAnswer(rawQuery: string, storeName: string): string {
  const q = rawQuery.toLowerCase();

  if (
    q.includes('kolom') ||
    q.includes('master') ||
    q.includes('barcode') ||
    q.includes('nocat') ||
    q.includes('import') ||
    q.includes('excel') ||
    q.includes('csv')
  ) {
    return [
      'Struktur Kolom Standar Master Data (Impor CSV/Excel):',
      'No urut / barcode / ID / CAT / NOCAT / nama Product / VARIANT / SATUAN / UNIT-JUMLAH / HARGA / BRAND / MANUFACTURE / SUPLIER',
      '',
      'Catatan Operasional:',
      '• Gunakan tombol Unduh Template atau AI Smart Mapper di modul Master Data untuk memetakan kolom otomatis.',
      '• Satuan mendukung PCS, DOZ, RENCENG, PACK, hingga KARTON beserta konversi stok.',
      '• Kolom HPP & Margin dilindungi RBAC (tersembunyi untuk Kasir dan dapat dibatasi di Gudang).',
    ].join('\n');
  }

  if (
    q.includes('sheet') ||
    q.includes('supabase') ||
    q.includes('gas') ||
    q.includes('5 tab') ||
    q.includes('snapshot') ||
    q.includes('spreadsheet')
  ) {
    return [
      'Integrasi Cloud Dual-Backend (Supabase + Google Apps Script):',
      '• Tabel Supabase: jacs_erp_snapshots (menyimpan snapshot lengkap termasuk produk, transaksi, keuangan, jurnal, profil usaha, & chat internal tim).',
      '• 5 Tab Otomatis Google Sheets (Code.gs siap tempel di SuperAdmin):',
      '  1) SNAPSHOT_SYSTEM — metadata sinkronisasi & payload pemulihan',
      '  2) MASTER_PRODUK — katalog produk, barcode, stok, & harga',
      '  3) TRANSAKSI_POS — riwayat nota penjualan & metode bayar',
      '  4) ARUS_KEUANGAN — pemasukan, pengeluaran, & kas',
      '  5) JURNAL_AKUNTANSI — pencatatan debit/kredit otomatis',
      '• Gunakan tombol "Uji Koneksi & Sync Sekarang" untuk Push Sync, atau "Tarik Data dari Cloud (Pull Sync)" di perangkat baru.',
    ].join('\n');
  }

  if (
    q.includes('pin') ||
    q.includes('rbac') ||
    q.includes('privasi') ||
    q.includes('akses') ||
    q.includes('otorisasi') ||
    q.includes('void') ||
    q.includes('kasir')
  ) {
    return [
      'Aturan RBAC 4 Tingkat, Privasi Chat Divisi & PIN Supervisor:',
      '• OWNER (SuperAdmin): Akses penuh seluruh modul, semua ruang Privasi Divisi, HPP/margin, konfigurasi Cloud, & PIN.',
      '• MANAGER (Supervisor): Operasional toko, laporan omzet, approval retur/void, serta akses pengawasan ruang Privasi Divisi.',
      '• WAREHOUSE (Gudang/Purchasing): Akses ruang Chat Umum + ruang Privat Divisi Gudang & Pembelian (terkunci dari ruang Privat Keuangan & Manajemen).',
      '• CASHIER (Kasir POS): Fokus penuh pada layar POS; Chat Internal PC/Laptop disembunyikan & diblokir penuh.',
      '',
      'Aksi Kasir Wajib PIN Supervisor (default 123456 — dapat diubah Owner di SuperAdmin):',
      '• Void / Batalkan transaksi, Hapus item dari keranjang, Diskon manual, & Buka laci kas (Open Drawer).',
    ].join('\n');
  }

  if (
    q.includes('magic') ||
    q.includes('autoconnect') ||
    q.includes('publish') ||
    q.includes('github') ||
    q.includes('vercel') ||
    q.includes('deploy')
  ) {
    return [
      'Alur Auto-Connect Magic Link & Publish Produksi:',
      '• Magic Link Toko: Buka SuperAdmin -> Integrasi Cloud -> klik "Salin Magic Link Auto-Connect Toko" (?jacs_autoconnect=...).',
      '• Saat tautan dibuka di PC/Laptop baru, sistem otomatis mendekode kredensial Supabase/GAS & menarik data toko tanpa input manual.',
      '• Env Deployment: Mendukung VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, dan VITE_GAS_WEBHOOK_URL.',
      '• Publish Produksi: Sinkronkan pembaruan ke GitHub (jacksmile1288-cmd/jacs-retailos-erp-v02) lalu deploy otomatis di Vercel dengan pengembang tunggal Jacs Enterprise.',
    ].join('\n');
  }

  if (
    q.includes('thermal') ||
    q.includes('struk') ||
    q.includes('58') ||
    q.includes('80') ||
    q.includes('label') ||
    q.includes('whatsapp') ||
    q.includes('wa') ||
    q.includes('z-report')
  ) {
    return [
      `Panduan Cetak Thermal, Label Rak & WhatsApp (${storeName}):`,
      '• Struk Thermal Presisi: Pilih ukuran kertas 58mm (32 karakter/baris) atau 80mm (48 karakter/baris) serta toggle Auto-Print di POS atau SuperAdmin.',
      '• Cetak Label Rak & Barcode: Tersedia 3 ukuran presisi (60x35mm, 70x40mm, 40x25mm) di modul Master Data / Inventory.',
      '• Struk Digital WhatsApp: Nomor 08xx otomatis dinormalisasi ke 628xx dan membuka format nota rapi siap kirim ke pelanggan.',
      '• Rekap Tutup Shift (Z-Report): Kirim laporan omzet, tunai fisik, selisih kas, & ringkasan metode bayar langsung ke nomor WhatsApp Owner.',
    ].join('\n');
  }

  if (q.includes('sop') || q.includes('divisi') || q.includes('alur') || q.includes('kerja')) {
    return [
      'Ringkasan SOP Standar per Divisi (Akses lengkap di tombol SOP atas / Exc Manager -> SOP Divisi):',
      '• Kasir POS: Buka shift -> scan barcode -> terima bayar -> eskalasi PIN untuk void/diskon -> struk thermal/WA -> tutup shift Z-Report.',
      '• Gudang & Logistik: Cek surat jalan & ED -> input penerimaan PO -> cetak label rak -> opname stok rutin.',
      '• Purchasing: Monitor stok minimum -> terbitkan PO -> cocokkan faktur & jatuh tempo.',
      '• Finance & Akuntansi: Rekonsiliasi Z-Report -> cek arus kas & jurnal -> pantau utang/piutang.',
      '• Supervisor & Owner: Audit void/diskon -> review performa di Executive -> pastikan Cloud Sync hijau.',
    ].join('\n');
  }

  return [
    `Asisten Info Internal JacS (${storeName} · Jacs Enterprise):`,
    'Saya siap membantu referensi cepat operasional back-office. Coba tanyakan atau klik chip cepat di atas mengenai:',
    '• "Kolom Master Data" — format standar impor produk & barcode',
    '• "5 Tab Sheets & Supabase" — sinkronisasi dual-backend',
    '• "PIN Supervisor & Privasi" — hak akses 4 tingkat & ruang privat divisi',
    '• "SOP per Divisi" — panduan kerja Kasir, Gudang, Purchasing, Finance, Manajemen',
    '• "Magic Link & Publish" — onboarding perangkat baru & GitHub/Vercel',
    '• "Thermal 58/80mm & WA" — cetak struk, label rak, & Z-Report WhatsApp',
  ].join('\n');
}

function formatMessageTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const InternalTeamChatModule: React.FC = () => {
  const {
    theme,
    currentUser,
    isSuperAdminAuthenticated,
    setActiveNav,
    businessProfile,
    internalChatMessages,
    setActiveInternalChatRoom,
    sendInternalChatMessage,
    toggleInternalChatReaction,
    markInternalChatThreadRead,
  } = useApp();

  const isLight = theme === 'light';
  const activeRbacRole: RbacRole = resolveRbacRole(currentUser, isSuperAdminAuthenticated);
  const canUseChat = canAccessInternalTeamChat(activeRbacRole);

  const [activeMode, setActiveMode] = useState<InternalChatMode>('DIVISION');
  const [selectedDivisionKey, setSelectedDivisionKey] = useState<InternalChatDivisionKey>(() => {
    if (activeRbacRole === 'OWNER' || activeRbacRole === 'MANAGER') return 'MANAGEMENT';
    return 'WAREHOUSE';
  });
  const [selectedContactId, setSelectedContactId] = useState<string>('warehouse-01');
  const [draftText, setDraftText] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [replyingTo, setReplyingTo] = useState<InternalChatReplyRef | null>(null);
  const [openReactionPickerForId, setOpenReactionPickerForId] = useState<string | null>(null);
  const [isComposerEmojiOpen, setIsComposerEmojiOpen] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);

  const storeName =
    businessProfile?.companyName || businessProfile?.name || 'INDONESIA MIDI';

  const currentActorKey = useMemo(() => {
    if (currentUser?.id) return `user:${currentUser.id}`;
    return `role:${activeRbacRole}`;
  }, [currentUser?.id, activeRbacRole]);

  const currentActorName = currentUser?.name || RBAC_ROLE_META[activeRbacRole].label;
  const currentActorDivision = useMemo(() => {
    if (activeRbacRole === 'OWNER') return 'Owner / Manajemen Pusat';
    if (activeRbacRole === 'MANAGER') return 'Supervisor / Manajer Toko';
    if (activeRbacRole === 'WAREHOUSE') return 'Divisi Gudang & Purchasing';
    return 'Back-Office';
  }, [activeRbacRole]);

  const activeDivisionMeta = useMemo(
    () =>
      PRIVATE_DIVISION_ROOMS.find((d) => d.key === selectedDivisionKey) ||
      PRIVATE_DIVISION_ROOMS[0],
    [selectedDivisionKey]
  );

  const activeContactMeta = useMemo(
    () => DIRECT_CONTACTS.find((c) => c.id === selectedContactId) || DIRECT_CONTACTS[0],
    [selectedContactId]
  );

  const isSelectedDivisionAuthorized = useMemo(() => {
    if (activeMode !== 'DIVISION') return true;
    return canAccessPrivateChatDivision(activeDivisionMeta.key, activeRbacRole, currentUser);
  }, [activeMode, activeDivisionMeta.key, activeRbacRole, currentUser]);

  const activeThreadId = useMemo(() => {
    if (activeMode === 'PUBLIC') return PUBLIC_GENERAL_CHANNEL.id;
    if (activeMode === 'DIVISION') return activeDivisionMeta.threadId;
    if (activeMode === 'DIRECT') return `dm:${selectedContactId}`;
    return 'info-assistant';
  }, [activeMode, activeDivisionMeta.threadId, selectedContactId]);

  const authorizedMessages = useMemo(() => {
    return internalChatMessages.filter((msg) => {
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
    if (!isSelectedDivisionAuthorized) return [];
    return authorizedMessages
      .filter((m) => m.threadId === activeThreadId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [authorizedMessages, activeThreadId, isSelectedDivisionAuthorized]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threadMessages;
    return threadMessages.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q) ||
        m.senderDivision.toLowerCase().includes(q)
    );
  }, [threadMessages, searchQuery]);

  const unreadByThread = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const msg of authorizedMessages) {
      if (msg.senderId === currentActorKey) continue;
      const readBy = Array.isArray(msg.readBy) ? msg.readBy : [];
      if (!readBy.includes(currentActorKey)) {
        counts[msg.threadId] = (counts[msg.threadId] || 0) + 1;
      }
    }
    return counts;
  }, [authorizedMessages, currentActorKey]);

  const unreadByMode = useMemo(() => {
    const totals: Record<InternalChatMode, number> = {
      PUBLIC: 0,
      DIVISION: 0,
      DIRECT: 0,
      INFO: 0,
    };
    for (const msg of authorizedMessages) {
      if (msg.senderId === currentActorKey) continue;
      const readBy = Array.isArray(msg.readBy) ? msg.readBy : [];
      if (!readBy.includes(currentActorKey)) {
        totals[msg.mode] = (totals[msg.mode] || 0) + 1;
      }
    }
    return totals;
  }, [authorizedMessages, currentActorKey]);

  // Sinkronkan status ruang / divisi yang sedang terbuka ke AppContext untuk FAB pojok kanan bawah
  useEffect(() => {
    if (!canUseChat) {
      setActiveInternalChatRoom(null);
      return;
    }

    if (activeMode === 'PUBLIC') {
      setActiveInternalChatRoom({
        mode: 'PUBLIC',
        threadId: PUBLIC_GENERAL_CHANNEL.id,
        label: PUBLIC_GENERAL_CHANNEL.label,
        shortLabel: PUBLIC_GENERAL_CHANNEL.shortLabel,
        isPrivateDivision: false,
        openedAt: new Date().toISOString(),
      });
    } else if (activeMode === 'DIVISION') {
      if (!isSelectedDivisionAuthorized) {
        setActiveInternalChatRoom(null);
        return;
      }
      setActiveInternalChatRoom({
        mode: 'DIVISION',
        threadId: activeDivisionMeta.threadId,
        label: activeDivisionMeta.label,
        shortLabel: activeDivisionMeta.shortLabel,
        divisionKey: activeDivisionMeta.key,
        isPrivateDivision: true,
        openedAt: new Date().toISOString(),
      });
    } else if (activeMode === 'DIRECT') {
      setActiveInternalChatRoom({
        mode: 'DIRECT',
        threadId: activeContactMeta.threadId,
        label: activeContactMeta.name,
        shortLabel: activeContactMeta.name.split('/')[0].trim(),
        isPrivateDivision: false,
        openedAt: new Date().toISOString(),
      });
    } else {
      setActiveInternalChatRoom({
        mode: 'INFO',
        threadId: 'info-assistant',
        label: 'Info & Panduan JacS',
        shortLabel: 'Info Cepat',
        isPrivateDivision: false,
        openedAt: new Date().toISOString(),
      });
    }
  }, [
    canUseChat,
    activeMode,
    activeDivisionMeta,
    activeContactMeta,
    isSelectedDivisionAuthorized,
    setActiveInternalChatRoom,
  ]);

  useEffect(() => {
    if (!canUseChat || !isSelectedDivisionAuthorized) return;
    markInternalChatThreadRead(activeThreadId, currentActorKey);
  }, [
    activeThreadId,
    currentActorKey,
    canUseChat,
    isSelectedDivisionAuthorized,
    markInternalChatThreadRead,
    threadMessages.length,
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThreadId, filteredMessages.length]);

  if (!canUseChat) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div
          className={`max-w-lg w-full p-7 rounded-2xl border text-center space-y-4 ${
            isLight
              ? 'bg-white border-rose-300 text-slate-900'
              : 'bg-slate-900 border-rose-500/40 text-slate-100'
          }`}
        >
          <div className="w-12 h-12 mx-auto rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-500 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-rose-500">
              RBAC · PERAN AKTIF: {activeRbacRole}
            </p>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-rose-500">
              {TEAM_CHAT_ACCESS_DENIED_HEADLINE}
            </h2>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Terminal Kasir POS dikecualikan dari Chat Internal agar proses scan barcode dan pembayaran pelanggan tetap cepat serta bebas distraksi.
            </p>
          </div>
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => setActiveNav('pos')}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Layar Kasir POS</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const ActiveDivisionIcon = activeDivisionMeta.icon;

  const activeHeaderTitle =
    activeMode === 'PUBLIC'
      ? PUBLIC_GENERAL_CHANNEL.label
      : activeMode === 'DIVISION'
      ? activeDivisionMeta.label
      : activeMode === 'DIRECT'
      ? activeContactMeta.name
      : 'Chat Membantu Informasi (Panduan Cepat)';

  const activeHeaderSubtitle =
    activeMode === 'PUBLIC'
      ? PUBLIC_GENERAL_CHANNEL.description
      : activeMode === 'DIVISION'
      ? activeDivisionMeta.privacyScopeLabel
      : activeMode === 'DIRECT'
      ? `${activeContactMeta.division} · ${activeContactMeta.roleLabel} · ${activeContactMeta.status}`
      : `Referensi SOP, Master Data, Cloud Sync & RBAC · ${storeName}`;

  const handleSendMessage = (overrideText?: string) => {
    if (!isSelectedDivisionAuthorized) return;
    const text = (overrideText ?? draftText).trim();
    if (!text) return;

    const sentMsg = sendInternalChatMessage({
      mode: activeMode,
      threadId: activeThreadId,
      divisionKey: activeMode === 'DIVISION' ? activeDivisionMeta.key : undefined,
      isPrivateDivision: activeMode === 'DIVISION',
      senderId: currentActorKey,
      senderName: currentActorName,
      senderRole: activeRbacRole,
      senderDivision: currentActorDivision,
      content: text,
      replyTo: replyingTo || undefined,
      readBy: [currentActorKey],
    });

    setDraftText('');
    setReplyingTo(null);
    setIsComposerEmojiOpen(false);
    setOpenReactionPickerForId(null);

    if (activeMode === 'INFO') {
      const answer = buildInfoAssistantAnswer(text, storeName);
      sendInternalChatMessage({
        mode: 'INFO',
        threadId: 'info-assistant',
        senderId: 'jacs-info-bot',
        senderName: 'Asisten Info Internal JacS',
        senderRole: 'SYSTEM',
        senderDivision: 'Pusat Bantuan Jacs Enterprise',
        isInfoBot: true,
        content: answer,
        replyTo: {
          messageId: sentMsg.id,
          senderName: sentMsg.senderName,
          senderDivision: sentMsg.senderDivision,
          snippet: text.slice(0, 90),
        },
        readBy: [currentActorKey],
      });
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleStartReply = (msg: InternalChatMessage) => {
    if (!isSelectedDivisionAuthorized) return;
    setReplyingTo({
      messageId: msg.id,
      senderName: msg.senderName,
      senderDivision: msg.senderDivision,
      snippet: msg.content.replace(/\s+/g, ' ').slice(0, 100),
    });
    setOpenReactionPickerForId(null);
    composerInputRef.current?.focus();
  };

  const handleInsertComposerEmoji = (emoji: string) => {
    setDraftText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${emoji} `);
    composerInputRef.current?.focus();
  };

  const surfaceShell = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#11161f] border-slate-800 text-slate-100';

  const sidebarSurface = isLight
    ? 'bg-slate-50/80 border-slate-200'
    : 'bg-[#0c1118] border-slate-800';

  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  return (
    <div className="max-w-[1520px] mx-auto">
      <div
        className={`rounded-2xl border overflow-hidden flex flex-col lg:flex-row h-[calc(100vh-7.5rem)] min-h-[560px] ${surfaceShell}`}
      >
        {/* PANEL KIRI: 4 Mode (Chat Umum · Pilihan Divisi Privat · Chat Pribadi · Info Cepat) */}
        <aside
          className={`w-full lg:w-80 xl:w-[356px] border-b lg:border-b-0 lg:border-r flex flex-col shrink-0 ${sidebarSurface}`}
        >
          <div className={`px-4 py-3.5 border-b ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 rounded-xl bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950"
                    title="Chat Internal Aktif"
                  />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm font-bold tracking-tight truncate">Chat Internal Tim</h1>
                  <p className={`text-[11px] truncate ${mutedText}`}>
                    PC/Laptop · Non-Kasir · Jacs Enterprise
                  </p>
                </div>
              </div>
              <span
                className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border shrink-0 ${
                  isLight
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300'
                }`}
              >
                {activeRbacRole}
              </span>
            </div>

            {/* 4 Tab Mode Komunikasi & Privasi */}
            <div
              className={`mt-3 grid grid-cols-2 gap-1 p-1 rounded-xl border ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/90 border-slate-800'
              }`}
            >
              {(
                [
                  { id: 'PUBLIC', label: 'Chat Umum', icon: Globe, unread: unreadByMode.PUBLIC },
                  { id: 'DIVISION', label: 'Pilihan Divisi', icon: Lock, unread: unreadByMode.DIVISION },
                  { id: 'DIRECT', label: 'Chat Pribadi', icon: UserCheck, unread: unreadByMode.DIRECT },
                  { id: 'INFO', label: 'Bantu Info', icon: BookOpen, unread: unreadByMode.INFO },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveMode(tab.id);
                      setSearchQuery('');
                      setReplyingTo(null);
                      setOpenReactionPickerForId(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold flex items-center justify-between gap-1 transition-colors cursor-pointer ${
                      isActive
                        ? isLight
                          ? 'bg-white text-slate-900 border border-cyan-300 shadow-xs'
                          : 'bg-cyan-500 text-slate-950 shadow-sm shadow-cyan-500/25'
                        : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </span>
                    {tab.unread > 0 ? (
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 rounded-full leading-4 shrink-0 ${
                          isActive && !isLight
                            ? 'bg-slate-950 text-cyan-300'
                            : 'bg-cyan-500 text-slate-950'
                        }`}
                      >
                        {tab.unread}
                      </span>
                    ) : isActive ? (
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isLight ? 'bg-emerald-500' : 'bg-slate-950'
                        }`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daftar Ruang per Mode */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {/* MODE 1: CHAT UMUM */}
            {activeMode === 'PUBLIC' && (
              <>
                <p className={`px-2 pt-1 text-[10px] font-mono uppercase tracking-wider ${mutedText}`}>
                  Ruang Bersama Seluruh Divisi PC/Laptop
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setReplyingTo(null);
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-cyan-50/90 border-cyan-300 text-slate-900'
                      : 'bg-cyan-500/15 border-cyan-500/50 text-white'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="relative w-9 h-9 rounded-xl bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/35 ring-2 ring-cyan-400/50 flex items-center justify-center shrink-0">
                      <Hash className="w-4 h-4" />
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold truncate">
                          {PUBLIC_GENERAL_CHANNEL.label}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-500 text-[9.5px] font-mono font-bold shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          AKTIF
                        </span>
                      </div>
                      <p className={`mt-1 text-[11px] leading-snug ${mutedText}`}>
                        {PUBLIC_GENERAL_CHANNEL.description}
                      </p>
                    </div>
                  </div>
                </button>

                <div
                  className={`mt-2 p-3 rounded-xl border text-[11px] space-y-1.5 ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-600'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="font-semibold text-xs flex items-center gap-1.5 text-cyan-500">
                    <Users className="w-3.5 h-3.5" />
                    <span>Butuh ruang khusus divisi privat?</span>
                  </div>
                  <p className="leading-relaxed">
                    Pindah ke tab <strong>Pilihan Divisi</strong> untuk membuka ruang terisolasi Gudang, Pembelian/PO, Keuangan, atau Manajemen.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveMode('DIVISION')}
                    className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-500 font-semibold text-[11px] cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Buka Pilihan Divisi Privat</span>
                  </button>
                </div>
              </>
            )}

            {/* MODE 2: CHAT PILIHAN DIVISI (PRIVAT & TERISOLASI) */}
            {activeMode === 'DIVISION' && (
              <>
                <div className="px-2 pt-1 flex items-center justify-between gap-2">
                  <p className={`text-[10px] font-mono uppercase tracking-wider ${mutedText}`}>
                    Ruang Pilihan Divisi (Privasi)
                  </p>
                  <span className="text-[10px] font-mono text-amber-500 inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" />
                    Terisolasi
                  </span>
                </div>

                {PRIVATE_DIVISION_ROOMS.map((div) => {
                  const Icon = div.icon;
                  const isSelected = selectedDivisionKey === div.key;
                  const isAllowed = canAccessPrivateChatDivision(
                    div.key,
                    activeRbacRole,
                    currentUser
                  );
                  const unread = isAllowed ? unreadByThread[div.threadId] || 0 : 0;

                  return (
                    <button
                      key={div.key}
                      type="button"
                      onClick={() => {
                        setSelectedDivisionKey(div.key);
                        setSearchQuery('');
                        setReplyingTo(null);
                      }}
                      className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? isLight
                            ? div.activeBorderLight
                            : div.activeBorderDark
                          : isLight
                          ? 'bg-white/70 border-slate-200/80 hover:bg-slate-100 text-slate-700'
                          : 'bg-slate-900/40 border-slate-800/80 hover:bg-slate-800/70 text-slate-300'
                      } ${!isAllowed ? 'opacity-75' : ''}`}
                    >
                      <div className="flex items-start gap-2.5">
                        {/* Ikon Aktif Menyala saat Divisi Terbuka */}
                        <div
                          className={`relative w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                            isSelected && isAllowed
                              ? div.activeIconBg
                              : isSelected && !isAllowed
                              ? 'bg-rose-500/20 border border-rose-500/50 text-rose-400'
                              : isLight
                              ? 'bg-slate-100 border border-slate-200 text-slate-600'
                              : 'bg-slate-800 border border-slate-700 text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          {isSelected && isAllowed && (
                            <span
                              className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ${div.activeDotColor} ring-2 ${
                                isLight ? 'ring-white' : 'ring-slate-950'
                              }`}
                              title="Divisi sedang terbuka & aktif"
                            />
                          )}
                          {!isAllowed && (
                            <span
                              className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center ring-2 ring-slate-950"
                              title="Privasi Divisi Terkunci"
                            >
                              <Lock className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-bold truncate">{div.label}</span>
                            {isSelected && isAllowed ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/45 text-emerald-500 text-[9.5px] font-mono font-bold shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                TERBUKA
                              </span>
                            ) : unread > 0 ? (
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-cyan-500 text-slate-950 shrink-0">
                                {unread}
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            {isAllowed ? (
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-semibold border ${
                                  isLight
                                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                                    : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                }`}
                              >
                                <Lock className="w-2.5 h-2.5" />
                                Privat Divisi
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-rose-500/15 border border-rose-500/35 text-rose-400">
                                <Lock className="w-2.5 h-2.5" />
                                Terkunci · Privat
                              </span>
                            )}
                          </div>

                          <p className={`mt-1 text-[11px] leading-snug line-clamp-2 ${mutedText}`}>
                            {div.description}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </>
            )}

            {/* MODE 3: CHAT PRIBADI (1-ON-1) */}
            {activeMode === 'DIRECT' && (
              <>
                <p className={`px-2 pt-1 text-[10px] font-mono uppercase tracking-wider ${mutedText}`}>
                  Kontak Staf PC/Laptop (Non-Kasir)
                </p>
                {DIRECT_CONTACTS.map((contact) => {
                  const isSelected = selectedContactId === contact.id;
                  const unread = unreadByThread[contact.threadId] || 0;
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => {
                        setSelectedContactId(contact.id);
                        setSearchQuery('');
                        setReplyingTo(null);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer flex items-center gap-2.5 ${
                        isSelected
                          ? isLight
                            ? 'bg-cyan-50/90 border-cyan-300 text-slate-900'
                            : 'bg-cyan-500/15 border-cyan-500/50 text-white'
                          : isLight
                          ? 'bg-transparent border-transparent hover:bg-slate-100 text-slate-700'
                          : 'bg-transparent border-transparent hover:bg-slate-800/70 text-slate-300'
                      }`}
                    >
                      <div
                        className={`relative w-9 h-9 rounded-xl border font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-md shadow-cyan-500/30 ring-2 ring-cyan-400/40'
                            : isLight
                            ? 'bg-white border-slate-200 text-slate-700'
                            : 'bg-slate-800 border-slate-700 text-slate-200'
                        }`}
                      >
                        {contact.initials}
                        {isSelected && (
                          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">{contact.name}</span>
                          {isSelected ? (
                            <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-500 shrink-0">
                              AKTIF
                            </span>
                          ) : unread > 0 ? (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-cyan-500 text-slate-950 shrink-0">
                              {unread}
                            </span>
                          ) : null}
                        </div>
                        <p className={`text-[11px] truncate ${mutedText}`}>
                          {contact.division} ·{' '}
                          <span
                            className={
                              contact.status === 'Online'
                                ? 'text-emerald-500 font-medium'
                                : 'text-amber-500 font-medium'
                            }
                          >
                            {contact.status}
                          </span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </>
            )}

            {/* MODE 4: CHAT MEMBANTU INFORMASI */}
            {activeMode === 'INFO' && (
              <div className="space-y-2.5 px-1">
                <p className={`px-1 pt-1 text-[10px] font-mono uppercase tracking-wider ${mutedText}`}>
                  Pusat Info & Panduan Cepat
                </p>
                <div
                  className={`p-3 rounded-xl border space-y-2 ${
                    isLight
                      ? 'bg-white border-cyan-200 text-slate-700'
                      : 'bg-slate-900/80 border-cyan-800/50 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-cyan-500 text-slate-950 flex items-center justify-center shrink-0">
                        <Info className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-bold">Asisten Info Internal JacS</span>
                    </div>
                    <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-500">
                      AKTIF
                    </span>
                  </div>
                  <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                    Klik topik cepat di bawah atau ketik pertanyaan untuk mendapatkan referensi operasional back-office secara instan.
                  </p>
                </div>

                <div className="space-y-1.5">
                  {QUICK_INFO_CHIPS.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => handleSendMessage(chip.query)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-white hover:bg-cyan-50 border-slate-200 hover:border-cyan-300 text-slate-800'
                          : 'bg-slate-900/60 hover:bg-cyan-950/50 border-slate-800 hover:border-cyan-700/60 text-slate-200'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer Pembatasan Akses */}
          <div
            className={`px-3.5 py-2.5 border-t text-[11px] flex items-center gap-2 ${
              isLight
                ? 'border-slate-200 bg-slate-100/70 text-slate-600'
                : 'border-slate-800 bg-slate-950/60 text-slate-400'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
            <span className="truncate">
              Privasi Divisi Terisolasi · Kasir POS dikecualikan
            </span>
          </div>
        </aside>

        {/* PANEL KANAN: Ruang Percakapan Aktif */}
        <section className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Header Thread dengan Ikon Aktif Menyala & Badge Privasi Divisi */}
          <header
            className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${
              isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-[#11161f]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {/* Ikon Aktif Ruang yang Sedang Terbuka */}
              <div
                className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  activeMode === 'DIVISION'
                    ? isSelectedDivisionAuthorized
                      ? activeDivisionMeta.activeIconBg
                      : 'bg-rose-500/20 border border-rose-500/50 text-rose-400'
                    : 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/35 ring-2 ring-cyan-400/50'
                }`}
              >
                {activeMode === 'DIVISION' ? (
                  <ActiveDivisionIcon className="w-5 h-5" />
                ) : activeMode === 'PUBLIC' ? (
                  <Hash className="w-5 h-5" />
                ) : activeMode === 'DIRECT' ? (
                  <UserCheck className="w-5 h-5" />
                ) : (
                  <BookOpen className="w-5 h-5" />
                )}
                {isSelectedDivisionAuthorized && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full ${
                      activeMode === 'DIVISION' ? activeDivisionMeta.activeDotColor : 'bg-emerald-400'
                    } ring-2 ${isLight ? 'ring-white' : 'ring-[#11161f]'}`}
                  />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-bold tracking-tight truncate">{activeHeaderTitle}</h2>

                  {isSelectedDivisionAuthorized ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-500 text-[10px] font-mono font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      AKTIF / TERBUKA
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/40 text-rose-400 text-[10px] font-mono font-bold">
                      <Lock className="w-2.5 h-2.5" />
                      TERKUNCI
                    </span>
                  )}

                  {activeMode === 'DIVISION' && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                        isLight
                          ? 'bg-amber-50 border-amber-300 text-amber-800'
                          : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      }`}
                    >
                      <Lock className="w-2.5 h-2.5" />
                      Privat Divisi
                    </span>
                  )}

                  {activeMode === 'PUBLIC' && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                        isLight
                          ? 'bg-cyan-50 border-cyan-200 text-cyan-800'
                          : 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300'
                      }`}
                    >
                      <Globe className="w-2.5 h-2.5" />
                      Semua Divisi PC/Laptop
                    </span>
                  )}
                </div>
                <p className={`text-[11.5px] truncate mt-0.5 ${mutedText}`}>
                  {activeHeaderSubtitle} · {filteredMessages.length} pesan
                </p>
              </div>
            </div>

            {isSelectedDivisionAuthorized && (
              <div className="relative w-full sm:w-64">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari pesan di ruang ini..."
                  className={`w-full pl-8 pr-8 py-1.5 rounded-lg border text-xs outline-none transition-colors ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 focus:border-cyan-500 text-slate-900 placeholder:text-slate-400'
                      : 'bg-slate-900 border-slate-700 focus:border-cyan-500 text-slate-100 placeholder:text-slate-500'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    aria-label="Hapus pencarian pesan"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </header>

          {/* Strip Quick Info Chips (khusus Mode INFO) */}
          {activeMode === 'INFO' && (
            <div
              className={`px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto shrink-0 ${
                isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800 bg-slate-950/40'
              }`}
            >
              <span className={`text-[10px] font-mono uppercase shrink-0 mr-1 ${mutedText}`}>
                Info Cepat:
              </span>
              {QUICK_INFO_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleSendMessage(chip.query)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    isLight
                      ? 'bg-white hover:bg-cyan-50 border-slate-200 hover:border-cyan-300 text-slate-700'
                      : 'bg-slate-900 hover:bg-cyan-950/60 border-slate-700 hover:border-cyan-600/60 text-cyan-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {/* Konten Utama: Jika Ruang Divisi Terkunci -> Tampilkan Isolasi Privasi */}
          {!isSelectedDivisionAuthorized ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <div
                className={`max-w-md w-full p-6 rounded-2xl border text-center space-y-4 ${
                  isLight
                    ? 'bg-slate-50 border-rose-200 text-slate-900'
                    : 'bg-slate-900/80 border-rose-500/40 text-slate-100'
                }`}
              >
                <div className="w-12 h-12 mx-auto rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-500 flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-400 text-[10px] font-mono font-bold uppercase">
                    PRIVASI DIVISI TERISOLASI
                  </div>
                  <h3 className="text-base font-bold">
                    Akses Terbatas — {activeDivisionMeta.label}
                  </h3>
                  <p className={`text-xs leading-relaxed ${mutedText}`}>
                    Ruang obrolan ini bersifat privat ({activeDivisionMeta.privacyScopeLabel}). Pesan internal divisi ini disembunyikan dari divisi lain agar komunikasi rahasia tidak tercampur.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveMode('PUBLIC')}
                    className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Buka Chat Umum</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDivisionKey('WAREHOUSE')}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      isLight
                        ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
                    }`}
                  >
                    <Boxes className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Ke Divisi Saya</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Stream Pesan */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                {filteredMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
                    <MessageSquare className={`w-8 h-8 ${mutedText}`} />
                    <p className="text-sm font-semibold">
                      {searchQuery
                        ? 'Tidak ada pesan yang cocok'
                        : 'Belum ada percakapan di ruang ini'}
                    </p>
                    <p className={`text-xs max-w-sm ${mutedText}`}>
                      {searchQuery
                        ? `Kata kunci "${searchQuery}" tidak ditemukan pada riwayat percakapan saat ini.`
                        : 'Mulai koordinasi dengan mengetik pesan di bawah atau pilih emoticon reaksi cepat.'}
                    </p>
                  </div>
                ) : (
                  filteredMessages.map((msg) => {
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
                        {/* Metadata Pengirim Unboxed */}
                        <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px]">
                          <span className="font-semibold">
                            {isOwn ? `${msg.senderName} (Anda)` : msg.senderName}
                          </span>
                          <span className={mutedText}>·</span>
                          <span className={mutedText}>{msg.senderDivision}</span>
                          <span className={mutedText}>·</span>
                          <span className={`font-mono ${mutedText}`}>
                            {formatMessageTime(msg.createdAt)}
                          </span>
                        </div>

                        {/* Gelembung Pesan */}
                        <div className="group max-w-[88%] sm:max-w-[78%] relative">
                          <div
                            className={`px-3.5 py-2.5 rounded-2xl border text-[13px] leading-relaxed ${
                              isOwn
                                ? isLight
                                  ? 'bg-cyan-600 text-white border-cyan-600'
                                  : 'bg-cyan-500/20 text-slate-100 border-cyan-500/40'
                                : msg.isInfoBot
                                ? isLight
                                  ? 'bg-slate-50 text-slate-800 border-cyan-200'
                                  : 'bg-slate-900/95 text-slate-100 border-cyan-800/60'
                                : isLight
                                ? 'bg-slate-50 text-slate-900 border-slate-200'
                                : 'bg-slate-900 text-slate-100 border-slate-800'
                            }`}
                          >
                            {msg.replyTo && (
                              <div
                                className={`mb-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                                  isOwn && isLight
                                    ? 'bg-cyan-700/60 border-cyan-400/40 text-cyan-50'
                                    : isLight
                                    ? 'bg-white border-slate-200 text-slate-600'
                                    : 'bg-slate-950/70 border-slate-700 text-slate-300'
                                }`}
                              >
                                <div className="font-semibold">
                                  Membalas {msg.replyTo.senderName} · {msg.replyTo.senderDivision}
                                </div>
                                <div className="truncate opacity-85">{msg.replyTo.snippet}</div>
                              </div>
                            )}

                            <div className="whitespace-pre-line break-words">{msg.content}</div>
                          </div>

                          {/* Baris Reaksi + Kontrol Cepat (👍 Like · Emoticon Picker · Balas) */}
                          <div
                            className={`mt-1.5 flex flex-wrap items-center gap-1.5 ${
                              isOwn ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {reactionEntries.map(([emoji, usersList]) => {
                              const reactedByMe = usersList.includes(currentActorKey);
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() =>
                                    toggleInternalChatReaction(msg.id, emoji, currentActorKey)
                                  }
                                  className={`px-2 py-0.5 rounded-lg border text-[11px] font-mono inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                    reactedByMe
                                      ? isLight
                                        ? 'bg-cyan-50 border-cyan-400 text-cyan-800 font-bold'
                                        : 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200 font-bold'
                                      : isLight
                                      ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                                  }`}
                                  title={
                                    reactedByMe
                                      ? 'Klik untuk batal reaksi'
                                      : 'Klik untuk beri reaksi'
                                  }
                                >
                                  <span>{emoji}</span>
                                  <span>{usersList.length}</span>
                                </button>
                              );
                            })}

                            {/* Tombol Cepat 👍 Like */}
                            <button
                              type="button"
                              onClick={() =>
                                toggleInternalChatReaction(msg.id, '👍', currentActorKey)
                              }
                              className={`px-2 py-0.5 rounded-lg border text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                hasLiked
                                  ? isLight
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700 font-semibold'
                                    : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-semibold'
                                  : isLight
                                  ? 'bg-transparent hover:bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-800'
                                  : 'bg-transparent hover:bg-slate-800 border-slate-800 text-slate-400 hover:text-slate-100'
                              }`}
                              title="Suka / Tandai Dibaca (👍)"
                            >
                              <ThumbsUp className="w-3 h-3" />
                              <span>{hasLiked ? 'Disukai' : 'Suka'}</span>
                            </button>

                            {/* Picker Emoticon Tambahan */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenReactionPickerForId((prev) =>
                                    prev === msg.id ? null : msg.id
                                  )
                                }
                                className={`px-1.5 py-0.5 rounded-lg border text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                  isLight
                                    ? 'bg-transparent hover:bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-800'
                                    : 'bg-transparent hover:bg-slate-800 border-slate-800 text-slate-400 hover:text-slate-100'
                                }`}
                                title="Pilih reaksi emoticon"
                                aria-label="Pilih reaksi emoticon"
                              >
                                <Smile className="w-3 h-3" />
                              </button>

                              {openReactionPickerForId === msg.id && (
                                <div
                                  className={`absolute bottom-full mb-1.5 ${
                                    isOwn ? 'right-0' : 'left-0'
                                  } z-30 p-1.5 rounded-xl border shadow-lg flex items-center gap-1 ${
                                    isLight
                                      ? 'bg-white border-slate-200'
                                      : 'bg-slate-900 border-slate-700'
                                  }`}
                                >
                                  {REACTION_EMOJIS.map((emoji) => {
                                    const active = Boolean(
                                      msg.reactions?.[emoji]?.includes(currentActorKey)
                                    );
                                    return (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => {
                                          toggleInternalChatReaction(
                                            msg.id,
                                            emoji,
                                            currentActorKey
                                          );
                                          setOpenReactionPickerForId(null);
                                        }}
                                        className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center transition-colors cursor-pointer ${
                                          active
                                            ? 'bg-cyan-500/25 border border-cyan-500/50'
                                            : isLight
                                            ? 'hover:bg-slate-100'
                                            : 'hover:bg-slate-800'
                                        }`}
                                      >
                                        {emoji}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Tombol Balas / Kutip */}
                            <button
                              type="button"
                              onClick={() => handleStartReply(msg)}
                              className={`px-2 py-0.5 rounded-lg border text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                isLight
                                  ? 'bg-transparent hover:bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-800'
                                  : 'bg-transparent hover:bg-slate-800 border-slate-800 text-slate-400 hover:text-slate-100'
                              }`}
                              title="Balas / Kutip pesan ini"
                            >
                              <CornerUpLeft className="w-3 h-3" />
                              <span>Balas</span>
                            </button>

                            {isOwn && (
                              <span
                                className={`inline-flex items-center gap-0.5 text-[10px] ${mutedText}`}
                              >
                                <Check className="w-3 h-3 text-cyan-500" />
                                <span>Tersimpan</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer Pesan */}
              <footer
                className={`px-4 py-3 border-t shrink-0 space-y-2 ${
                  isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800 bg-[#0d121a]'
                }`}
              >
                {replyingTo && (
                  <div
                    className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                      isLight
                        ? 'bg-white border-cyan-300 text-slate-700'
                        : 'bg-slate-900 border-cyan-700/60 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-cyan-500">
                        Membalas {replyingTo.senderName} · {replyingTo.senderDivision}
                      </div>
                      <div className={`text-[11px] truncate ${mutedText}`}>
                        {replyingTo.snippet}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      aria-label="Batalkan balasan"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {isComposerEmojiOpen && (
                  <div
                    className={`p-2 rounded-xl border flex flex-wrap items-center gap-1 ${
                      isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-700'
                    }`}
                  >
                    {COMPOSER_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleInsertComposerEmoji(emoji)}
                        className={`w-8 h-8 rounded-lg text-base flex items-center justify-center transition-colors cursor-pointer ${
                          isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsComposerEmojiOpen((v) => !v)}
                    className={`h-10 w-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      isComposerEmojiOpen
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-500'
                        : isLight
                        ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                    title="Sisipkan emoticon"
                    aria-label="Sisipkan emoticon"
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  <textarea
                    ref={composerInputRef}
                    rows={1}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={
                      activeMode === 'PUBLIC'
                        ? `Kirim pesan ke ${PUBLIC_GENERAL_CHANNEL.label}... (Enter untuk kirim)`
                        : activeMode === 'DIVISION'
                        ? `Kirim pesan privat ke ${activeDivisionMeta.label}...`
                        : activeMode === 'DIRECT'
                        ? `Kirim pesan pribadi ke ${activeContactMeta.name}...`
                        : 'Tanyakan tentang Master Data, 5 Tab Sheets, PIN Supervisor, SOP, atau Publish...'
                    }
                    className={`flex-1 min-h-[40px] max-h-28 px-3.5 py-2.5 rounded-xl border text-xs resize-none outline-none transition-colors ${
                      isLight
                        ? 'bg-white border-slate-200 focus:border-cyan-500 text-slate-900 placeholder:text-slate-400'
                        : 'bg-slate-900 border-slate-700 focus:border-cyan-500 text-slate-100 placeholder:text-slate-500'
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={!draftText.trim()}
                    className="h-10 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Kirim</span>
                  </button>
                </div>
              </footer>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default InternalTeamChatModule;
