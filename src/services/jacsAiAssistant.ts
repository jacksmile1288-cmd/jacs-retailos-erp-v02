import { callRouterAI } from './aiService';
import {
  callAiDirect,
  getAiProviderDisplayName,
  resolveEffectiveAiConfig,
  SERVER_GEMINI_STATUS_ENDPOINT,
} from './geminiByokService';

export interface QuickQaItem {
  id: string;
  category: string;
  question: string;
  shortAnswer: string;
  detailedAnswer: string;
  tags: string[];
}

export interface AssistantChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  quickQaId?: string;
  isThinking?: boolean;
}

export const JACS_QUICK_QA_PRESETS: QuickQaItem[] = [
  {
    id: 'qa-login-pin',
    category: 'AKSES & KEAMANAN',
    question: 'Bagaimana cara login divisi & PIN akun?',
    shortAnswer: 'Pilih salah satu kartu divisi di layar masuk, lalu masukkan PIN divisi terkonfigurasi atau otoritas SUPERADMIN_PIN untuk Konsol SuperAdmin.',
    detailedAnswer: 'JacS RetailOS menerapkan Role-Based Access Control (RBAC) presisi:\n\n1. Pilih salah satu kartu divisi (Kasir POS, Gudang & Logistik, Pembelian & PO, Keuangan & Akuntansi, Karyawan & HR, atau Konsol SuperAdmin).\n2. Masukkan PIN keamanan divisi yang telah dikonfigurasi atau SUPERADMIN_PIN untuk akses Konsol SuperAdmin.\n3. Layar Kasir POS terikat langsung ke Terminal aktif untuk mencegah selisih kas fisik.\n4. PIN divisi dapat dikelola kapan saja di Konsol SuperAdmin pada tab "Kredensial & RBAC".',
    tags: ['login', 'pin', 'akses', 'superadmin', 'password'],
  },
  {
    id: 'qa-cloud-sync',
    category: 'DUAL-BACKEND CLOUD',
    question: 'Apa fungsi Dual-Backend Cloud Sync?',
    shortAnswer: 'Sinkronisasi real-time paralel ke Supabase (PostgreSQL) dan Google Apps Script (Spreadsheet) tanpa biaya server mahal.',
    detailedAnswer: 'Fitur Dual-Backend Cloud Sync memungkinkan koordinasi data antar-cabang dan multi-terminal:\n\n1. Jalur 1 (Supabase REST API): Menyimpan data relasional PostgreSQL berkecepatan tinggi dengan proteksi Row Level Security (RLS).\n2. Jalur 2 (Google Apps Script): Pencadangan instan dan pencatatan otomatis transaksi ke Google Sheets tanpa biaya langganan bulanan.\n3. Auto-Sync Latar Belakang: Sistem otomatis mengirim snapshot setiap ada transaksi kasir baru atau perubahan stok tanpa menghambat kasir.\n4. Tarik Data (Pull Sync): Menggabungkan data SKU dan mutasi antar terminal kasir secara cerdas.',
    tags: ['cloud', 'supabase', 'google sheets', 'sync', 'dual-backend'],
  },
  {
    id: 'qa-split-kasbon',
    category: 'KASIR & PEMBAYARAN',
    question: 'Bagaimana cara Split Payment & Kasbon DP?',
    shortAnswer: 'Tombol Split (Tunai + Non-Tunai) aktif di seluruh sektor. Tombol Kasbon/DP aktif khusus sektor Bahan Bangunan, Grosir, & Laundry.',
    detailedAnswer: 'Fleksibilitas metode bayar di modul Kasir POS:\n\n1. Split Payment (Aktif di Semua Sektor):\n   • Membagi total tagihan menjadi porsi Tunai dan Non-Tunai (QRIS / Transfer Bank / EDC Debit).\n   • Nominal sisa otomatis terhitung secara real-time hingga pas 100% sebelum tombol bayar aktif.\n2. Kasbon / DP (Aktif di Bahan Bangunan, Grosir B2B, & Laundry):\n   • Wajib memilih pelanggan terdaftar.\n   • Kasir dapat menginput Uang Muka (DP) mulai dari Rp 0.\n   • Sisa tagihan otomatis dibukukan ke Piutang Usaha (AR) dengan jatuh tempo termin 14 hari.',
    tags: ['split', 'kasbon', 'dp', 'piutang', 'pembayaran', 'qris'],
  },
  {
    id: 'qa-bom-fnb',
    category: 'F&B & KULINER',
    question: 'Bagaimana sistem BOM Resep di F&B?',
    shortAnswer: 'Penjualan menu atau topping otomatis memotong stok bahan baku mentah (biji kopi, susu, sirup) di gudang & mencatat HPP riil.',
    detailedAnswer: 'Bill of Materials (BOM) otomatis di JacS RetailOS:\n\n1. Setiap menu (misal Kopi Latte) memiliki resep bahan baku mentah (misal 18gr Biji Espresso + 150ml Susu Fresh Milk).\n2. Saat kasir mencatat transaksi penjualan, sistem otomatis membuat mutasi stok "OUT / RESEP BOM".\n3. Nilai HPP bahan baku dihitung presisi berdasarkan harga beli gudang dan otomatis dibukukan ke Jurnal Buku Besar (Debit Beban HPP, Kredit Persediaan Bahan Baku).',
    tags: ['bom', 'resep', 'fnb', 'bahan baku', 'hpp', 'dapur'],
  },
  {
    id: 'qa-backup-sha256',
    category: 'SECURITY SHIELD',
    question: 'Bagaimana backup data aman & SHA-256?',
    shortAnswer: 'Ekspor backup JSON bertanda tangan digital dengan verifikasi hash SHA-256 untuk mendeteksi file rusak atau modifikasi ilegal.',
    detailedAnswer: 'Fitur Enterprise Security Shield & Integrity Guard:\n\n1. Unduh backup bertanda tangan di Konsol SuperAdmin → tab Data Master & Migrasi.\n2. Setiap file backup menyertakan tanda tangan digital (SHA-256 hash checksum) dari seluruh payload data.\n3. Saat file diunggah untuk Restore, sistem memverifikasi keaslian hash secara kriptografis sebelum memperbarui memori dan database.\n4. Dilengkapi fitur Auto-Lock idle terminal untuk mengunci layar kasir setelah beberapa menit tanpa aktivitas.',
    tags: ['backup', 'restore', 'sha256', 'keamanan', 'enkripsi'],
  },
  {
    id: 'qa-reset-levels',
    category: 'MASTER DATA',
    question: 'Apa itu Reset Sistem Bertingkat 4 Level?',
    shortAnswer: 'Level 1: Hapus Transaksi & Jurnal; Level 2: Hapus Dummy Produk; Level 3: Reset Saldo Rp 0; Level 4: Factory Reset Total 100%.',
    detailedAnswer: 'Pusat Reset Bertingkat di Konsol SuperAdmin melindungi data sesuai kebutuhan:\n\n• Level 1 (Reset Transaksi & Jurnal): Menghapus penjualan, PO, kasir shifts, dan mutasi stok, namun mempertahankan profil usaha & katalog produk.\n• Level 2 (Kosongkan Master Produk & Kontak): Menghapus seluruh data demo produk/pelanggan/supplier dummy agar siap diisi barang riil klien.\n• Level 3 (Reset Saldo Keuangan Rp 0): Mengembalikan saldo seluruh akun COA buku besar ke Rp 0.\n• Level 4 (Factory Reset Total 100%): Menghapus seluruh memori sistem ke kondisi fresh onboarding awal.\n• Tombol "Muat Ulang Data Simulasi Demo" siap memulihkan dataset demo kapan saja.',
    tags: ['reset', 'factory reset', 'level', 'wipe', 'demo data'],
  },
  {
    id: 'qa-ai-byok-failover',
    category: 'AI ENGINE BYOK',
    question: 'Bagaimana konfigurasi 6 Provider AI (BYOK) & Auto-Failover?',
    shortAnswer: 'Atur hingga 6 provider AI (Gemini, OpenAI, Claude, DeepSeek, Groq, OpenRouter) secara independen di SuperAdmin → AI & Smart Tools lengkap dengan Auto-Failover.',
    detailedAnswer: 'SOP Konfigurasi Multi-Provider AI Engine (BYOK) & Auto-Failover:\n\n1. Buka Konsol SuperAdmin → tab "AI & Smart Tools" → pilih provider di dropdown "Pilih Provider AI Utama":\n   • Google Gemini (Gratis via Google AI Studio • Prefix AIza... / AQ...) — Rekomendasi Engine Utama\n   • OpenAI / ChatGPT (GPT-4o Mini • Prefix sk-...)\n   • Anthropic Claude (Claude 3.5 Haiku/Sonnet • Prefix sk-ant-...)\n   • DeepSeek (DeepSeek Chat Ekonomis • Prefix sk-...)\n   • Groq (Gratis & Super Cepat Llama 3.3 • Prefix gsk_...)\n   • OpenRouter (Multi-Model Gateway • Prefix sk-or-...)\n2. Penyimpanan Independen: Setiap provider punya slot kunci terpisah di browser & snapshot Supabase (jacs_erp_snapshots), jadi menambah kunci baru tidak menimpa kunci provider lain.\n3. Mode Kerja Bersama (Auto-Failover): Isi >1 provider (misal Gemini Utama + Groq/OpenAI Cadangan) lalu centang Auto-Failover. Bila Engine Utama kena limit kuota (HTTP 429) atau gangguan koneksi, JacS Assistant, AI Executive Advisor, dan AI Smart Mapper otomatis beralih ke provider cadangan.\n4. Selalu klik "Tes Koneksi [Provider]" sebelum menekan "Simpan Konfigurasi", dan jangan pernah membagikan API Key ke pihak luar atau kasir reguler.',
    tags: ['ai', 'byok', 'api key', 'gemini', 'openai', 'claude', 'deepseek', 'groq', 'openrouter', 'failover'],
  },
];

