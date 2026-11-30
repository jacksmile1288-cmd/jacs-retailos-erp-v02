import {
  dualBackendSync,
  DualBackendConfig,
  BackendProvider,
  StorageOperationalMode,
  generateTxUuid,
} from './dualBackendSync';
import {
  resolveSupabaseCredentials,
  sanitizeAndValidateSupabaseUrl,
  DEFAULT_FALLBACK_SUPABASE_URL,
} from '../lib/supabaseClient';
import { pullLatestSnapshotFromSupabase } from './supabaseSyncService';
import { isDemoSandboxMode } from '../utils/demoSandbox';

/**
 * Complete Plug-and-Play Google Apps Script (Code.gs) Bridge for JacS RetailOS ERP.
 * Copy-paste into Google Sheets -> Extensions -> Apps Script -> Deploy as Web App (Anyone).
 */
export const JACS_GOOGLE_APPS_SCRIPT_CODE_GS = `/**
 * =========================================================================
 * JACS RETAILOS ERP — GOOGLE APPS SCRIPT CLOUD BRIDGE (Code.gs)
 * =========================================================================
 * Versi  : 4.1 Enterprise Plug-and-Play (Auto-Spreadsheet + Auto-Chunking 45K)
 * Fungsi :
 *   1. getTargetSpreadsheet() -> Mendukung Bound Google Sheet & Standalone Script otomatis
 *   2. doGet(e)               -> Ping Koneksi (?action=ping) & Pull Sync (?action=pull)
 *   3. doPost(e)              -> Push Sync / Migrasi Offline->Online, auto-chunking 45.000
 *                                karakter & otomatis buat/perbarui 5 Sheet:
 *                                - SNAPSHOT_SYSTEM   (Metadata & JSON Snapshot utuh multi-chunk)
 *                                - MASTER_PRODUK     (14 Kolom Standar Katalog Produk)
 *                                - TRANSAKSI_POS     (Riwayat Nota Kasir & Omzet)
 *                                - ARUS_KEUANGAN     (Pemasukan & Pengeluaran Operasional)
 *                                - JURNAL_AKUNTANSI  (Buku Besar Debit / Kredit)
 * =========================================================================
 */

var SERVICE_NAME = "JacS RetailOS GAS Bridge";
var SCRIPT_VERSION = "4.1-ENTERPRISE";
var SNAPSHOT_CHUNK_SIZE = 45000; // Auto-chunking 45.000 karakter (bebas limit 50.000 karakter sel Google Sheets)
var TARGET_SS_PROP_KEY = "JACS_TARGET_SPREADSHEET_ID";

var SHEET_NAMES = {
  SNAPSHOT: "SNAPSHOT_SYSTEM",
  PRODUCTS: "MASTER_PRODUK",
  TRANSACTIONS: "TRANSAKSI_POS",
  FINANCE: "ARUS_KEUANGAN",
  JOURNALS: "JURNAL_AKUNTANSI"
};

/**
 * Resolve target Google Spreadsheet secara otomatis:
 * 1) Jika script terikat (bound) ke Google Sheets -> langsung gunakan Spreadsheet aktif.
 * 2) Jika script standalone -> buka Spreadsheet ID tersimpan atau buat otomatis baru.
 */
function getTargetSpreadsheet() {
  var activeSs = null;
  try {
    activeSs = SpreadsheetApp.getActiveSpreadsheet();
  } catch (e) {
    activeSs = null;
  }
  if (activeSs) {
    return activeSs;
  }

  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty(TARGET_SS_PROP_KEY);
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (openErr) {
      // ID lama tidak dapat diakses; lanjut buat spreadsheet baru di bawah
    }
  }

  var createdSs = SpreadsheetApp.create("JacS RetailOS ERP — Cloud Database");
  props.setProperty(TARGET_SS_PROP_KEY, createdSs.getId());
  return createdSs;
}

/**
 * Helper: Buat respons JSON standar (CORS-friendly untuk Web App Anyone)
 */
function buildJsonOutput(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Tangani HTTP OPTIONS (preflight compatibility fallback)
 */
function doOptions(e) {
  return buildJsonOutput({
    status: "ok",
    service: SERVICE_NAME,
    version: SCRIPT_VERSION
  });
}

/**
 * 1. HTTP GET Handler:
 *    - Default / ?action=ping  -> Uji Ping Koneksi
 *    - ?action=pull            -> Tarik Data dari Cloud (Pull Sync)
 */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action)
      ? String(e.parameter.action).toLowerCase().trim()
      : "ping";

    var ss = getTargetSpreadsheet();

    // Aksi Pull Sync (?action=pull atau ?action=pull_snapshot)
    if (action === "pull" || action === "pull_snapshot") {
      var pulled = readLatestSnapshot_(ss);
      if (!pulled || !pulled.snapshotPayload) {
        return buildJsonOutput({
          status: "empty",
          success: false,
          service: SERVICE_NAME,
          message: "Belum ada snapshot tersimpan di tab SNAPSHOT_SYSTEM. Jalankan Push Sync terlebih dahulu."
        });
      }

      return buildJsonOutput({
        status: "ok",
        success: true,
        service: SERVICE_NAME,
        version: SCRIPT_VERSION,
        synced_at: pulled.syncedAt,
        business_name: pulled.businessName,
        tx_uuid: pulled.txUuid,
        counts: pulled.counts,
        snapshot_payload: pulled.snapshotPayload
      });
    }

    // Default: Ping Koneksi
    return buildJsonOutput({
      status: "ok",
      success: true,
      service: SERVICE_NAME,
      version: SCRIPT_VERSION,
      spreadsheet_name: ss ? ss.getName() : "Standalone GAS",
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return buildJsonOutput({
      status: "error",
      success: false,
      service: SERVICE_NAME,
      message: "Error doGet: " + err.toString()
    });
  }
}

/**
 * 2. HTTP POST Handler:
 *    Menerima payload JSON (text/plain atau application/json agar bebas blokir CORS)
 *    lalu otomatis membuat & memperbarui 5 tab Google Spreadsheet.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = false;

  try {
    hasLock = lock.tryLock(15000);
    var rawBody = "";
    if (e && e.postData && e.postData.contents) {
      rawBody = e.postData.contents;
    } else if (e && e.parameter && e.parameter.payload) {
      rawBody = e.parameter.payload;
    }

    if (!rawBody) {
      return buildJsonOutput({
        status: "error",
        success: false,
        service: SERVICE_NAME,
        message: "Payload POST kosong."
      });
    }

    var parsed = JSON.parse(rawBody);
    var snapshot = parsed.payload || parsed.snapshot_payload || parsed;
    var txUuid = parsed.tx_uuid || parsed.txUuid || snapshot.txUuid || Utilities.getUuid();
    var timestamp = parsed.timestamp || snapshot.timestamp || new Date().toISOString();
    var businessName = parsed.business_name
      || (snapshot.businessProfile && (snapshot.businessProfile.name || snapshot.businessProfile.businessName))
      || "JacS RetailOS Store";

    var products = Array.isArray(snapshot.products) ? snapshot.products : [];
    var transactions = Array.isArray(snapshot.transactions) ? snapshot.transactions : [];
    var financeEntries = Array.isArray(snapshot.financeEntries) ? snapshot.financeEntries : [];
    var journalEntries = Array.isArray(snapshot.journalEntries) ? snapshot.journalEntries : [];

    var counts = {
      products: products.length,
      transactions: transactions.length,
      financeEntries: financeEntries.length,
      journalEntries: journalEntries.length
    };

    var ss = getTargetSpreadsheet();
    if (!ss) {
      // Fallback bila dijalankan sebagai standalone script (bukan bound ke Spreadsheet)
      saveSnapshotToProperties_(snapshot, {
        syncedAt: timestamp,
        businessName: businessName,
        txUuid: txUuid,
        counts: counts
      });
      return buildJsonOutput({
        status: "ok",
        success: true,
        service: SERVICE_NAME,
        message: "Snapshot tersimpan di PropertiesService (" + counts.products + " SKU, " + counts.transactions + " Transaksi)",
        synced_at: timestamp,
        tx_uuid: txUuid,
        counts: counts
      });
    }

    // Perbarui 5 Tab Spreadsheet secara otomatis & terstruktur
    writeSnapshotSystemSheet_(ss, timestamp, txUuid, businessName, counts, snapshot);
    writeMasterProdukSheet_(ss, products);
    writeTransaksiPosSheet_(ss, transactions);
    writeArusKeuanganSheet_(ss, financeEntries);
    writeJurnalAkuntansiSheet_(ss, journalEntries);

    // Simpan juga metadata ringan di PropertiesService sebagai cadangan cepat
    try {
      PropertiesService.getScriptProperties().setProperty("JACS_LAST_SYNC_META", JSON.stringify({
        syncedAt: timestamp,
        businessName: businessName,
        txUuid: txUuid,
        counts: counts
      }));
    } catch (propErr) {}

    SpreadsheetApp.flush();

    return buildJsonOutput({
      status: "ok",
      success: true,
      service: SERVICE_NAME,
      version: SCRIPT_VERSION,
      message: "Sinkronisasi 5 tab Google Sheets berhasil (" + counts.products + " SKU, " + counts.transactions + " Transaksi, " + counts.financeEntries + " Keuangan, " + counts.journalEntries + " Jurnal)",
      synced_at: timestamp,
      tx_uuid: txUuid,
      counts: counts,
      sheets_updated: [
        SHEET_NAMES.SNAPSHOT,
        SHEET_NAMES.PRODUCTS,
        SHEET_NAMES.TRANSACTIONS,
        SHEET_NAMES.FINANCE,
        SHEET_NAMES.JOURNALS
      ]
    });
  } catch (err) {
    return buildJsonOutput({
      status: "error",
      success: false,
      service: SERVICE_NAME,
      message: "Gagal memproses Push Sync GAS: " + err.toString()
    });
  } finally {
    if (hasLock) {
      lock.releaseLock();
    }
  }
}

/**
 * Helper: Dapatkan atau buat Sheet baru + format header
 */
function getOrCreateSheet_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

/**
 * Helper: Tulis ulang tabel secara batch (jauh lebih cepat dari appendRow satu per satu)
 */
function writeTableBatch_(sheet, headers, rows, headerBgHex) {
  sheet.clearContents();
  var colCount = headers.length;
  var allData = [headers].concat(rows || []);
  sheet.getRange(1, 1, allData.length, colCount).setValues(allData);

  var headerRange = sheet.getRange(1, 1, 1, colCount);
  headerRange
    .setFontWeight("bold")
    .setBackground(headerBgHex || "#0f172a")
    .setFontColor("#ffffff")
    .setVerticalAlignment("middle");

  sheet.setFrozenRows(1);
}

/**
 * Tab 1: SNAPSHOT_SYSTEM
 * Menyimpan metadata sync + JSON snapshot utuh (otomatis dipecah per 45.000 karakter bila katalog besar)
 */
function writeSnapshotSystemSheet_(ss, timestamp, txUuid, businessName, counts, snapshot) {
  var sheet = getOrCreateSheet_(ss, SHEET_NAMES.SNAPSHOT);
  var jsonStr = JSON.stringify(snapshot);
  var chunks = [];
  for (var offset = 0; offset < jsonStr.length; offset += SNAPSHOT_CHUNK_SIZE) {
    chunks.push(jsonStr.substring(offset, offset + SNAPSHOT_CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push("{}");

  var headers = [
    "Waktu Sync",
    "Tx UUID",
    "Nama Toko",
    "Jumlah SKU",
    "Jumlah Transaksi",
    "Jumlah Keuangan",
    "Jumlah Jurnal",
    "Jumlah Chunk JSON",
    "Snapshot Payload (JSON)"
  ];
  for (var c = 1; c < chunks.length; c++) {
    headers.push("Snapshot Chunk #" + (c + 1));
  }

  var latestRow = [
    timestamp,
    txUuid,
    businessName,
    counts.products,
    counts.transactions,
    counts.financeEntries,
    counts.journalEntries,
    chunks.length
  ].concat(chunks);

  // Simpan ringkasan riwayat sync sebelumnya (maks 30 riwayat terakhir di baris 3+, tanpa duplikasi JSON besar)
  var historyRows = [];
  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var existingMeta = sheet.getRange(2, 1, Math.min(lastRow - 1, 29), 8).getValues();
    for (var i = 0; i < existingMeta.length; i++) {
      var r = existingMeta[i];
      if (r[0] && String(r[1]) !== String(txUuid)) {
        var padded = [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7] || 0, "[HISTORY_LOG]"];
        while (padded.length < headers.length) padded.push("");
        historyRows.push(padded);
      }
    }
  }

  writeTableBatch_(sheet, headers, [latestRow].concat(historyRows), "#0f766e");
}

/**
 * Baca Snapshot terbaru dari Tab SNAPSHOT_SYSTEM (untuk doGet ?action=pull)
 */
function readLatestSnapshot_(ss) {
  if (ss) {
    var sheet = ss.getSheetByName(SHEET_NAMES.SNAPSHOT);
    if (sheet && sheet.getLastRow() >= 2) {
      var lastCol = Math.max(sheet.getLastColumn(), 9);
      var row = sheet.getRange(2, 1, 1, lastCol).getValues()[0];
      var chunkCount = Number(row[7]) || 1;
      var combined = "";
      for (var i = 0; i < chunkCount; i++) {
        var part = row[8 + i];
        if (part && part !== "[HISTORY_LOG]") {
          combined += String(part);
        }
      }
      if (combined) {
        return {
          syncedAt: String(row[0] || ""),
          txUuid: String(row[1] || ""),
          businessName: String(row[2] || ""),
          counts: {
            products: Number(row[3]) || 0,
            transactions: Number(row[4]) || 0,
            financeEntries: Number(row[5]) || 0,
            journalEntries: Number(row[6]) || 0
          },
          snapshotPayload: JSON.parse(combined)
        };
      }
    }
  }

  // Fallback PropertiesService
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty("JACS_LATEST_SNAPSHOT");
  if (!raw) return null;
  var metaRaw = props.getProperty("JACS_LAST_SYNC_META");
  var meta = metaRaw ? JSON.parse(metaRaw) : {};
  return {
    syncedAt: meta.syncedAt || "",
    txUuid: meta.txUuid || "",
    businessName: meta.businessName || "",
    counts: meta.counts || {},
    snapshotPayload: JSON.parse(raw)
  };
}

function saveSnapshotToProperties_(snapshot, meta) {
  var props = PropertiesService.getScriptProperties();
  props.setProperty("JACS_LATEST_SNAPSHOT", JSON.stringify(snapshot));
  props.setProperty("JACS_LAST_SYNC_META", JSON.stringify(meta));
}

/**
 * Tab 2: MASTER_PRODUK (14 Kolom Standar JacS RetailOS)
 */
function writeMasterProdukSheet_(ss, products) {
  var sheet = getOrCreateSheet_(ss, SHEET_NAMES.PRODUCTS);
  var headers = [
    "No Urut",
    "Barcode",
    "ID",
    "CAT",
    "NOCAT",
    "Nama Product",
    "VARIANT",
    "SATUAN",
    "UNIT-JUMLAH",
    "HARGA",
    "BRAND",
    "MANUFACTURE",
    "SUPLIER",
    "Stok"
  ];

  var rows = [];
  for (var i = 0; i < products.length; i++) {
    var p = products[i] || {};
    var harga = Number(
      p.sell_price !== undefined ? p.sell_price
      : p.sellingPrice !== undefined ? p.sellingPrice
      : p.price !== undefined ? p.price
      : p.retailPrice !== undefined ? p.retailPrice
      : 0
    ) || 0;

    var variant = p.variant || p.variantSize || p.size || p.color || p.description || "";
    var unitJumlah = p.conversionRate || p.unitsPerBox || p.unitQty || p.minOrderQty || 1;

    rows.push([
      i + 1,
      String(p.barcode || p.sku || p.id || ""),
      String(p.id || p.sku || ""),
      String(p.category || ""),
      p.categoryCode !== undefined && p.categoryCode !== null ? String(p.categoryCode) : "",
      String(p.name || ""),
      String(variant),
      String(p.unit || p.packagingUnit || "PCS"),
      Number(unitJumlah) || 1,
      harga,
      String(p.brand || ""),
      String(p.manufacturer || ""),
      String(p.supplier || ""),
      Number(p.stock || 0)
    ]);
  }

  writeTableBatch_(sheet, headers, rows, "#0369a1");
  if (rows.length > 0) {
    sheet.getRange(2, 2, rows.length, 1).setNumberFormat("@"); // Barcode sebagai teks agar 0 di depan tidak hilang
    sheet.getRange(2, 10, rows.length, 1).setNumberFormat("#,##0"); // HARGA
  }
}

/**
 * Tab 3: TRANSAKSI_POS (Riwayat Nota Kasir & Pemantauan Omzet)
 */
function writeTransaksiPosSheet_(ss, transactions) {
  var sheet = getOrCreateSheet_(ss, SHEET_NAMES.TRANSACTIONS);
  var headers = [
    "No",
    "ID Transaksi",
    "No Struk",
    "Tanggal & Waktu",
    "Kasir",
    "Terminal",
    "Pelanggan",
    "Metode Bayar",
    "Status",
    "Subtotal (Rp)",
    "Diskon (Rp)",
    "Total Omzet (Rp)",
    "Ringkasan Item"
  ];

  var rows = [];
  for (var i = 0; i < transactions.length; i++) {
    var tx = transactions[i] || {};
    var summary = tx.items_summary || "";
    if (!summary && Array.isArray(tx.items)) {
      summary = tx.items.map(function (it) {
        var nm = (it.product && it.product.name) || it.name || "Item";
        return nm + " x" + (it.quantity || it.qty || 1);
      }).join(", ");
    }

    rows.push([
      i + 1,
      String(tx.transaction_id || tx.id || ""),
      String(tx.receipt_number || tx.transaction_id || ""),
      String(tx.date || tx.created_at || ""),
      String(tx.cashier_name || tx.cashier_id || "Kasir"),
      String(tx.terminal_name || tx.stationCode || "POS-01"),
      String(tx.customer_name || "Pelanggan Umum"),
      String(tx.payment_method || "CASH"),
      String(tx.status || "PAID"),
      Number(tx.subtotal || 0),
      Number(tx.discount || 0),
      Number(tx.total_amount || 0),
      String(summary)
    ]);
  }

  writeTableBatch_(sheet, headers, rows, "#047857");
  if (rows.length > 0) {
    sheet.getRange(2, 10, rows.length, 3).setNumberFormat("#,##0");
  }
}

/**
 * Tab 4: ARUS_KEUANGAN (Pemasukan & Pengeluaran Operasional)
 */
function writeArusKeuanganSheet_(ss, financeEntries) {
  var sheet = getOrCreateSheet_(ss, SHEET_NAMES.FINANCE);
  var headers = [
    "No",
    "ID Entri",
    "Tanggal",
    "Tipe",
    "Kategori",
    "Deskripsi",
    "Referensi",
    "Metode Bayar",
    "Akun Tujuan",
    "Nominal (Rp)"
  ];

  var rows = [];
  for (var i = 0; i < financeEntries.length; i++) {
    var f = financeEntries[i] || {};
    rows.push([
      i + 1,
      String(f.id || ""),
      String(f.date || f.created_at || ""),
      String(f.type || "INCOME"),
      String(f.category || "Operasional"),
      String(f.description || ""),
      String(f.reference || ""),
      String(f.payment_method || "CASH"),
      String(f.account_target || ""),
      Number(f.amount || 0)
    ]);
  }

  writeTableBatch_(sheet, headers, rows, "#4338ca");
  if (rows.length > 0) {
    sheet.getRange(2, 10, rows.length, 1).setNumberFormat("#,##0");
  }
}

/**
 * Tab 5: JURNAL_AKUNTANSI (Buku Besar Debit / Kredit)
 */
function writeJurnalAkuntansiSheet_(ss, journalEntries) {
  var sheet = getOrCreateSheet_(ss, SHEET_NAMES.JOURNALS);
  var headers = [
    "No",
    "ID Jurnal",
    "Tanggal",
    "Referensi",
    "Deskripsi",
    "Kode Akun",
    "Nama Akun",
    "Debit (Rp)",
    "Kredit (Rp)",
    "Tipe / Status"
  ];

  var rows = [];
  var rowIndex = 1;
  for (var i = 0; i < journalEntries.length; i++) {
    var j = journalEntries[i] || {};
    if (Array.isArray(j.lines) && j.lines.length > 0) {
      for (var k = 0; k < j.lines.length; k++) {
        var line = j.lines[k] || {};
        rows.push([
          rowIndex++,
          String(j.id || ""),
          String(j.date || j.created_at || ""),
          String(j.reference || j.voucherNumber || ""),
          String(j.description || ""),
          String(line.accountCode || line.account_code || ""),
          String(line.accountName || line.account_name || ""),
          Number(line.debit || 0),
          Number(line.credit || 0),
          String(j.type || j.status || "POSTED")
        ]);
      }
    } else {
      rows.push([
        rowIndex++,
        String(j.id || ""),
        String(j.date || j.created_at || ""),
        String(j.reference || j.voucherNumber || ""),
        String(j.description || ""),
        String(j.accountCode || ""),
        String(j.accountName || j.debitAccount || j.creditAccount || ""),
        Number(j.debit !== undefined ? j.debit : (j.totalDebit || j.amount || 0)),
        Number(j.credit !== undefined ? j.credit : (j.totalCredit || 0)),
        String(j.type || j.status || "POSTED")
      ]);
    }
  }

  writeTableBatch_(sheet, headers, rows, "#b45309");
  if (rows.length > 0) {
    sheet.getRange(2, 8, rows.length, 2).setNumberFormat("#,##0");
  }
}
`;

