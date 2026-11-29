import { BusinessDomainConfig, Product, PromotionProgram, Sale } from '../types';
import {
  AiEngineProvider,
  AI_PROVIDER_CATALOG,
  callAiDirect,
} from './geminiByokService';
import {
  loadPromoCampaigns,
  PromoCampaign,
  savePromoCampaigns,
} from '../utils/promoEngine';

export type PromoCandidateReason = 'NEAR_EXPIRED' | 'OVERSTOCK' | 'BOTH' | 'MANUAL';

export type PromoExpiryUrgency = 'CRITICAL_H7' | 'HIGH_H14' | 'MEDIUM_H30' | 'NONE';

export type PromoStyleId = 'CUCI_GUDANG' | 'BUNDLING_B2G1' | 'DISKON_AKHIR_PEKAN';

export interface PromoStyleOption {
  id: PromoStyleId;
  label: string;
  shortDesc: string;
  defaultDurationDays: number;
  defaultHeaderTag: string;
}

export const PROMO_STYLE_OPTIONS: PromoStyleOption[] = [
  {
    id: 'CUCI_GUDANG',
    label: 'Cuci Gudang Cepat',
    shortDesc: 'Habiskan stok near-expired & menumpuk cepat dengan margin tetap aman di atas HPP',
    defaultDurationDays: 7,
    defaultHeaderTag: 'CUCI GUDANG HEMAT',
  },
  {
    id: 'BUNDLING_B2G1',
    label: 'Bundling Beli 2 Gratis 1',
    shortDesc: 'Dongkrak volume keranjang & percepat perputaran stok slow-moving',
    defaultDurationDays: 10,
    defaultHeaderTag: 'BELI 2 GRATIS 1',
  },
  {
    id: 'DISKON_AKHIR_PEKAN',
    label: 'Diskon Akhir Pekan',
    shortDesc: 'Promo spesial Jumat–Minggu untuk tarik trafik pelanggan & member toko',
    defaultDurationDays: 3,
    defaultHeaderTag: 'WEEKEND SUPER DEAL',
  },
];

export interface PromoCandidateItem {
  product: Product;
  productId: string;
  sku: string;
  name: string;
  variantUnit: string;
  category: string;
  stock: number;
  minStock: number;
  soldLast30Days: number;
  expiryDate: string | null;
  daysToExpiry: number | null;
  expiryUrgency: PromoExpiryUrgency;
  hpp: number;
  normalPrice: number;
  maxSafeDiscountPercent: number;
  reason: PromoCandidateReason;
  priorityScore: number;
}

export interface GeneratedPromoItemPlan {
  productId: string;
  sku: string;
  productName: string;
  variantUnit: string;
  hpp: number;
  normalPrice: number;
  recommendedDiscountPercent: number;
  promoPrice: number;
  savingsRp: number;
  marginRp: number;
  marginPercent: number;
  shelfHeadline: string;
  shelfBadge: string;
  mechanicSummary: string;
  rationale: string;
  isNearExpired: boolean;
  daysToExpiry: number | null;
  stock: number;
  isBundlingB2G1: boolean;
}

export interface GeneratedAiPromoBundle {
  id: string;
  generatedAt: string;
  style: PromoStyleId;
  styleLabel: string;
  campaignTitle: string;
  startDate: string;
  endDate: string;
  validityLabel: string;
  items: GeneratedPromoItemPlan[];
  whatsappBroadcastText: string;
  providerUsed: AiEngineProvider;
  providerDisplayName: string;
  modelUsed: string;
  usedFailover: boolean;
  attemptedProviders: AiEngineProvider[];
  latencyMs: number;
}

function resolveProductHpp(p: Product): number {
  const candidates = [p.cost_price, p.costPrice, p.hpp, p.buy_price];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }
  const sell = resolveProductSellPrice(p);
  return sell > 0 ? Math.round(sell * 0.75) : 0;
}

function resolveProductSellPrice(p: Product): number {
  const candidates = [p.sell_price, p.sellingPrice, p.price_retail, p.retailPrice, p.price];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }
  return 0;
}