/**
 * Intelligent local knowledge matching engine for instant, reliable answers
 * even when offline or before the user has authenticated.
 */
function findBestLocalAnswer(query: string): string | null {
  const q = query.toLowerCase().trim();

  // 1. Exact match with presets
  for (const preset of JACS_QUICK_QA_PRESETS) {
    if (preset.tags.some((t) => q.includes(t)) && (q.includes(preset.tags[0]) || q.length > 8)) {
      if (q.includes('pin') || q.includes('login') || q.includes('masuk')) return preset.detailedAnswer;
      if (q.includes('cloud') || q.includes('sync') || q.includes('supabase') || q.includes('sheet')) return preset.detailedAnswer;
      if (q.includes('split') || q.includes('kasbon') || q.includes('dp') || q.includes('tempo')) return preset.detailedAnswer;
      if (q.includes('bom') || q.includes('resep') || q.includes('fnb') || q.includes('makanan')) return preset.detailedAnswer;
      if (q.includes('backup') || q.includes('restore') || q.includes('sha') || q.includes('keamanan')) return preset.detailedAnswer;
      if (q.includes('reset') || q.includes('hapus') || q.includes('wipe') || q.includes('factory')) return preset.detailedAnswer;
      if (q.includes('byok') || q.includes('api key') || q.includes('failover') || q.includes('gemini') || q.includes('openai') || q.includes('claude') || q.includes('deepseek') || q.includes('groq') || q.includes('openrouter')) return preset.detailedAnswer;
    }
  }

  // 2. Specific domain knowledge
  if (q.includes('terminal') || q.includes('pc') || q.includes('loket') || q.includes('pos-01')) {
    return 'Pengaturan Terminal POS di JacS RetailOS:\n\nSetiap PC kasir dapat dikonfigurasikan sebagai terminal tertentu (misal POS-01 untuk Retail, POS-02 untuk Resto, T-05 untuk Depo Bahan Bangunan).\n• Pengaturan terminal dapat diatur di Konsol SuperAdmin → tab "Terminal & Loket Kasir".\n• Terminal yang terkunci ke perangkat ini akan otomatis mengenali transaksi shift dan mencegah bentrok kasir.';
  }

  if (q.includes('tutup shift') || q.includes('z-report') || q.includes('blind') || q.includes('selisih kas')) {
    return 'Prosedur Tutup Shift & Z-Report Kasir:\n\n1. Di modul Kasir POS, klik tombol "Tutup Shift [F9]" pada bar bawah.\n2. Sistem menerapkan Blind Close: Kasir wajib menginput hitungan fisik uang di laci kas terlebih dahulu sebelum sistem menampilkan data buku kasir.\n3. Sistem menghitung varians (selisih lebih / kurang) secara transparan dan mencetak struk Z-Report resmi dengan nama usaha dan sektor aktif Anda.';
  }

  if (q.includes('pelunasan') || q.includes('ar') || q.includes('ap') || q.includes('hutang') || q.includes('piutang')) {
    return 'Fitur Pelunasan 1-Klik Piutang (AR) & Hutang (AP):\n\nBuka modul Keuangan & Akuntansi → tab "Piutang Usaha (AR)" atau "Hutang Dagang (AP)".\n• Klik tombol "Terima Pelunasan" pada baris tagihan pelanggan, atau "Bayar Hutang" pada tagihan supplier.\n• Masukkan nominal pembayaran (bisa lunas 100% atau cicilan bertahap) dan metode bayar (Kas Tunai / Bank Transfer).\n• Jurnal akuntansi Double-Entry otomatis tercatat seketika tanpa perlu pembukuan manual.';
  }

  if (q.includes('sektor') || q.includes('ganti bisnis') || q.includes('barber') || q.includes('restoran') || q.includes('laundry')) {
    return 'Multi-Sektor Adaptif JacS RetailOS:\n\nSistem mendukung 5 model bisnis utama:\n1. RETAIL: Supermarket, minimarket, toko kelontong (barcode scanner, promo bundling, TPR supplier).\n2. F&B: Resto, kafe, coffee shop (resep BOM, cetak KOT dapur, split bill).\n3. FASHION: Butik pakaian (matriks ukuran/warna, advisor komisi, tukar ukuran selisih Rp 0).\n4. BUILDING: Depo bahan bangunan (konversi m³ pasir/batu, armada dump truck, DO surat jalan).\n5. SERVICE: Barbershop, salon & binatu laundry (komisi kapster, estimasi laundry kiloan & rak simpan).\n\nAnda dapat mengganti profil sektor usaha di Konsol SuperAdmin → tab Profil Entitas Usaha.';
  }

  return null;
}