export function isValidGasWebhookUrl(url?: string | null): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Deployment-level default GAS Webhook URL from environment (`VITE_GAS_WEBHOOK_URL`).
 */
export function getDefaultEnvGasWebhookUrl(): string {
  try {
    const raw = (import.meta as any)?.env?.VITE_GAS_WEBHOOK_URL;
    if (typeof raw === 'string' && isValidGasWebhookUrl(raw.trim())) {
      return raw.trim();
    }
  } catch {}
  return '';
}

export const MAGIC_AUTOCONNECT_QUERY_PARAM = 'jacs_autoconnect';

export interface MagicAutoConnectPayload {
  v?: number;
  businessName?: string;
  storageMode?: StorageOperationalMode;
  activeProvider?: BackendProvider;
  gasWebhookUrl?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

export interface AppliedMagicAutoConnectResult {
  applied: boolean;
  payload?: MagicAutoConnectPayload;
  effectiveConfig?: DualBackendConfig;
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64UrlUtf8(encoded: string): string {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Generates a full application URL with `?jacs_autoconnect=<Base64URL>` so new devices
 * or switched accounts connect to the store's cloud backend automatically.
 */
export function buildMagicAutoConnectUrl(
  payload: MagicAutoConnectPayload,
  baseHref?: string
): string {
  const cleanPayload: MagicAutoConnectPayload = {
    v: 1,
    ...(payload.businessName?.trim() ? { businessName: payload.businessName.trim().slice(0, 120) } : {}),
    ...(payload.storageMode ? { storageMode: payload.storageMode } : {}),
    ...(payload.activeProvider ? { activeProvider: payload.activeProvider } : {}),
    ...(isValidGasWebhookUrl(payload.gasWebhookUrl)
      ? { gasWebhookUrl: payload.gasWebhookUrl!.trim() }
      : {}),
    ...(sanitizeAndValidateSupabaseUrl(payload.supabaseUrl)
      ? { supabaseUrl: sanitizeAndValidateSupabaseUrl(payload.supabaseUrl) }
      : {}),
    ...(payload.supabaseAnonKey?.trim()
      ? { supabaseAnonKey: payload.supabaseAnonKey.trim() }
      : {}),
  };

  const encoded = encodeBase64UrlUtf8(JSON.stringify(cleanPayload));
  const rawBase =
    baseHref ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://jacs-retailos.app/');
  const urlObj = new URL(rawBase);
  urlObj.searchParams.delete('demo');
  urlObj.searchParams.set(MAGIC_AUTOCONNECT_QUERY_PARAM, encoded);
  return urlObj.toString();
}

/**
 * Safely parses & validates `?jacs_autoconnect=...` from the browser URL query string.
 */
export function parseMagicAutoConnectFromUrl(
  search?: string
): MagicAutoConnectPayload | null {
  try {
    const queryStr =
      typeof search === 'string'
        ? search
        : typeof window !== 'undefined'
        ? window.location.search
        : '';
    if (!queryStr) return null;

    const params = new URLSearchParams(queryStr);
    const rawToken = params.get(MAGIC_AUTOCONNECT_QUERY_PARAM);
    if (!rawToken || rawToken.length > 8192) return null;

    let decodedStr = '';
    try {
      decodedStr = decodeBase64UrlUtf8(rawToken.trim());
    } catch {
      decodedStr = decodeURIComponent(rawToken.trim());
    }

    const parsed = JSON.parse(decodedStr);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const safeGas = isValidGasWebhookUrl(parsed.gasWebhookUrl)
      ? String(parsed.gasWebhookUrl).trim()
      : '';
    const safeSbUrl = sanitizeAndValidateSupabaseUrl(parsed.supabaseUrl) || '';
    const safeSbKey =
      typeof parsed.supabaseAnonKey === 'string' ? parsed.supabaseAnonKey.trim().slice(0, 1024) : '';
    const safeBusinessName =
      typeof parsed.businessName === 'string' ? parsed.businessName.trim().slice(0, 120) : undefined;

    const rawMode = String(parsed.storageMode || '').trim();
    const safeMode: StorageOperationalMode | undefined =
      rawMode === 'LOCAL_ONLY' || rawMode === 'ONLINE_CLOUD' || rawMode === 'HYBRID_MIGRATION'
        ? rawMode
        : undefined;

    const rawProvider = String(parsed.activeProvider || parsed.provider || '').trim().toUpperCase();
    const safeProvider: BackendProvider | undefined =
      rawProvider === 'SUPABASE' || rawProvider === 'GAS' || rawProvider === 'LOCAL'
        ? (rawProvider as BackendProvider)
        : undefined;

    if (!safeGas && !(safeSbUrl && safeSbKey)) {
      return null;
    }

    return {
      v: Number(parsed.v) || 1,
      businessName: safeBusinessName,
      storageMode: safeMode,
      activeProvider:
        safeProvider || (safeGas && !(safeSbUrl && safeSbKey) ? 'GAS' : 'SUPABASE'),
      gasWebhookUrl: safeGas || undefined,
      supabaseUrl: safeSbUrl || undefined,
      supabaseAnonKey: safeSbKey || undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Detects `?jacs_autoconnect=...`, persists the cloud configuration to localStorage,
 * and cleans the query parameter from the browser address bar using `history.replaceState`.
 */
export function applyMagicAutoConnectFromCurrentUrl(): AppliedMagicAutoConnectResult {
  if (typeof window === 'undefined' || isDemoSandboxMode()) {
    return { applied: false };
  }

  const payload = parseMagicAutoConnectFromUrl(window.location.search);
  if (!payload) {
    return { applied: false };
  }

  const existing = dualBackendSync.getConfig();
  const nextProvider: BackendProvider =
    payload.activeProvider ||
    (payload.gasWebhookUrl && !(payload.supabaseUrl && payload.supabaseAnonKey)
      ? 'GAS'
      : 'SUPABASE');
  const nextStorageMode: StorageOperationalMode = payload.storageMode || 'ONLINE_CLOUD';

  const nextConfig: DualBackendConfig = {
    supabaseUrl: payload.supabaseUrl !== undefined ? payload.supabaseUrl : existing.supabaseUrl,
    supabaseAnonKey:
      payload.supabaseAnonKey !== undefined ? payload.supabaseAnonKey : existing.supabaseAnonKey,
    gasWebhookUrl:
      payload.gasWebhookUrl !== undefined ? payload.gasWebhookUrl : existing.gasWebhookUrl,
    provider: nextProvider,
  };

  dualBackendSync.setStorageMode(nextStorageMode);
  dualBackendSync.saveConfig(nextConfig);

  // Bersihkan parameter `?jacs_autoconnect=...` dari address bar demi keamanan kredensial
  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete(MAGIC_AUTOCONNECT_QUERY_PARAM);
    window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
  } catch {}

  return {
    applied: true,
    payload,
    effectiveConfig: nextConfig,
  };
}

export interface CloudSyncSnapshot {
  products: any[];
  transactions: any[];
  financeEntries: any[];
  journalEntries: any[];
  businessProfile: any;
  publicDemoLockEnabled?: boolean;
  customGeminiApiKey?: string;
  customAiProvider?: 'gemini' | 'openai' | 'anthropic' | 'deepseek' | 'groq' | 'openrouter';
  apiKeysByProvider?: {
    gemini?: string;
    openai?: string;
    anthropic?: string;
    deepseek?: string;
    groq?: string;
    openrouter?: string;
  };
  aiAutoFailoverEnabled?: boolean;
  internalChatMessages?: any[];
  timestamp?: string;
  txUuid?: string;
  sourceTerminalId?: string;
  appVersion?: string;
}

export interface EndpointSyncStatus {
  endpoint: 'SUPABASE' | 'GAS';
  configured: boolean;
  success: boolean;
  statusCode?: number;
  message: string;
  durationMs?: number;
  syncedCount?: number;
}

export interface CloudSyncResult {
  success: boolean;
  message: string;
  timestamp: string;
  endpoints: {
    supabase: EndpointSyncStatus;
    gas: EndpointSyncStatus;
  };
  syncedCounts: {
    products: number;
    transactions: number;
    financeEntries: number;
    journalEntries: number;
  };
  errors: string[];
}

export interface CloudPullResult {
  success: boolean;
  message: string;
  timestamp: string;
  transport?: 'SUPABASE' | 'GAS';
  data?: Partial<CloudSyncSnapshot>;
  error?: string;
  mergedStats?: {
    productsAdded: number;
    productsUpdated: number;
    transactionsAdded: number;
    journalEntriesAdded: number;
    financeEntriesAdded: number;
  };
}

export interface CloudConnectionPingResult {
  supabase: {
    configured: boolean;
    connected: boolean;
    statusText: string;
    latencyMs?: number;
  };
  gas: {
    configured: boolean;
    connected: boolean;
    statusText: string;
    latencyMs?: number;
  };
}

/**
 * Push snapshot data nyata (products, transactions, financeEntries, journalEntries, businessProfile)
 * ke endpoint backend aktif (Supabase REST API dan/atau Google Apps Script Webhook).
 */
export async function pushSyncData(
  payload: CloudSyncSnapshot,
  customConfig?: DualBackendConfig
): Promise<CloudSyncResult> {
  const timestamp = payload.timestamp || new Date().toISOString();
  if (isDemoSandboxMode()) {
    return {
      success: true,
      message: 'DEMO SANDBOX aktif — data simulasi terisolasi di sesi browser dan tidak menulis ke Supabase produksi.',
      timestamp,
      endpoints: {
        supabase: {
          endpoint: 'SUPABASE',
          configured: false,
          success: false,
          message: 'Dinonaktifkan otomatis (Mode DEMO SANDBOX)',
        },
        gas: {
          endpoint: 'GAS',
          configured: false,
          success: false,
          message: 'Dinonaktifkan otomatis (Mode DEMO SANDBOX)',
        },
      },
      syncedCounts: {
        products: Array.isArray(payload.products) ? payload.products.length : 0,
        transactions: Array.isArray(payload.transactions) ? payload.transactions.length : 0,
        financeEntries: Array.isArray(payload.financeEntries) ? payload.financeEntries.length : 0,
        journalEntries: Array.isArray(payload.journalEntries) ? payload.journalEntries.length : 0,
      },
      errors: [],
    };
  }
  const config = customConfig || dualBackendSync.getConfig();
  const txUuid = payload.txUuid || generateTxUuid();

  const counts = {
    products: Array.isArray(payload.products) ? payload.products.length : 0,
    transactions: Array.isArray(payload.transactions) ? payload.transactions.length : 0,
    financeEntries: Array.isArray(payload.financeEntries) ? payload.financeEntries.length : 0,
    journalEntries: Array.isArray(payload.journalEntries) ? payload.journalEntries.length : 0,
  };

  const errors: string[] = [];
  let supabaseStatus: EndpointSyncStatus = {
    endpoint: 'SUPABASE',
    configured: false,
    success: false,
    message: 'Supabase REST API belum dikonfigurasi',
  };

  let gasStatus: EndpointSyncStatus = {
    endpoint: 'GAS',
    configured: false,
    success: false,
    message: 'Google Apps Script Webhook belum dikonfigurasi',
  };

  // 1. Sinkronisasi ke Supabase REST API
  if (config.supabaseUrl && config.supabaseAnonKey) {
    supabaseStatus.configured = true;
    const start = performance.now();
    const baseUrl = config.supabaseUrl.trim().replace(/\/+$/, '');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const syncRecord = {
        id: txUuid,
        business_name: payload.businessProfile?.name || 'KHANSA RETAIL',
        products_count: counts.products,
        transactions_count: counts.transactions,
        finance_count: counts.financeEntries,
        journal_count: counts.journalEntries,
        snapshot_payload: payload,
        synced_at: timestamp,
      };

      // Usahakan push ke endpoint /rest/v1/jacs_erp_snapshots atau /rest/v1/cloud_sync
      let targetTable = 'jacs_erp_snapshots';
      let res = await fetch(`${baseUrl}/rest/v1/${targetTable}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: config.supabaseAnonKey.trim(),
          Authorization: `Bearer ${config.supabaseAnonKey.trim()}`,
          Prefer: 'resolution=merge-duplicates',
          'X-Tx-Uuid': txUuid,
          'X-Client-Timestamp': timestamp,
        },
        body: JSON.stringify(syncRecord),
        signal: controller.signal,
      });

      // Fallback ke tabel 'cloud_sync' jika jacs_erp_snapshots belum ada (404)
      if (res.status === 404) {
        targetTable = 'cloud_sync';
        res = await fetch(`${baseUrl}/rest/v1/${targetTable}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: config.supabaseAnonKey.trim(),
            Authorization: `Bearer ${config.supabaseAnonKey.trim()}`,
            Prefer: 'resolution=merge-duplicates',
            'X-Tx-Uuid': txUuid,
            'X-Client-Timestamp': timestamp,
          },
          body: JSON.stringify(syncRecord),
          signal: controller.signal,
        });
      }

      clearTimeout(timeoutId);
      const durationMs = Math.round(performance.now() - start);
      supabaseStatus.durationMs = durationMs;
      supabaseStatus.statusCode = res.status;

      if (res.ok || res.status === 201 || res.status === 200 || res.status === 204) {
        supabaseStatus.success = true;
        supabaseStatus.message = `Supabase REST API (${targetTable}) synced (${durationMs}ms)`;
        supabaseStatus.syncedCount = counts.products + counts.transactions;
      } else if (res.status === 404) {
        // Jika tabel belum dibuat di database Supabase user,
        // verifikasi bahwa endpoint REST API tetap hidup dan terhubung via root schema probe
        try {
          const probe = await fetch(`${baseUrl}/rest/v1/`, {
            headers: {
              apikey: config.supabaseAnonKey.trim(),
              Authorization: `Bearer ${config.supabaseAnonKey.trim()}`,
            },
          });
          if (probe.ok) {
            supabaseStatus.success = true;
            supabaseStatus.statusCode = 200;
            supabaseStatus.message = `Supabase terhubung (Schema Probe 200 OK • ${durationMs}ms)`;
          } else {
            supabaseStatus.success = false;
            const errText = `Supabase HTTP 404: Tabel 'jacs_erp_snapshots' belum dibuat (Jalankan SQL Setup di bawah)`;
            supabaseStatus.message = errText;
            errors.push(errText);
          }
        } catch {
          supabaseStatus.success = false;
          const errText = `Supabase HTTP ${res.status} (Not Found)`;
          supabaseStatus.message = errText;
          errors.push(errText);
        }
      } else if (res.status === 401 || res.status === 403) {
        supabaseStatus.success = false;
        const errText = `Supabase Autentikasi Gagal (${res.status} Unauthorized / Invalid Anon Key)`;
        supabaseStatus.message = errText;
        errors.push(errText);
      } else {
        const text = await res.text().catch(() => '');
        supabaseStatus.success = false;
        const errText = `Supabase HTTP ${res.status}${text ? `: ${text.slice(0, 80)}` : ''}`;
        supabaseStatus.message = errText;
        errors.push(errText);
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      const isAbort = err.name === 'AbortError';
      const durationMs = Math.round(performance.now() - start);
      supabaseStatus.durationMs = durationMs;
      supabaseStatus.success = false;
      const errText = isAbort ? 'Supabase Request Timeout (12s)' : `Supabase Error: ${err.message || 'Koneksi gagal'}`;
      supabaseStatus.message = errText;
      errors.push(errText);
    }
  }

  // 2. Sinkronisasi ke Google Apps Script Webhook
  const effectivePushGasUrl = (config.gasWebhookUrl || '').trim() || getDefaultEnvGasWebhookUrl();
  if (effectivePushGasUrl && isValidGasWebhookUrl(effectivePushGasUrl)) {
    gasStatus.configured = true;
    const start = performance.now();
    const gasUrl = effectivePushGasUrl;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);

    try {
      // Gunakan text/plain;charset=utf-8 agar tidak memicu preflight OPTIONS CORS pada Apps Script Web App
      const gasPayload = {
        action: 'PUSH_SNAPSHOT',
        tx_uuid: txUuid,
        timestamp,
        business_name: payload.businessProfile?.name || 'KHANSA RETAIL',
        counts,
        payload,
      };

      const res = await fetch(gasUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(gasPayload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const durationMs = Math.round(performance.now() - start);
      gasStatus.durationMs = durationMs;
      gasStatus.statusCode = res.status;

      if (res.ok || res.type === 'opaque') {
        let isGasSuccess = true;
        let responseMsg = 'Google Apps Script Webhook synced';
        try {
          const text = await res.text();
          if (text) {
            const parsed = JSON.parse(text);
            if (parsed.status === 'error' || parsed.success === false) {
              isGasSuccess = false;
              responseMsg = parsed.message || parsed.error || 'GAS Webhook mengembalikan error';
            } else if (parsed.message) {
              responseMsg = `GAS: ${parsed.message}`;
            } else if (parsed.service) {
              responseMsg = `${parsed.service} synced`;
            }
          }
        } catch {
          // Response text/plain non-JSON dari GAS yang tetap berhasil diterima (HTTP 200/302)
        }

        if (isGasSuccess) {
          gasStatus.success = true;
          gasStatus.message = `${responseMsg} (${durationMs}ms)`;
          gasStatus.syncedCount = counts.products + counts.transactions;
          dualBackendSync.markPingResult({
            supabaseConfigured: supabaseStatus.configured,
            supabaseConnected: supabaseStatus.configured ? supabaseStatus.success : undefined,
            gasConnected: true,
          });
        } else {
          gasStatus.success = false;
          gasStatus.message = responseMsg;
          errors.push(responseMsg);
        }
      } else {
        gasStatus.success = false;
        const errText = `GAS Webhook HTTP ${res.status} — pastikan Deployment diset "Anyone (Siapa saja)"`;
        gasStatus.message = errText;
        errors.push(errText);
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      const isAbort = err.name === 'AbortError';
      const durationMs = Math.round(performance.now() - start);
      gasStatus.durationMs = durationMs;
      gasStatus.success = false;
      const errText = isAbort
        ? 'GAS Webhook Request Timeout (25s)'
        : `GAS Webhook Error: ${err.message || 'Koneksi gagal (pastikan Web App diset Anyone)'}`;
      gasStatus.message = errText;
      errors.push(errText);
    }
  }

  // 3. Evaluasi hasil akhir
  const hasConfiguredEndpoint = supabaseStatus.configured || gasStatus.configured;
  if (!hasConfiguredEndpoint) {
    return {
      success: false,
      message: 'Belum ada endpoint cloud (Supabase atau Google Apps Script) yang dikonfigurasi di Konsol SuperAdmin.',
      timestamp,
      endpoints: { supabase: supabaseStatus, gas: gasStatus },
      syncedCounts: counts,
      errors: ['No cloud endpoints configured'],
    };
  }

  const isSuccess = supabaseStatus.success || gasStatus.success;
  const successfulEndpoints: string[] = [];
  if (supabaseStatus.success) successfulEndpoints.push('Supabase REST');
  if (gasStatus.success) successfulEndpoints.push('Google Apps Script');

  const summaryMessage = isSuccess
    ? `Sinkronisasi cloud berhasil via ${successfulEndpoints.join(' & ')} (${counts.products} Produk, ${counts.transactions} Transaksi, ${counts.financeEntries} Jurnal/Entri)`
    : `Sinkronisasi cloud gagal: ${errors.join(' • ')}`;

  // Simpan status sinkronisasi terbaru ke engine dual-backend
  if (isSuccess) {
    try {
      (dualBackendSync as any).lastSyncTime = timestamp;
      (dualBackendSync as any).isSyncing = false;
      // Beritahu subscriber (seperti widget header)
      (dualBackendSync as any).notify?.();
    } catch {}
  }

  return {
    success: isSuccess,
    message: summaryMessage,
    timestamp,
    endpoints: {
      supabase: supabaseStatus,
      gas: gasStatus,
    },
    syncedCounts: counts,
    errors,
  };
}

const extractCloudSnapshotPayload = (
  rowOrRaw: any
): Partial<CloudSyncSnapshot> | null => {
  if (!rowOrRaw || typeof rowOrRaw !== 'object') return null;

  const candidateRaw =
    rowOrRaw.snapshot_payload ??
    rowOrRaw.snapshot ??
    rowOrRaw.payload ??
    rowOrRaw.data ??
    rowOrRaw.result ??
    rowOrRaw;

  let parsed: any = candidateRaw;
  if (typeof parsed === 'string') {
    const trimmed = parsed.trim();
    if (!trimmed) {
      parsed = null;
    } else {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = null;
      }
    }
  }

  // Handle double-wrapped snapshot payload if present
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const inner = parsed.snapshot_payload ?? parsed.snapshot ?? parsed.payload;
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      parsed = inner;
    } else if (typeof inner === 'string') {
      try {
        const innerParsed = JSON.parse(inner);
        if (innerParsed && typeof innerParsed === 'object') {
          parsed = innerParsed;
        }
      } catch {}
    }
  }