function resolveProductVariantUnit(p: Product): string {
  const parts: string[] = [];
  if (p.variantSize) parts.push(p.variantSize);
  if (p.variantColor || p.color) parts.push(String(p.variantColor || p.color));
  if (p.size) parts.push(p.size);
  if (p.unit || p.packagingUnit) parts.push(String(p.unit || p.packagingUnit));
  const combined = parts.filter(Boolean).join(' · ');
  return combined || 'Pcs';
}

function parseDaysToExpiry(rawExp?: string | null): { iso: string | null; days: number | null } {
  if (!rawExp || typeof rawExp !== 'string') return { iso: null, days: null };
  const cleaned = rawExp.trim();
  if (!cleaned) return { iso: null, days: null };
  const parsed = new Date(cleaned);
  if (Number.isNaN(parsed.getTime())) return { iso: null, days: null };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);

  const diffDays = Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return {
    iso: parsed.toISOString().slice(0, 10),
    days: diffDays,
  };
}

function buildSales30dMap(transactions: Sale[]): Map<string, number> {
  const map = new Map<string, number>();
  if (!Array.isArray(transactions) || transactions.length === 0) return map;

  const cutoffMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

  for (const tx of transactions) {
    if (!tx) continue;
    const statusUpper = String(tx.status || '').toUpperCase();
    if (statusUpper === 'VOID' || statusUpper === 'CANCELLED' || statusUpper === 'REFUNDED') {
      continue;
    }

    const txDateMs = new Date(tx.created_at || tx.date || '').getTime();
    if (Number.isFinite(txDateMs) && txDateMs < cutoffMs) continue;

    if (Array.isArray(tx.items)) {
      for (const item of tx.items) {
        const qty = Number(item?.quantity ?? 0);
        if (!Number.isFinite(qty) || qty <= 0) continue;
        const pid = item?.product?.id;
        const psku = item?.product?.sku;
        if (pid) map.set(pid, (map.get(pid) || 0) + qty);
        if (psku && psku !== pid) map.set(psku, (map.get(psku) || 0) + qty);
      }
    }
  }

  return map;
}

export function computeMaxSafeDiscountPercent(hpp: number, normalPrice: number): number {
  if (normalPrice <= 0 || hpp <= 0) return 0;
  // Minimum floor price is HPP + 3% safety margin so store never sells at a loss
  const floorPrice = Math.ceil(hpp * 1.03);
  if (normalPrice <= floorPrice) return 0;
  const maxPct = ((normalPrice - floorPrice) / normalPrice) * 100;
  return Math.max(0, Math.floor(maxPct));
}

/**
 * Scans active inventory real-time for:
 *  1) Near-Expired (< 30 days remaining; high priority H-7 & H-14)
 *  2) Overstock / Slow-Moving (stock above safe threshold & low 30-day movement)
 */