/**
 * Ask JacS Assistant. Tries local AI router with automatic fallback
 * to rich local built-in ERP knowledge base.
 */
export async function askJacsAssistant(
  userQuestion: string,
  businessContext?: {
    businessName?: string;
    activeSector?: string;
    terminalName?: string;
  }
): Promise<string> {
  const trimmed = userQuestion.trim();
  if (!trimmed) {
    return 'Silakan ketik pertanyaan Anda mengenai sistem JacS RetailOS ERP.';
  }

  // 1. Cek jawaban cerdas lokal terlebih dahulu jika pertanyaan cocok dengan topik umum
  const localAnswer = findBestLocalAnswer(trimmed);

  // 2. Prioritaskan AI Engine Toko BYOK (Google Gemini / OpenAI ChatGPT) -> fallback VITE_GEMINI_API_KEY
  try {
    const systemPrompt = `Anda adalah "JacS Assistant", asisten pintar dan konsultan teknis resmi untuk JacS RetailOS ERP & POS Architect.
Informasi sistem aktif:
- Nama Usaha: ${businessContext?.businessName || 'JacS Enterprise'}
- Sektor Aktif: ${businessContext?.activeSector || 'MULTI-SEKTOR'}
- Terminal Kasir: ${businessContext?.terminalName || 'POS-01'}

Tugas Anda:
1. Menjawab pertanyaan pengguna tentang cara penggunaan ERP, Kasir POS, Gudang, Akuntansi, Cloud Sync (Supabase/Google Sheets), Keamanan SHA-256, dan Setup.
2. Berikan jawaban yang ramah, sopan, ringkas, terstruktur (gunakan poin/langkah bernomor jika relevan), dan dalam Bahasa Indonesia.
3. Hindari asumsi fitur fiktif di luar sistem JacS RetailOS.`;

    const aiResponse = await callRouterAI({
      systemPrompt,
      userPrompt: trimmed,
      maxTokens: 450,
    });

    if (
      aiResponse &&
      !aiResponse.startsWith('[Error API') &&
      !aiResponse.startsWith('[Offline') &&
      aiResponse.length > 20
    ) {
      return aiResponse;
    }
  } catch {
    // Abaikan jika jaringan sibuk
  }

  // 3. Fallback ke jawaban lokal cerdas
  if (localAnswer) {
    return localAnswer;
  }

  return (
    `Terima kasih telah bertanya tentang "${trimmed}".\n\n` +
    `Sebagai asisten JacS RetailOS, saya dapat membantu Anda memahami:\n` +
    `• Cara Login & Pengaturan PIN Multi-Divisi (SuperAdmin, Kasir, Gudang, Keuangan)\n` +
    `• Transaksi POS (Split Payment, Kasbon/DP Tempo, Cetak Struk, Tutup Shift Z-Report)\n` +
    `• Gudang & Resep BOM (F&B Dapur, Bahan Bangunan m³, FIFO/FEFO)\n` +
    `• Integrasi Cloud (Setup Supabase REST API & Google Apps Script Spreadsheet)\n` +
    `• Keamanan Data (Backup bertanda tangan SHA-256 & Reset Bertingkat 4 Level)\n\n` +
    `Silakan pilih salah satu kartu pertanyaan di atas atau tanyakan langkah spesifik yang ingin Anda lakukan.`
  );
}