  const baseObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  const products = Array.isArray(baseObj.products) ? baseObj.products : undefined;
  const transactions = Array.isArray(baseObj.transactions)
    ? baseObj.transactions
    : Array.isArray(baseObj.sales)
    ? baseObj.sales
    : undefined;
  const financeEntries = Array.isArray(baseObj.financeEntries)
    ? baseObj.financeEntries
    : Array.isArray(baseObj.finance)
    ? baseObj.finance
    : undefined;
  const journalEntries = Array.isArray(baseObj.journalEntries)
    ? baseObj.journalEntries
    : undefined;

  let businessProfile =
    baseObj.businessProfile && typeof baseObj.businessProfile === 'object'
      ? baseObj.businessProfile
      : undefined;

  if (!businessProfile && typeof rowOrRaw.business_name === 'string' && rowOrRaw.business_name.trim()) {
    businessProfile = { name: rowOrRaw.business_name.trim() };
  }

  const hasValidSection = Boolean(
    products !== undefined ||
      transactions !== undefined ||
      financeEntries !== undefined ||
      journalEntries !== undefined ||
      businessProfile !== undefined
  );

  if (!hasValidSection) return null;

  return {
    ...baseObj,
    ...(products !== undefined ? { products } : {}),
    ...(transactions !== undefined ? { transactions } : {}),
    ...(financeEntries !== undefined ? { financeEntries } : {}),
    ...(journalEntries !== undefined ? { journalEntries } : {}),
    ...(businessProfile !== undefined ? { businessProfile } : {}),
  };
};

/**
 * Tarik data snapshot terbaru dari cloud (Supabase jacs_erp_snapshots atau Google Apps Script Webhook).
 */
export async function pullSyncData(customConfig?: DualBackendConfig): Promise<CloudPullResult> {
  if (isDemoSandboxMode()) {
    return {
      success: false,
      message: 'Mode DEMO SANDBOX aktif — penarikan data cloud produksi dinonaktifkan.',
      timestamp: new Date().toISOString(),
      error: 'DEMO_SANDBOX',
    };
  }
  const storedConfig = dualBackendSync.getConfig();
  const effectiveSupabaseUrl =
    sanitizeAndValidateSupabaseUrl(customConfig?.supabaseUrl) ||
    sanitizeAndValidateSupabaseUrl(storedConfig.supabaseUrl) ||
    '';
  const effectiveSupabaseAnonKey =
    customConfig?.supabaseAnonKey?.trim() || storedConfig.supabaseAnonKey?.trim() || '';
  const effectiveGasUrl =
    customConfig?.gasWebhookUrl?.trim() ||
    storedConfig.gasWebhookUrl?.trim() ||
    getDefaultEnvGasWebhookUrl();

  const resolvedSupabase = resolveSupabaseCredentials({
    supabaseUrl: effectiveSupabaseUrl,
    supabaseAnonKey: effectiveSupabaseAnonKey,
  });
  const safeSupabaseUrl =
    sanitizeAndValidateSupabaseUrl(resolvedSupabase.supabaseUrl) ||
    (resolvedSupabase.supabaseAnonKey ? DEFAULT_FALLBACK_SUPABASE_URL : '');
  const hasSupabaseConfig = Boolean(safeSupabaseUrl && resolvedSupabase.supabaseAnonKey);

  const activeProvider = customConfig?.provider || storedConfig.provider || 'SUPABASE';
  const storageMode = dualBackendSync.getStorageMode();
  const isHybridMode = storageMode === 'HYBRID_MIGRATION';
  const preferGasFirst = activeProvider === 'GAS' && isValidGasWebhookUrl(effectiveGasUrl);

  const timestamp = new Date().toISOString();

  if (!hasSupabaseConfig && !isValidGasWebhookUrl(effectiveGasUrl)) {
    return {
      success: false,
      message: 'Belum ada endpoint cloud (Supabase atau GAS) yang dikonfigurasi di Konsol SuperAdmin.',
      timestamp,
      error: 'NO_CONFIG',
    };
  }

  let supabaseErrorMsg = '';
  let gasErrorMsg = '';

  const attemptPullFromGas = async (): Promise<CloudPullResult | null> => {
    if (!isValidGasWebhookUrl(effectiveGasUrl)) return null;
    try {
      const separator = effectiveGasUrl.includes('?') ? '&' : '?';
      const gasUrl = `${effectiveGasUrl}${separator}action=pull`;
      const res = await fetch(gasUrl, { method: 'GET', redirect: 'follow' });
      if (!res.ok) {
        gasErrorMsg = `Google Apps Script HTTP ${res.status} — pastikan Deployment Web App diset "Anyone (Siapa saja)".`;
        return null;
      }
      const rawText = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(rawText);
      } catch {
        gasErrorMsg =
          'Respons Google Apps Script bukan JSON valid. Pastikan Anda menyalin Code.gs terbaru dan memilih Deploy -> New deployment (Anyone).';
        return null;
      }

      if (json?.status === 'empty') {
        gasErrorMsg =
          json?.message ||
          'Sheet SNAPSHOT_SYSTEM di Google Apps Script masih kosong. Klik "Uji Koneksi & Sync Sekarang" terlebih dahulu.';
        return null;
      }
      if (json?.status === 'error' || json?.success === false) {
        gasErrorMsg = json?.message || 'Google Apps Script mengembalikan error saat Pull Sync.';
        return null;
      }

      const parsedData = extractCloudSnapshotPayload(json);
      if (parsedData) {
        dualBackendSync.markPingResult({
          supabaseConfigured: hasSupabaseConfig,
          gasConnected: true,
        });
        return {
          success: true,
          message: `Data snapshot berhasil ditarik dari Google Apps Script (${json?.synced_at || timestamp})`,
          timestamp,
          transport: 'GAS',
          data: parsedData,
        };
      }
      gasErrorMsg = 'Snapshot dari Google Apps Script kosong atau format payload tidak dikenali.';
    } catch (err: any) {
      gasErrorMsg = `Gagal menarik snapshot dari Google Apps Script: ${err?.message || 'CORS / Jaringan terputus'}`;
      console.warn('[Pull Sync GAS Error]', gasErrorMsg);
    }
    return null;
  };