export function scanPromoCandidates(
  products: Product[],
  transactions: Sale[],
  includeAllActive = false
): PromoCandidateItem[] {
  if (!Array.isArray(products) || products.length === 0) return [];

  const sales30d = buildSales30dMap(transactions);
  const results: PromoCandidateItem[] = [];

  for (const p of products) {
    if (!p || !p.name) continue;
    const statusUpper = String(p.status || 'ACTIVE').toUpperCase();
    if (statusUpper === 'DISCONTINUED' || statusUpper === 'OUT OF STOCK') continue;

    const stock = Number(p.stock ?? 0);
    if (!Number.isFinite(stock) || stock <= 0) continue;

    const sellPrice = resolveProductSellPrice(p);
    if (sellPrice <= 0) continue;

    const hpp = resolveProductHpp(p);
    const minStock = Math.max(1, Number(p.minStock ?? p.min_stock ?? p.minAlert ?? 10));
    const soldLast30Days =
      sales30d.get(p.id) || (p.sku ? sales30d.get(p.sku) || 0 : 0);

    const { iso: expiryDate, days: daysToExpiry } = parseDaysToExpiry(
      p.expDate || p.expiryDate
    );

    const isNearExpired = daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= 30;
    const expiryUrgency: PromoExpiryUrgency =
      daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= 7
        ? 'CRITICAL_H7'
        : daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= 14
        ? 'HIGH_H14'
        : isNearExpired
        ? 'MEDIUM_H30'
        : 'NONE';

    // Overstock / slow-moving detection: stock well above minStock & slow 30-day turnover
    const overstockThreshold = Math.max(minStock * 2, 20);
    const lowMovementThreshold = Math.max(5, Math.floor(stock * 0.2));
    const isOverstock = stock >= overstockThreshold && soldLast30Days <= lowMovementThreshold;

    let reason: PromoCandidateReason = 'MANUAL';
    if (isNearExpired && isOverstock) reason = 'BOTH';
    else if (isNearExpired) reason = 'NEAR_EXPIRED';
    else if (isOverstock) reason = 'OVERSTOCK';

    if (reason === 'MANUAL' && !includeAllActive) {
      continue;
    }

    let priorityScore = 0;
    if (expiryUrgency === 'CRITICAL_H7') priorityScore += 1000 - (daysToExpiry ?? 0) * 10;
    else if (expiryUrgency === 'HIGH_H14') priorityScore += 700 - (daysToExpiry ?? 0) * 10;
    else if (expiryUrgency === 'MEDIUM_H30') priorityScore += 400 - (daysToExpiry ?? 0) * 5;

    if (isOverstock) {
      const stockRatio = stock / Math.max(1, minStock);
      priorityScore += Math.min(300, Math.round(stockRatio * 25)) + (soldLast30Days === 0 ? 60 : 0);
    }

    results.push({
      product: p,
      productId: p.id,
      sku: p.sku || p.barcode || p.id,
      name: p.name,
      variantUnit: resolveProductVariantUnit(p),
      category: p.category || 'Umum',
      stock,
      minStock,
      soldLast30Days,
      expiryDate,
      daysToExpiry,
      expiryUrgency,
      hpp,
      normalPrice: sellPrice,
      maxSafeDiscountPercent: computeMaxSafeDiscountPercent(hpp, sellPrice),
      reason,
      priorityScore,
    });
  }

  return results.sort((a, b) => b.priorityScore - a.priorityScore || b.stock - a.stock);
}

