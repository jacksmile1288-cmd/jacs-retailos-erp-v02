/**
 * Centralized Environment Configuration & Security Redaction Utility
 * JacS RetailOS ERP — Separates env validation and secret boundary checks from UI components.
 *
 * Security notes:
 * - Client code ONLY reads public browser variables prefixed with VITE_ (VITE_SUPABASE_URL,
 *   VITE_SUPABASE_ANON_KEY, VITE_GAS_WEBHOOK_URL).
 * - SUPERADMIN_PIN is strictly server-side (process.env.SUPERADMIN_PIN) and is NEVER read,
 *   embedded, logged, or returned to the client.
 */

export interface ValidatedEnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  gasWebhookUrl: string;
  isSupabaseEnvConfigured: boolean;
  isGasEnvConfigured: boolean;
  superAdminPinBoundary: 'SERVER_ENV_ONLY';
  issues: string[];
}

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\uFEFF\u0000-\u001F\u007F]/g;

const SENSITIVE_KEY_RE =
  /(pin|passcode|password|passwd|secret|apikey|api_key|token|anonkey|anon_key|authorization|session_sig|signature|credential)/i;

const SENSITIVE_TEXT_PATTERNS: Array<{ re: RegExp; replacement: string }> = [
  { re: /(key|token|apikey|password|pin)=([^&\s"']+)/gi, replacement: '$1=[REDACTED]' },
  { re: /(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, replacement: '$1[REDACTED]' },
  { re: /AIza[0-9A-Za-z_-]{10,}/g, replacement: '[REDACTED_KEY]' },
  { re: /sk-[A-Za-z0-9_-]{10,}/g, replacement: '[REDACTED_KEY]' },
  { re: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{6,}/g, replacement: '[REDACTED_JWT]' },
  {
    re: /(PIN\s*(?:dimasukkan|entered|input|salah)?\s*[:=]\s*)([^\s,;|.]+)/gi,
    replacement: '$1[REDACTED]',
  },
];

export function stripInvisibleAndQuotes(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(INVISIBLE_CHARS_RE, '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

/**
 * Validates and normalizes public HTTP(S) URLs from env or runtime config.
 * Blocks javascript:, data:, file:, ftp:, and malformed hosts.
 */
export function validatePublicHttpUrl(
  raw: unknown,
  options?: { stripPathToOrigin?: boolean; requireHttpsInProd?: boolean }
): { valid: boolean; url: string; reason?: string } {
  const cleaned = stripInvisibleAndQuotes(raw).replace(/\s+/g, '');
  if (!cleaned) {
    return { valid: false, url: '', reason: 'URL kosong.' };
  }

  // Explicitly block dangerous schemes
  if (/^(javascript|data|vbscript|file|ftp):/i.test(cleaned)) {
    return { valid: false, url: '', reason: 'Skema URL tidak diizinkan (hanya http/https).' };
  }

  let candidate = cleaned;
  if (/^https?:\/\//i.test(candidate)) {
    candidate = candidate.replace(/^https?:\/\//i, (m) => m.toLowerCase());
  } else if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(candidate)) {
    candidate = `https://${candidate}`;
  } else {
    return { valid: false, url: '', reason: 'Format URL tidak valid.' };
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, url: '', reason: 'Protokol URL wajib http atau https.' };
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return { valid: false, url: '', reason: 'Hostname URL tidak valid.' };
    }
    if (
      options?.requireHttpsInProd &&
      parsed.protocol !== 'https:' &&
      parsed.hostname !== 'localhost' &&
      parsed.hostname !== '127.0.0.1'
    ) {
      return { valid: false, url: '', reason: 'Produksi mewajibkan HTTPS.' };
    }
    const normalized = options?.stripPathToOrigin
      ? `${parsed.protocol}//${parsed.host}`
      : parsed.toString().replace(/\/+$/, '');
    return { valid: true, url: normalized };
  } catch {
    return { valid: false, url: '', reason: 'URL gagal di-parse.' };
  }
}

export function normalizeSupabasePublicKey(raw?: unknown): string {
  return stripInvisibleAndQuotes(raw).replace(/\s+/g, '');
}

/**
 * Reads and validates client-safe env vars without exposing secrets.
 */
export function getValidatedEnvConfig(overrideEnv?: Record<string, unknown>): ValidatedEnvConfig {
  const env: Record<string, unknown> =
    overrideEnv ?? ((import.meta as any)?.env as Record<string, unknown> | undefined) ?? {};
  const issues: string[] = [];

  // Never allow SUPERADMIN_PIN to be leaked via VITE_ prefix
  if (typeof env.VITE_SUPERADMIN_PIN === 'string' && env.VITE_SUPERADMIN_PIN.trim().length > 0) {
    issues.push(
      'ENV_SECURITY_WARNING: Terdeteksi VITE_SUPERADMIN_PIN di client env; pindahkan ke server-side SUPERADMIN_PIN tanpa prefix VITE_.'
    );
  }

  const rawSbUrl = env.VITE_SUPABASE_URL;
  const rawSbKey = env.VITE_SUPABASE_ANON_KEY;
  const rawGasUrl = env.VITE_GAS_WEBHOOK_URL;

  const sbUrlCheck =
    typeof rawSbUrl === 'string' && rawSbUrl.trim()
      ? validatePublicHttpUrl(rawSbUrl, { stripPathToOrigin: true })
      : { valid: false, url: '' };
  if (typeof rawSbUrl === 'string' && rawSbUrl.trim() && !sbUrlCheck.valid) {
    issues.push(`VITE_SUPABASE_URL tidak valid: ${sbUrlCheck.reason}`);
  }

  const gasUrlCheck =
    typeof rawGasUrl === 'string' && rawGasUrl.trim()
      ? validatePublicHttpUrl(rawGasUrl, { stripPathToOrigin: false })
      : { valid: false, url: '' };
  if (typeof rawGasUrl === 'string' && rawGasUrl.trim() && !gasUrlCheck.valid) {
    issues.push(`VITE_GAS_WEBHOOK_URL tidak valid: ${gasUrlCheck.reason}`);
  }

  const supabaseAnonKey = normalizeSupabasePublicKey(rawSbKey);
  if (sbUrlCheck.valid && !supabaseAnonKey) {
    issues.push('VITE_SUPABASE_URL terisi namun VITE_SUPABASE_ANON_KEY kosong.');
  }

  return {
    supabaseUrl: sbUrlCheck.valid ? sbUrlCheck.url : '',
    supabaseAnonKey,
    gasWebhookUrl: gasUrlCheck.valid ? gasUrlCheck.url : '',
    isSupabaseEnvConfigured: Boolean(sbUrlCheck.valid && supabaseAnonKey),
    isGasEnvConfigured: Boolean(gasUrlCheck.valid),
    superAdminPinBoundary: 'SERVER_ENV_ONLY',
    issues,
  };
}

/**
 * Redacts sensitive tokens, PINs, passwords, and API keys inside log text.
 */
export function redactSensitiveLogText(text: string): string {
  if (!text) return '';
  let output = String(text);
  for (const { re, replacement } of SENSITIVE_TEXT_PATTERNS) {
    output = output.replace(re, replacement);
  }
  return output;
}

/**
 * Recursively strips/redacts sensitive keys before writing to logs, audit trails, or sync payloads.
 */
export function redactSensitiveData<T>(input: T, depth = 0): T {
  if (depth > 8 || input === null || input === undefined) {
    return input;
  }
  if (typeof input === 'string') {
    return redactSensitiveLogText(input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveData(item, depth + 1)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitiveData(v, depth + 1);
      }
    }
    return out as T;
  }
  return input;
}

/**
 * Verifies a SuperAdmin PIN exclusively via the server endpoint (`/api/superadmin/verify-pin`).
 * Never exposes or compares plaintext SUPERADMIN_PIN on the client.
 */
export async function verifySuperAdminPinWithServer(pin: string): Promise<{
  ok: boolean;
  token?: string;
  error?: string;
  retryAfterSeconds?: number;
}> {
  const cleaned = String(pin || '').trim();
  if (!cleaned) {
    return { ok: false, error: 'PIN wajib diisi.' };
  }
  try {
    const res = await fetch('/api/superadmin/verify-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: cleaned }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : 'PIN tidak valid.',
        retryAfterSeconds:
          typeof data?.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
      };
    }
    return { ok: true, token: data.token };
  } catch {
    return { ok: false, error: 'Layanan verifikasi PIN server tidak dapat dijangkau.' };
  }
}