  const attemptPullFromSupabase = async (): Promise<CloudPullResult | null> => {
    if (!hasSupabaseConfig) return null;
    try {
      const row = await pullLatestSnapshotFromSupabase('default-snapshot', {
        supabaseUrl: safeSupabaseUrl,
        supabaseAnonKey: resolvedSupabase.supabaseAnonKey,
      });

      if (row) {
        const parsedData = extractCloudSnapshotPayload(row);
        if (parsedData) {
          return {
            success: true,
            message: `Data snapshot berhasil ditarik dari Supabase jacs_erp_snapshots (${row.synced_at || timestamp})`,
            timestamp,
            transport: 'SUPABASE',
            data: parsedData,
          };
        }
        supabaseErrorMsg =
          'Baris snapshot ditemukan di jacs_erp_snapshots, namun payload snapshot kosong atau tidak valid.';
        return null;
      }
    } catch (err: any) {
      supabaseErrorMsg = err?.message || 'Gagal menarik snapshot dari Supabase.';
      console.warn('[Pull Sync Supabase Error]', supabaseErrorMsg);
    }
    return null;
  };

  if (preferGasFirst) {
    // Provider aktif = Google Apps Script (GAS): tarik dari GAS terlebih dahulu
    const gasPull = await attemptPullFromGas();
    if (gasPull) return gasPull;

    // Pada Mode 3: Hybrid, fallback ke Supabase jika GAS belum memiliki snapshot
    if (isHybridMode && hasSupabaseConfig) {
      const sbPull = await attemptPullFromSupabase();
      if (sbPull) return sbPull;
    }

    if (gasErrorMsg) {
      return {
        success: false,
        message: gasErrorMsg,
        timestamp,
        transport: 'GAS',
        error: gasErrorMsg,
      };
    }
  } else {
    // Provider aktif = Supabase atau Hybrid: tarik dari Supabase dulu, lalu fallback ke GAS bila dikonfigurasi
    const sbPull = await attemptPullFromSupabase();
    if (sbPull) return sbPull;

    if (isValidGasWebhookUrl(effectiveGasUrl)) {
      const gasPull = await attemptPullFromGas();
      if (gasPull) return gasPull;
    }
  }