function formatDateId(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(baseIso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function extractJsonObject(rawText: string): any {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(candidate);
}

/**
 * Generates safe margin pricing, Shelf-Talker price tag copy, and WhatsApp Broadcast text
 * using the active Multi-Provider AI Engine (with Auto-Failover via geminiByokService.ts).
 */
export async function generateAiPromoPlan(params: {
  selectedCandidates: PromoCandidateItem[];
  style: PromoStyleId;
  storeName: string;
}): Promise<GeneratedAiPromoBundle> {
  const { selectedCandidates, style, storeName } = params;
  if (!selectedCandidates.length) {
    throw new Error('Pilih minimal 1 produk kandidat terlebih dahulu.');
  }

  const styleMeta =
    PROMO_STYLE_OPTIONS.find((s) => s.id === style) || PROMO_STYLE_OPTIONS[0];
  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultEndIso = addDaysIso(todayIso, styleMeta.defaultDurationDays);

  const productSpecs = selectedCandidates.map((c) => ({
    productId: c.productId,
    sku: c.sku,
    name: c.name,
    variantUnit: c.variantUnit,
    stock: c.stock,
    soldLast30Days: c.soldLast30Days,
    daysToExpiry: c.daysToExpiry,
    reason: c.reason,
    hppRp: c.hpp,
    normalPriceRp: c.normalPrice,
    minSafePromoPriceRp: Math.min(c.normalPrice, Math.ceil(c.hpp * 1.03)),
    maxSafeDiscountPercent: c.maxSafeDiscountPercent,
  }));

  const systemPrompt = [
    'Anda adalah Retail Merchandising & Pricing Strategist senior untuk supermarket/ritel modern di Indonesia.',
    'Tugas Anda menghasilkan paket promo yang AMAN MARGIN (harga promo WAJIB di atas HPP / minimal >= minSafePromoPriceRp, dilarang rugi), copy label rak singkat yang menarik mata pembeli, dan teks broadcast WhatsApp persuasif berbahasa Indonesia dengan emoji relevan.',
    'Balas HANYA dalam JSON valid (tanpa teks tambahan di luar JSON) mengikuti skema yang diminta.',
  ].join(' ');

  const userPrompt = `Buat strategi promo untuk toko "${storeName}" dengan gaya promo "${styleMeta.label}" (${styleMeta.shortDesc}).
Periode default: ${todayIso} s/d ${defaultEndIso}.

Daftar produk terpilih:
${JSON.stringify(productSpecs, null, 2)}

Aturan KETAT:
1. Untuk setiap produk, hitung recommendedDiscountPercent (angka bulat 0..maxSafeDiscountPercent) dan promoPriceRp yang PASTI >= minSafePromoPriceRp dan <= normalPriceRp.
2. Jika gaya promo adalah "Bundling Beli 2 Gratis 1", buat shelfHeadline & mechanicSummary menonjolkan skema Beli 2 Gratis 1 atau bundling hemat, sementara promoPriceRp tetap mencerminkan harga efektif/satuan yang aman di atas HPP.
3. shelfHeadline maksimal 28 karakter (contoh: "CUCI GUDANG HEMAT!" atau "BELI 2 GRATIS 1").
4. whatsappBroadcastText adalah pesan siap kirim ke pelanggan/member WhatsApp dalam Bahasa Indonesia yang rapi, persuasif, berisi nama toko "${storeName}", emoji relevan, daftar produk lengkap dengan harga normal vs harga promo, periode berlaku, dan kalimat urgensi stok terbatas.

Kembalikan JSON persis dengan struktur ini:
{
  "campaignTitle": "string",
  "durationDays": number,
  "items": [
    {
      "productId": "string",
      "recommendedDiscountPercent": number,
      "promoPriceRp": number,
      "shelfHeadline": "string",
      "shelfBadge": "string",
      "mechanicSummary": "string",
      "rationale": "string"
    }
  ],
  "whatsappBroadcastText": "string"
}`;

  const aiResult = await callAiDirect({
    systemPrompt,
    userPrompt,
    responseMimeType: 'application/json',
    responseJsonObject: true,
    maxTokens: 2048,
  });

  if (!aiResult.ok || !aiResult.text) {
    const attemptedText =
      aiResult.attemptedProviders && aiResult.attemptedProviders.length > 0
        ? ` (Provider dicoba: ${aiResult.attemptedProviders
            .map((p) => AI_PROVIDER_CATALOG[p].shortName)
            .join(' → ')})`
        : '';
    throw new Error(
      `${aiResult.error || 'AI Engine tidak merespons.'}${attemptedText} Periksa konfigurasi API Key di SuperAdmin → AI & Smart Tools.`
    );
  }

  let parsed: any;
  try {
    parsed = extractJsonObject(aiResult.text);
  } catch {
    throw new Error(
      `Respon dari ${AI_PROVIDER_CATALOG[aiResult.providerUsed].shortName} tidak berformat JSON valid. Silakan klik Generate Promo AI sekali lagi.`
    );
  }

  const durationDays = Math.min(
    30,
    Math.max(1, Math.round(Number(parsed?.durationDays) || styleMeta.defaultDurationDays))
  );
  const endDate = addDaysIso(todayIso, durationDays);
  const aiItemsArray: any[] = Array.isArray(parsed?.items) ? parsed.items : [];

  // Enforce strict HPP safety guard on every single item
  const normalizedItems: GeneratedPromoItemPlan[] = selectedCandidates.map((cand) => {
    const match =
      aiItemsArray.find((x) => x?.productId === cand.productId) ||
      aiItemsArray.find((x) => x?.sku === cand.sku);

    const floorPrice = Math.min(cand.normalPrice, Math.ceil(cand.hpp * 1.03));
    const maxSafePct = cand.maxSafeDiscountPercent;

    let rawDisc = Number(match?.recommendedDiscountPercent);
    if (!Number.isFinite(rawDisc) || rawDisc < 0) {
      rawDisc = Math.min(maxSafePct, cand.expiryUrgency === 'CRITICAL_H7' ? 25 : 15);
    }
    let safeDiscPct = Math.min(maxSafePct, Math.max(0, Math.round(rawDisc)));

    let rawPromoPrice = Number(match?.promoPriceRp);
    if (!Number.isFinite(rawPromoPrice) || rawPromoPrice <= 0) {
      rawPromoPrice = Math.round(cand.normalPrice * (1 - safeDiscPct / 100));
    }

    // Round nicely to nearest Rp 100 while strictly respecting >= floorPrice and <= normalPrice
    let safePromoPrice = Math.max(floorPrice, Math.min(cand.normalPrice, Math.round(rawPromoPrice / 100) * 100));
    if (safePromoPrice < floorPrice) {
      safePromoPrice = floorPrice;
    }

    const savingsRp = Math.max(0, cand.normalPrice - safePromoPrice);
    safeDiscPct =
      cand.normalPrice > 0 ? Math.round((savingsRp / cand.normalPrice) * 100) : 0;

    const marginRp = safePromoPrice - cand.hpp;
    const marginPercent =
      safePromoPrice > 0 ? Number(((marginRp / safePromoPrice) * 100).toFixed(1)) : 0;

    return {
      productId: cand.productId,
      sku: cand.sku,
      productName: cand.name,
      variantUnit: cand.variantUnit,
      hpp: cand.hpp,
      normalPrice: cand.normalPrice,
      recommendedDiscountPercent: safeDiscPct,
      promoPrice: safePromoPrice,
      savingsRp,
      marginRp,
      marginPercent,
      shelfHeadline:
        String(match?.shelfHeadline || styleMeta.defaultHeaderTag).trim().slice(0, 32) ||
        styleMeta.defaultHeaderTag,
      shelfBadge:
        String(
          match?.shelfBadge ||
            (safeDiscPct > 0 ? `HEMAT ${safeDiscPct}%` : styleMeta.defaultHeaderTag)
        )
          .trim()
          .slice(0, 22),
      mechanicSummary:
        String(
          match?.mechanicSummary ||
            (style === 'BUNDLING_B2G1'
              ? 'Beli 2 Gratis 1 · Stok Terbatas'
              : `Diskon ${safeDiscPct}% Langsung di Kasir`)
        ).trim(),
      rationale:
        String(
          match?.rationale ||
            `Margin aman Rp ${marginRp.toLocaleString('id-ID')} (${marginPercent}%) di atas HPP.`
        ).trim(),
      isNearExpired: cand.reason === 'NEAR_EXPIRED' || cand.reason === 'BOTH',
      daysToExpiry: cand.daysToExpiry,
      stock: cand.stock,
      isBundlingB2G1: style === 'BUNDLING_B2G1',
    };
  });

  const validityLabel = `${formatDateId(todayIso)} – ${formatDateId(endDate)}`;

  const fallbackWaLines = normalizedItems.map(
    (it) =>
      `• *${it.productName}* (${it.variantUnit})\n  ~Rp ${it.normalPrice.toLocaleString(
        'id-ID'
      )}~ ➡️ *Rp ${it.promoPrice.toLocaleString('id-ID')}* (Hemat ${it.recommendedDiscountPercent}%)`
  );

  const whatsappBroadcastText =
    typeof parsed?.whatsappBroadcastText === 'string' && parsed.whatsappBroadcastText.trim().length > 20
      ? parsed.whatsappBroadcastText.trim()
      : `🔥 *${styleMeta.defaultHeaderTag} — ${storeName}* 🔥\n\nHalo Pelanggan Setia! Jangan lewatkan promo spesial terbatas untuk produk pilihan:\n\n${fallbackWaLines.join(
          '\n'
        )}\n\n📅 Berlaku: ${validityLabel}\n⚡ Stok terbatas — siapa cepat dia dapat! Yuk mampir ke *${storeName}* hari ini! 🛒✨`;

  return {
    id: `AIPROMO-${Date.now().toString(36).toUpperCase()}`,
    generatedAt: new Date().toISOString(),
    style,
    styleLabel: styleMeta.label,
    campaignTitle:
      String(parsed?.campaignTitle || `${styleMeta.label} ${storeName}`).trim(),
    startDate: todayIso,
    endDate,
    validityLabel,
    items: normalizedItems,
    whatsappBroadcastText,
    providerUsed: aiResult.providerUsed,
    providerDisplayName: AI_PROVIDER_CATALOG[aiResult.providerUsed].shortName,
    modelUsed: aiResult.modelUsed,
    usedFailover: Boolean(aiResult.usedFailover),
    attemptedProviders: aiResult.attemptedProviders || [aiResult.providerUsed],
    latencyMs: aiResult.latencyMs,
  };
}

/**
 * Applies an AI-generated promo item directly into BOTH:
 *  1) `jacs_promo_campaigns` (PromoEngine used live by PosModule & PromoCampaignCenterTab)
 *  2) `AppContext.addPromotion` (PromotionProgram state synced across ERP & snapshots)
 */
export function applyAiPromoItemToPos(params: {
  item: GeneratedPromoItemPlan;
  bundle: GeneratedAiPromoBundle;
  domainConfig?: BusinessDomainConfig | null;
  addPromotion: (promo: Omit<PromotionProgram, 'id'> & { id?: string }) => void;
}): { campaign: PromoCampaign; promoCode: string } {
  const { item, bundle, domainConfig, addPromotion } = params;

  const prefix = item.isNearExpired
    ? '200-EXP'
    : item.isBundlingB2G1
    ? 'BXGY-AI'
    : 'AI-PROMO';
  const randSuffix = Math.floor(1000 + Math.random() * 9000);
  const code = `${prefix}-${bundle.startDate.replace(/-/g, '')}-${randSuffix}`;

  const domainFamily = domainConfig?.mechanismFamily || 'RETAIL_GENERAL';
  const sourceType = item.isNearExpired
    ? 'FEFO_EXP'
    : bundle.style === 'DISKON_AKHIR_PEKAN'
    ? 'SEASONAL'
    : 'STORE_DISC';

  const mechanic = item.isBundlingB2G1 ? 'BUY_X_GET_Y' : 'STANDARD';

  const newCampaign: PromoCampaign = {
    id: `ai-camp-${Date.now()}-${randSuffix}`,
    code,
    name: `${item.shelfHeadline} — ${item.productName}`,
    sourceType,
    mechanic,
    startDate: bundle.startDate,
    endDate: bundle.endDate,
    targetType: 'SKU',
    targetValue: `${item.sku} (${item.productName})`,
    discountType: 'NOMINAL',
    discountValue: item.savingsRp,
    status: 'AKTIF',
    buyQty: item.isBundlingB2G1 ? 2 : undefined,
    getFreeQty: item.isBundlingB2G1 ? 1 : undefined,
    maxQtyPerReceipt: item.isNearExpired ? null : 5,
    domainFamily,
    componentSkus: [
      {
        skuId: item.productId,
        skuName: item.productName,
        qty: 1,
        unitCost: item.hpp,
      },
    ],
    createdAt: bundle.startDate,
  };

  const existing = loadPromoCampaigns();
  savePromoCampaigns([newCampaign, ...existing]);

  addPromotion({
    code,
    name: `${item.shelfHeadline} — ${item.productName}`,
    type: item.isBundlingB2G1 ? 'BUNDLING' : 'SKU_DISCOUNT',
    discountValueType: 'NOMINAL',
    discountType: 'IDR',
    discountValue: item.savingsRp,
    applicableSkus: [item.productId, item.sku],
    targetProductSku: item.productId,
    minPurchaseQty: item.isBundlingB2G1 ? 2 : 1,
    startDate: bundle.startDate,
    endDate: bundle.endDate,
    status: 'ACTIVE',
    isActive: true,
    description: `${bundle.styleLabel} via AI Promo Generator (${bundle.providerDisplayName}). Margin aman Rp ${item.marginRp.toLocaleString(
      'id-ID'
    )}/unit.`,
    approvedBy: 'AI Promo & Clearance Generator',
    authorizedBy: 'AI Promo & Clearance Generator',
  });

  return { campaign: newCampaign, promoCode: code };
}

/**
 * Prints ready-to-cut Shelf-Talker / Price Tag cards (A4 PDF grid or 58mm Thermal)
 * using an isolated hidden iframe (zero window.open popup blocking).
 */
export function printShelfTalkerCards(params: {
  items: GeneratedPromoItemPlan[];
  bundle: GeneratedAiPromoBundle;
  storeName: string;
  mode: 'A4_PDF' | 'THERMAL_58';
}): void {
  const { items, bundle, storeName, mode } = params;
  if (!items.length || typeof document === 'undefined') return;

  const esc = (str: string) =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const isThermal = mode === 'THERMAL_58';

  const cardsHtml = items
    .map(
      (it) => `
      <div class="tag-card">
        <div class="tag-top">
          <span class="tag-headline">${esc(it.shelfHeadline)}</span>
          <span class="tag-badge">${esc(it.shelfBadge)}</span>
        </div>
        <div class="tag-body">
          <div class="tag-name">${esc(it.productName)}</div>
          <div class="tag-meta">${esc(it.variantUnit)} · SKU ${esc(it.sku)}</div>
          <div class="tag-price-row">
            <span class="tag-normal">Rp ${it.normalPrice.toLocaleString('id-ID')}</span>
            <span class="tag-save">Hemat Rp ${it.savingsRp.toLocaleString('id-ID')}</span>
          </div>
          <div class="tag-promo-price">Rp ${it.promoPrice.toLocaleString('id-ID')}</div>
          <div class="tag-mechanic">${esc(it.mechanicSummary)}</div>
        </div>
        <div class="tag-footer">
          <span>${esc(storeName)}</span>
          <span>Berlaku: ${esc(bundle.validityLabel)}</span>
        </div>
      </div>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Label Promo Rak — ${esc(storeName)}</title>
  <style>
    @page { margin: ${isThermal ? '2mm' : '10mm'}; ${isThermal ? 'size: 58mm auto;' : 'size: A4 portrait;'} }
    * { box-sizing: border-box; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
    body { margin: 0; padding: ${isThermal ? '2mm' : '4mm'}; background: #ffffff; color: #0f172a; }
    .grid {
      display: grid;
      grid-template-columns: ${isThermal ? '1fr' : 'repeat(2, 1fr)'};
      gap: ${isThermal ? '6mm' : '8mm'};
    }
    .tag-card {
      border: 2px solid #0f172a;
      border-radius: 6px;
      overflow: hidden;
      page-break-inside: avoid;
      background: #ffffff;
    }
    .tag-top {
      background: #0f172a;
      color: #ffffff;
      padding: ${isThermal ? '5px 7px' : '8px 12px'};
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
    }
    .tag-headline { font-weight: 800; font-size: ${isThermal ? '11px' : '13px'}; letter-spacing: 0.04em; text-transform: uppercase; }
    .tag-badge {
      background: #f59e0b;
      color: #0f172a;
      font-weight: 800;
      font-size: ${isThermal ? '10px' : '11px'};
      padding: 2px 6px;
      border-radius: 3px;
      white-space: nowrap;
    }
    .tag-body { padding: ${isThermal ? '7px' : '12px'}; }
    .tag-name { font-weight: 700; font-size: ${isThermal ? '12px' : '15px'}; line-height: 1.25; }
    .tag-meta { font-size: ${isThermal ? '9px' : '11px'}; color: #475569; margin-top: 2px; }
    .tag-price-row { display: flex; justify-content: space-between; align-items: baseline; margin-top: 8px; }
    .tag-normal { font-size: ${isThermal ? '11px' : '13px'}; color: #64748b; text-decoration: line-through; font-family: monospace; }
    .tag-save { font-size: ${isThermal ? '9px' : '11px'}; font-weight: 700; color: #b91c1c; }
    .tag-promo-price {
      font-size: ${isThermal ? '22px' : '30px'};
      font-weight: 900;
      color: #0f172a;
      font-family: monospace;
      letter-spacing: -0.02em;
      margin-top: 2px;
      line-height: 1.1;
    }
    .tag-mechanic { font-size: ${isThermal ? '10px' : '11px'}; font-weight: 600; color: #047857; margin-top: 6px; }
    .tag-footer {
      border-top: 1px dashed #cbd5e1;
      padding: ${isThermal ? '4px 7px' : '6px 12px'};
      display: flex;
      justify-content: space-between;
      font-size: ${isThermal ? '8px' : '10px'};
      color: #475569;
    }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1000);
    }
  }, 250);
}