// ============================================================================
// ASK AI KHUSUS MANAGER B2B_NO_POS (TERKUNCI DI DALAM WORKSPACE MANAGER)
// ============================================================================

export type ManagerB2bAiFocus =
  | 'kpi_overview'
  | 'cn_approval'
  | 'credit_aging'
  | 'grn_do_anomaly'
  | 'audit_trail'
  | 'custom';

export interface ManagerB2bAiContext {
  entityName: string;
  actorName: string;
  actorRole: string;
  // KPI lintas-divisi
  netRevenue: number;
  netProfit: number;
  netMarginPct: number;
  cashAndBanks: number;
  isBalanceSheetBalanced: boolean;
  effectiveCallRatePct: number;
  openSoCount: number;
  creditLockedSoCount: number;
  // Antrean approval CN/retur
  pendingCnApprovals: Array<{
    cnNumber: string;
    outletName: string;
    totalCnAmount: number;
    conditionReason: string;
  }>;
  // Risiko kredit & aging AR-AP
  totalArRemaining: number;
  overdueInvoiceCount: number;
  overdueAmount: number;
  lockedOutlets: Array<{ name: string; exposure: number; creditLimit: number }>;
  totalApRemaining: number;
  unpaidApCount: number;
  // Anomali GRN / DO-B2B / Batch / Antrean Re-Run GL
  inTransitDoCount: number;
  openPoPendingGrnCount: number;
  nearExpiryBatchCount: number;
  quarantineBatchCount: number;
  glQueueBlockedCount: number;
  glQueuePendingCount: number;
  // Jejak Audit Log terbaru
  recentAuditLogs: Array<{
    timestamp: string;
    action: string;
    details: string;
    level?: string;
    user: string;
  }>;
}