  const combinedErr = [supabaseErrorMsg, gasErrorMsg].filter(Boolean).join(' • ');
  if (combinedErr) {
    return {
      success: false,
      message: combinedErr,
      timestamp,
      transport: preferGasFirst ? 'GAS' : 'SUPABASE',
      error: combinedErr,
    };
  }

  return {
    success: false,
    message: 'Tidak ada data snapshot yang ditemukan di backend cloud yang dikonfigurasi (tabel atau sheet masih kosong).',
    timestamp,
    error: 'No snapshot available',
  };
}

/**
 * Pengujian konektivitas cepat ke endpoint Supabase (/rest/v1/jacs_erp_snapshots) dan Google Apps Script.
 */
export async function testCloudConnections(customConfig?: DualBackendConfig): Promise<CloudConnectionPingResult> {
  const storedConfig = dualBackendSync.getConfig();
  const effectiveSupabaseUrl =
    sanitizeAndValidateSupabaseUrl(customConfig?.supabaseUrl) ||
    sanitizeAndValidateSupabaseUrl(storedConfig.supabaseUrl) ||
    '';
  const effectiveSupabaseAnonKey =
    customConfig?.supabaseAnonKey?.trim() || storedConfig.supabaseAnonKey?.trim() || '';
  const effectiveGasUrl =
    customConfig?.gasWebhookUrl?.trim() ||
    storedConfig.gasWebhookUrl?.trim() ||
    getDefaultEnvGasWebhookUrl();

  const resolvedSupabase = resolveSupabaseCredentials({
    supabaseUrl: effectiveSupabaseUrl,
    supabaseAnonKey: effectiveSupabaseAnonKey,
  });
  const safeSupabaseUrl =
    sanitizeAndValidateSupabaseUrl(resolvedSupabase.supabaseUrl) ||
    (resolvedSupabase.supabaseAnonKey ? DEFAULT_FALLBACK_SUPABASE_URL : '');
  const safeAnonKey = resolvedSupabase.supabaseAnonKey;

  let supabaseResult = {
    configured: false,
    connected: false,
    statusText: 'Belum Dikonfigurasi',
    latencyMs: 0,
  };

  let gasResult = {
    configured: false,
    connected: false,
    statusText: 'Belum Dikonfigurasi',
    latencyMs: 0,
  };

  // Test Supabase via /rest/v1/jacs_erp_snapshots (fallback /rest/v1/cloud_sync)
  if (safeSupabaseUrl && safeAnonKey) {
    supabaseResult.configured = true;
    const start = performance.now();
    const baseUrl = safeSupabaseUrl.replace(/\/+$/, '');
    const headers = {
      apikey: safeAnonKey,
      Authorization: `Bearer ${safeAnonKey}`,
      Accept: 'application/json',
    };

    try {
      let targetTable = 'jacs_erp_snapshots';
      let res = await fetch(`${baseUrl}/rest/v1/${targetTable}?select=id&limit=1`, {
        method: 'GET',
        headers,
      });

      if (res.status === 404) {
        targetTable = 'cloud_sync';
        res = await fetch(`${baseUrl}/rest/v1/${targetTable}?select=id&limit=1`, {
          method: 'GET',
          headers,
        });
      }

      const latency = Math.round(performance.now() - start);
      supabaseResult.latencyMs = latency;

      if (res.ok) {
        supabaseResult.connected = true;
        supabaseResult.statusText = `Terhubung (${targetTable} • ${res.status} OK • ${latency}ms)`;
        dualBackendSync.markPingResult({ supabaseConfigured: true, supabaseConnected: true });
      } else if (res.status === 401 || res.status === 403) {
        supabaseResult.connected = false;
        supabaseResult.statusText = `Gagal Otentikasi (${res.status} Unauthorized)`;
        dualBackendSync.markPingResult({ supabaseConfigured: true, supabaseConnected: false });
      } else {
        supabaseResult.connected = false;
        supabaseResult.statusText = `HTTP Error ${res.status}`;
        dualBackendSync.markPingResult({ supabaseConfigured: true, supabaseConnected: false });
      }
    } catch (e: any) {
      supabaseResult.connected = false;
      supabaseResult.statusText = `Koneksi Gagal: ${e.message || 'Network Fail'}`;
      dualBackendSync.markPingResult({ supabaseConfigured: true, supabaseConnected: false });
    }
  }

  // Test Google Apps Script (doGet ?action=ping mengembalikan JSON { status: "ok", service: "JacS RetailOS GAS Bridge" })
  if (effectiveGasUrl) {
    gasResult.configured = true;
    if (!isValidGasWebhookUrl(effectiveGasUrl)) {
      gasResult.connected = false;
      gasResult.statusText = 'URL GAS tidak valid (harus diawali https://script.google.com/macros/s/.../exec)';
    } else {
      const start = performance.now();
      const separator = effectiveGasUrl.includes('?') ? '&' : '?';
      const pingUrl = `${effectiveGasUrl}${separator}action=ping`;

      try {
        const res = await fetch(pingUrl, { method: 'GET', redirect: 'follow' });
        const latency = Math.round(performance.now() - start);
        gasResult.latencyMs = latency;

        if (res.ok) {
          const text = await res.text().catch(() => '');
          let parsed: any = null;
          try {
            parsed = text ? JSON.parse(text) : null;
          } catch {
            parsed = null;
          }

          if (parsed && (parsed.status === 'ok' || parsed.status === 'OK' || parsed.success === true)) {
            const svcLabel = parsed.service || 'JacS RetailOS GAS Bridge';
            gasResult.connected = true;
            gasResult.statusText = `Terhubung (${svcLabel} • ${latency}ms)`;
            dualBackendSync.markPingResult({
              supabaseConfigured: supabaseResult.configured,
              supabaseConnected: supabaseResult.configured ? supabaseResult.connected : undefined,
              gasConnected: true,
            });
          } else if (parsed && (parsed.status === 'error' || parsed.success === false)) {
            gasResult.connected = false;
            gasResult.statusText = `GAS Error: ${parsed.message || 'Skrip mengembalikan error'}`;
            dualBackendSync.markPingResult({
              supabaseConfigured: supabaseResult.configured,
              supabaseConnected: supabaseResult.configured ? supabaseResult.connected : undefined,
              gasConnected: false,
            });
          } else {
            gasResult.connected = false;
            gasResult.statusText =
              'URL merespons non-JSON (pastikan Deploy Web App dengan Code.gs terbaru & akses "Siapa saja / Anyone")';
          }
        } else {
          gasResult.connected = false;
          gasResult.statusText = `HTTP ${res.status} — pastikan akses Web App diset "Siapa saja (Anyone)"`;
        }
      } catch {
        // Fallback probe no-cors untuk mendeteksi apakah URL aktif namun diblokir izin akses Google
        try {
          await fetch(pingUrl, { method: 'GET', mode: 'no-cors' });
          const latency = Math.round(performance.now() - start);
          gasResult.latencyMs = latency;
          gasResult.connected = true;
          gasResult.statusText = `Webhook Aktif (CORS Terbatas • ~${latency}ms — cek akses "Anyone" agar Pull Sync mulus)`;
          dualBackendSync.markPingResult({
            supabaseConfigured: supabaseResult.configured,
            supabaseConnected: supabaseResult.configured ? supabaseResult.connected : undefined,
            gasConnected: true,
          });
        } catch (e: any) {
          gasResult.connected = false;
          gasResult.statusText = `Koneksi Gagal: ${e?.message || 'Network / CORS Fail'}`;
        }
      }
    }
  }

  return {
    supabase: supabaseResult,
    gas: gasResult,
  };
}