export interface ManagerB2bAiAvailability {
  aiServiceActive: boolean;
  source: 'BYOK' | 'SERVER_ENV' | 'INACTIVE';
  providerLabel: string;
  reason?: string;
}

export interface ManagerB2bAiResult {
  answer: string;
  usedCloudAi: boolean;
  providerLabel: string;
  fallbackReason?: string;
  generatedAt: string;
}

const formatIdrCompact = (n: number): string =>
  `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;

export async function checkB2bManagerAiStatus(): Promise<ManagerB2bAiAvailability> {
  const effective = resolveEffectiveAiConfig();
  if (effective.hasCustomKey) {
    return {
      aiServiceActive: true,
      source: 'BYOK',
      providerLabel: `${getAiProviderDisplayName(effective.provider)} (BYOK)`,
    };
  }

  try {
    const res = await fetch(SERVER_GEMINI_STATUS_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { configured?: boolean; defaultModel?: string };
      if (data?.configured) {
        return {
          aiServiceActive: true,
          source: 'SERVER_ENV',
          providerLabel: `Google Gemini (${data.defaultModel || effective.defaultModel})`,
        };
      }
    }
  } catch {
    // Server status unreachable -> treat as inactive for clean fallback display
  }

  return {
    aiServiceActive: false,
    source: 'INACTIVE',
    providerLabel: 'Fallback Diagnostik Lokal Manager',
    reason:
      'API Key BYOK & layanan Gemini server belum aktif. Menjalankan ringkasan diagnostik riil dari data operasional B2B lokal.',
  };
}

export function buildLocalManagerDiagnosticAnswer(
  focus: ManagerB2bAiFocus,
  userQuestion: string,
  ctx: ManagerB2bAiContext
): string {
  const header = `Ringkasan Diagnostik Manager (${ctx.entityName}) — Data Operasional Langsung`;

  if (focus === 'cn_approval') {
    const list =
      ctx.pendingCnApprovals.length > 0
        ? ctx.pendingCnApprovals
            .slice(0, 5)
            .map(
              (cn, idx) =>
                `${idx + 1}. ${cn.cnNumber} — ${cn.outletName} (${formatIdrCompact(
                  cn.totalCnAmount
                )}, alasan: ${cn.conditionReason})`
            )
            .join('\n')
        : '• Tidak ada Credit Note / retur yang menunggu approval Manager saat ini.';
    return (
      `${header}\n\n` +
      `Antrean Approval CN / Retur: ${ctx.pendingCnApprovals.length} dokumen PENDING.\n` +
      `${list}\n\n` +
      `Tindakan Manager: Verifikasi bukti kondisi barang (Warehouse karantina) sebelum menyetujui posting jurnal balik CN agar AR & HPP tetap sinkron.`
    );
  }

  if (focus === 'credit_aging') {
    const lockedList =
      ctx.lockedOutlets.length > 0
        ? ctx.lockedOutlets
            .slice(0, 4)
            .map(
              (o) =>
                `• ${o.name}: eksposur ${formatIdrCompact(o.exposure)} / limit ${formatIdrCompact(
                  o.creditLimit
                )}`
            )
            .join('\n')
        : '• Tidak ada outlet dalam status Credit Lock.';
    return (
      `${header}\n\n` +
      `Risiko Kredit & Aging AR-AP:\n` +
      `• Sisa Piutang AR: ${formatIdrCompact(ctx.totalArRemaining)} (${ctx.overdueInvoiceCount} faktur overdue senilai ${formatIdrCompact(ctx.overdueAmount)})\n` +
      `• Sales Order tertahan Credit Lock: ${ctx.creditLockedSoCount} SO\n` +
      `• Hutang Prinsipal (AP) belum lunas: ${ctx.unpaidApCount} dokumen (${formatIdrCompact(ctx.totalApRemaining)})\n` +
      `Outlet Terkunci:\n${lockedList}\n\n` +
      `Rekomendasi: Prioritaskan penagihan faktur overdue sebelum memberikan override limit SO baru.`
    );
  }

  if (focus === 'grn_do_anomaly') {
    return (
      `${header}\n\n` +
      `Anomali GRN, DO-B2B, Batch FEFO & Re-Run GL:\n` +
      `• Pengiriman DO-B2B aktif di jalan: ${ctx.inTransitDoCount} DO\n` +
      `• PO Prinsipal menunggu penerimaan GRN: ${ctx.openPoPendingGrnCount} PO\n` +
      `• Batch mendekati kadaluarsa (Near Expiry): ${ctx.nearExpiryBatchCount} batch | Karantina: ${ctx.quarantineBatchCount} batch\n` +
      `• Antrean GL Exception (Re-Run GL): ${ctx.glQueueBlockedCount} BLOCKED_COA_MAPPING, ${ctx.glQueuePendingCount} PENDING_GL_REVIEW\n\n` +
      `Tindakan: Pantau ePOD DO tertunda, selesaikan item karantina/near-expiry lewat promo clearance, dan jalankan Re-Run GL bila ada jurnal tertahan.`
    );
  }

  if (focus === 'audit_trail') {
    const logsText =
      ctx.recentAuditLogs.length > 0
        ? ctx.recentAuditLogs
            .slice(0, 6)
            .map(
              (l) =>
                `• [${l.level || 'INFO'}] ${l.action} (${l.user}): ${l.details}`
            )
            .join('\n')
        : '• Belum ada aktivitas audit tercatat pada sesi ini.';
    return (
      `${header}\n\n` +
      `Jejak Audit Log Terbaru (${ctx.recentAuditLogs.length} entri ditampilkan):\n` +
      `${logsText}\n\n` +
      `Catatan Kepatuhan: POS Kasir terkunci penuh pada preset B2B_NO_POS (hasPos=false, quotaLoket=0).`
    );
  }

  return (
    `${header}${userQuestion ? `\nFokus Pertanyaan: "${userQuestion}"` : ''}\n\n` +
    `1. KPI Lintas-Divisi: Omzet Bersih ${formatIdrCompact(ctx.netRevenue)}, Laba Bersih ${formatIdrCompact(
      ctx.netProfit
    )} (Margin ${ctx.netMarginPct.toFixed(1)}%), Kas & Bank ${formatIdrCompact(
      ctx.cashAndBanks
    )}, Neraca ${ctx.isBalanceSheetBalanced ? 'SEIMBANG' : 'PERLU CEK'}, Effective Call ${ctx.effectiveCallRatePct.toFixed(
      1
    )}% (${ctx.openSoCount} SO aktif).\n` +
    `2. Antrean Approval CN/Retur: ${ctx.pendingCnApprovals.length} dokumen menunggu otorisasi Manager.\n` +
    `3. Risiko AR/AP: Piutang AR ${formatIdrCompact(ctx.totalArRemaining)} (${ctx.overdueInvoiceCount} overdue), AP Prinsipal ${formatIdrCompact(
      ctx.totalApRemaining
    )} (${ctx.unpaidApCount} belum lunas), ${ctx.lockedOutlets.length} outlet terkunci.\n` +
    `4. Anomali Gudang/GL: ${ctx.nearExpiryBatchCount} batch near-expiry, ${ctx.quarantineBatchCount} batch karantina, ${ctx.inTransitDoCount} DO on-delivery, ${ctx.glQueueBlockedCount + ctx.glQueuePendingCount} antrean Re-Run GL.\n` +
    `5. Audit Log Terbaru: ${ctx.recentAuditLogs.length} aktivitas terakhir siap ditinjau.`
  );
}

export async function askB2bManagerAssistant(params: {
  focus: ManagerB2bAiFocus;
  question: string;
  context: ManagerB2bAiContext;
}): Promise<ManagerB2bAiResult> {
  const { focus, question, context } = params;
  const trimmedQ = question.trim() || 'Berikan ringkasan eksekutif Manager B2B saat ini.';
  const availability = await checkB2bManagerAiStatus();

  if (!availability.aiServiceActive) {
    return {
      answer: buildLocalManagerDiagnosticAnswer(focus, trimmedQ, context),
      usedCloudAi: false,
      providerLabel: availability.providerLabel,
      fallbackReason:
        availability.reason ||
        'API Key atau layanan AI Cloud belum aktif — menampilkan analisis langsung dari state B2B.',
      generatedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }

  const systemPrompt = `Anda adalah Asisten AI Eksekutif khusus MANAGER pada JacS ERP Enterprise V2 — preset B2B_NO_POS (hasPos=false, quotaLoket=0, POS Kasir terkunci penuh).
Tugas Anda memberi analisis operasional yang ringkas, akurat berbasis data berikut, dalam Bahasa Indonesia:

Entitas: ${context.entityName} | Aktor: ${context.actorName} (${context.actorRole})
1. KPI LINTAS-DIVISI:
- Omzet Bersih: ${formatIdrCompact(context.netRevenue)} | Laba Bersih: ${formatIdrCompact(context.netProfit)} (${context.netMarginPct.toFixed(1)}%)
- Saldo Kas & Bank: ${formatIdrCompact(context.cashAndBanks)} | Neraca: ${context.isBalanceSheetBalanced ? 'SEIMBANG' : 'TIDAK SEIMBANG'}
- Effective Call: ${context.effectiveCallRatePct.toFixed(1)}% | SO Aktif: ${context.openSoCount} | SO Credit Lock: ${context.creditLockedSoCount}

2. ANTREAN APPROVAL CN / RETUR (${context.pendingCnApprovals.length} pending):
${context.pendingCnApprovals.map((c) => `- ${c.cnNumber} (${c.outletName}): ${formatIdrCompact(c.totalCnAmount)} [${c.conditionReason}]`).join('\n') || '- Tidak ada antrean CN pending'}

3. RISIKO KREDIT & AGING AR-AP:
- Piutang AR: ${formatIdrCompact(context.totalArRemaining)} | Faktur Overdue: ${context.overdueInvoiceCount} (${formatIdrCompact(context.overdueAmount)})
- Hutang AP Prinsipal: ${formatIdrCompact(context.totalApRemaining)} (${context.unpaidApCount} belum lunas)
- Outlet Terkunci Credit Lock (${context.lockedOutlets.length}): ${context.lockedOutlets.map((o) => `${o.name} (${formatIdrCompact(o.exposure)}/${formatIdrCompact(o.creditLimit)})`).join(', ') || 'Tidak ada'}

4. ANOMALI GRN, DO-B2B, FEFO & GL QUEUE:
- DO-B2B On Delivery: ${context.inTransitDoCount} | PO Menunggu GRN: ${context.openPoPendingGrnCount}
- Batch Near Expiry: ${context.nearExpiryBatchCount} | Batch Karantina: ${context.quarantineBatchCount}
- Re-Run GL Queue: ${context.glQueueBlockedCount} BLOCKED_COA_MAPPING, ${context.glQueuePendingCount} PENDING_GL_REVIEW

5. JEJAK AUDIT LOG TERBARU:
${context.recentAuditLogs.slice(0, 5).map((l) => `- [${l.level || 'INFO'}] ${l.action} (${l.user}): ${l.details}`).join('\n') || '- Kosong'}

Berikan jawaban terstruktur dengan poin prioritas tindakan untuk Manager.`;

  try {
    const aiConfig = resolveEffectiveAiConfig();
    const res = await callAiDirect({
      systemPrompt,
      userPrompt: trimmedQ,
      model: aiConfig.defaultModel,
      maxTokens: 550,
    });

    if (res.ok && res.text && res.text.trim().length > 15) {
      return {
        answer: res.text.trim(),
        usedCloudAi: true,
        providerLabel: `${getAiProviderDisplayName(res.providerUsed)} (${res.modelUsed})`,
        generatedAt: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    }

    return {
      answer: buildLocalManagerDiagnosticAnswer(focus, trimmedQ, context),
      usedCloudAi: false,
      providerLabel: 'Fallback Diagnostik Lokal Manager',
      fallbackReason:
        res.error || 'Layanan AI Cloud belum merespons / API Key tidak aktif.',
      generatedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  } catch (err) {
    return {
      answer: buildLocalManagerDiagnosticAnswer(focus, trimmedQ, context),
      usedCloudAi: false,
      providerLabel: 'Fallback Diagnostik Lokal Manager',
      fallbackReason:
        err instanceof Error ? err.message : 'Koneksi ke layanan AI Cloud gagal.',
      generatedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }
}
