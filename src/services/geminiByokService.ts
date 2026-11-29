/**
 * Multi-Provider AI Engine BYOK (Bring Your Own Key) & Auto-Failover Service
 * --------------------------------------------------------------------------
 * Supports 6 AI Providers with independent per-provider API key storage:
 *   1. Google Gemini     (gemini-2.5-flash / gemini-4-hydrogen)
 *   2. OpenAI (ChatGPT)  (gpt-4o-mini)
 *   3. Anthropic Claude  (claude-3-5-haiku-latest)
 *   4. DeepSeek          (deepseek-chat)
 *   5. Groq              (llama-3.3-70b-versatile)
 *   6. OpenRouter        (google/gemini-2.5-flash)
 *
 * Persistence:
 *   - localStorage:
 *       `jacs_ai_keys_by_provider` (JSON map of all 6 keys)
 *       `jacs_ai_provider`         (primary selected provider)
 *       `jacs_ai_auto_failover`    ('true' | 'false')
 *       `jacs_gemini_api_key`      (legacy mirror for Gemini key backward compatibility)
 *   - Supabase snapshot (`jacs_erp_snapshots`):
 *       `apiKeysByProvider`, `customAiProvider`, `aiAutoFailoverEnabled`, `customGeminiApiKey`
 */

export const JACS_CUSTOM_GEMINI_API_KEY_STORAGE = 'jacs_gemini_api_key';
export const JACS_AI_KEYS_BY_PROVIDER_STORAGE = 'jacs_ai_keys_by_provider';
export const JACS_CUSTOM_AI_PROVIDER_STORAGE = 'jacs_ai_provider';
export const JACS_AI_AUTO_FAILOVER_STORAGE = 'jacs_ai_auto_failover';
export const JACS_GEMINI_MODEL_STORAGE = 'jacs_gemini_model';

// Active supported Gemini models (preferring gemini-2.5-flash via server-side /api/gemini/generate)
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const GEMINI_OFFICIAL_REST_BASE =
  'https://generativelanguage.googleapis.com/v1beta/models';
export const SERVER_GEMINI_GENERATE_ENDPOINT = '/api/gemini/generate';
export const SERVER_GEMINI_STREAM_ENDPOINT = '/api/gemini/stream';
export const SERVER_GEMINI_STATUS_ENDPOINT = '/api/gemini/status';

export const OPENAI_CHAT_COMPLETIONS_ENDPOINT = 'https://api.openai.com/v1/chat/completions';
export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

export const ANTHROPIC_MESSAGES_ENDPOINT = 'https://api.anthropic.com/v1/messages';
export const DEFAULT_ANTHROPIC_MODEL = 'claude-3-5-haiku-latest';

export const DEEPSEEK_CHAT_COMPLETIONS_ENDPOINT = 'https://api.deepseek.com/chat/completions';
export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-chat';

export const GROQ_CHAT_COMPLETIONS_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

export const OPENROUTER_CHAT_COMPLETIONS_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';

export type AiEngineProvider =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'deepseek'
  | 'groq'
  | 'openrouter';

export type ApiKeysByProvider = Record<AiEngineProvider, string>;

export type GeminiKeySource = 'CUSTOM_STORE' | 'DEFAULT_ENV' | 'NONE';

export const AI_PROVIDER_ORDER: AiEngineProvider[] = [
  'gemini',
  'openai',
  'anthropic',
  'deepseek',
  'groq',
  'openrouter',
];

export interface AiProviderCatalogItem {
  id: AiEngineProvider;
  shortName: string;
  badgeCode: string;
  dropdownLabel: string;
  prefixHint: string;
  placeholder: string;
  defaultModel: string;
  endpointLabel: string;
  keyPortalUrl: string;
  guideSteps: [string, string, string];
}

export const AI_PROVIDER_CATALOG: Record<AiEngineProvider, AiProviderCatalogItem> = {
  gemini: {
    id: 'gemini',
    shortName: 'Google Gemini',
    badgeCode: 'GEMINI',
    dropdownLabel: 'Google Gemini (Gratis — Google AI Studio) | Prefix: AIza... / AQ...',
    prefixHint: 'AIza... / AQ...',
    placeholder: 'AIzaSy... / AQ.... (Tempelkan API Key Google Gemini di sini)',
    defaultModel: DEFAULT_GEMINI_MODEL,
    endpointLabel:
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    keyPortalUrl: 'https://aistudio.google.com/app/apikey',
    guideSteps: [
      'Klik tombol "Ambil API Key Google Gemini ↗" lalu login menggunakan akun Google (Gmail) milik toko.',
      'Klik "Create API Key" pada halaman Google AI Studio, lalu salin kunci yang berawalan AIza... atau AQ....',
      'Tempelkan kunci ke kolom di atas, klik "Tes Koneksi Google Gemini", lalu klik "Simpan Konfigurasi".',
    ],
  },
  openai: {
    id: 'openai',
    shortName: 'OpenAI',
    badgeCode: 'OPENAI',
    dropdownLabel: 'OpenAI (ChatGPT — GPT-4o Mini) | Prefix: sk-...',
    prefixHint: 'sk-...',
    placeholder: 'sk-proj-... / sk-... (Tempelkan API Key OpenAI di sini)',
    defaultModel: DEFAULT_OPENAI_MODEL,
    endpointLabel: 'https://api.openai.com/v1/chat/completions (gpt-4o-mini)',
    keyPortalUrl: 'https://platform.openai.com/api-keys',
    guideSteps: [
      'Klik tombol "Ambil API Key OpenAI ↗" dan login ke dasbor OpenAI Platform milik toko.',
      'Klik "Create new secret key", beri nama kunci (misal JacS ERP), lalu salin kunci berawalan sk-....',
      'Tempelkan kunci ke kolom di atas, klik "Tes Koneksi OpenAI", lalu klik "Simpan Konfigurasi".',
    ],
  },
  anthropic: {
    id: 'anthropic',
    shortName: 'Anthropic Claude',
    badgeCode: 'CLAUDE',
    dropdownLabel: 'Anthropic (Claude 3.5 Haiku / Sonnet) | Prefix: sk-ant-...',
    prefixHint: 'sk-ant-...',
    placeholder: 'sk-ant-api03-... (Tempelkan API Key Anthropic Claude di sini)',
    defaultModel: DEFAULT_ANTHROPIC_MODEL,
    endpointLabel: 'https://api.anthropic.com/v1/messages (claude-3-5-haiku-latest)',
    keyPortalUrl: 'https://console.anthropic.com/settings/keys',
    guideSteps: [
      'Klik tombol "Ambil API Key Anthropic Claude ↗" lalu login ke Anthropic Console.',
      'Klik "Create Key" di menu API Keys dan salin kunci rahasia berawalan sk-ant-....',
      'Tempelkan kunci ke kolom di atas, klik "Tes Koneksi Anthropic Claude", lalu klik "Simpan Konfigurasi".',
    ],
  },
  deepseek: {
    id: 'deepseek',
    shortName: 'DeepSeek',
    badgeCode: 'DEEPSEEK',
    dropdownLabel: 'DeepSeek (Ekonomis — DeepSeek Chat) | Prefix: sk-...',
    prefixHint: 'sk-...',
    placeholder: 'sk-... (Tempelkan API Key DeepSeek di sini)',
    defaultModel: DEFAULT_DEEPSEEK_MODEL,
    endpointLabel: 'https://api.deepseek.com/chat/completions (deepseek-chat)',
    keyPortalUrl: 'https://platform.deepseek.com/api_keys',
    guideSteps: [
      'Klik tombol "Ambil API Key DeepSeek ↗" lalu masuk ke DeepSeek Open Platform.',
      'Klik "Create new API key", beri nama kunci, lalu salin kunci berawalan sk-....',
      'Tempelkan kunci ke kolom di atas, klik "Tes Koneksi DeepSeek", lalu klik "Simpan Konfigurasi".',
    ],
  },
  groq: {
    id: 'groq',
    shortName: 'Groq',
    badgeCode: 'GROQ',
    dropdownLabel: 'Groq (Gratis & Super Cepat — Llama 3.3) | Prefix: gsk_...',
    prefixHint: 'gsk_...',
    placeholder: 'gsk_... (Tempelkan API Key Groq di sini)',
    defaultModel: DEFAULT_GROQ_MODEL,
    endpointLabel: 'https://api.groq.com/openai/v1/chat/completions (llama-3.3-70b-versatile)',
    keyPortalUrl: 'https://console.groq.com/keys',
    guideSteps: [
      'Klik tombol "Ambil API Key Groq ↗" dan login gratis ke GroqCloud Console.',
      'Klik "Create API Key", beri nama proyek toko, lalu salin kunci berawalan gsk_....',
      'Tempelkan kunci ke kolom di atas, klik "Tes Koneksi Groq", lalu klik "Simpan Konfigurasi".',
    ],
  },
  openrouter: {
    id: 'openrouter',
    shortName: 'OpenRouter',
    badgeCode: 'OPENROUTER',
    dropdownLabel: 'OpenRouter (Multi-Model Gateway) | Prefix: sk-or-...',
    prefixHint: 'sk-or-...',
    placeholder: 'sk-or-v1-... (Tempelkan API Key OpenRouter di sini)',
    defaultModel: DEFAULT_OPENROUTER_MODEL,
    endpointLabel: 'https://openrouter.ai/api/v1/chat/completions (google/gemini-2.5-flash)',
    keyPortalUrl: 'https://openrouter.ai/keys',
    guideSteps: [
      'Klik tombol "Ambil API Key OpenRouter ↗" dan login ke akun OpenRouter Anda.',
      'Klik "Create Key" untuk membuat gateway key baru, lalu salin kunci berawalan sk-or-....',
      'Tempelkan kunci ke kolom di atas, klik "Tes Koneksi OpenRouter", lalu klik "Simpan Konfigurasi".',
    ],
  },
};

export function createEmptyApiKeysByProvider(): ApiKeysByProvider {
  return {
    gemini: '',
    openai: '',
    anthropic: '',
    deepseek: '',
    groq: '',
    openrouter: '',
  };
}

export function normalizeAiProvider(raw?: string | null): AiEngineProvider {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'openai' || val === 'chatgpt') return 'openai';
  if (val === 'anthropic' || val === 'claude') return 'anthropic';
  if (val === 'deepseek') return 'deepseek';
  if (val === 'groq') return 'groq';
  if (val === 'openrouter') return 'openrouter';
  return 'gemini';
}

export function detectAiProviderFromKey(rawKey?: string | null): AiEngineProvider | null {
  const trimmed = String(rawKey || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('sk-ant-')) return 'anthropic';
  if (trimmed.startsWith('sk-or-')) return 'openrouter';
  if (trimmed.startsWith('gsk_')) return 'groq';
  if (trimmed.startsWith('AIza') || trimmed.startsWith('AQ.')) return 'gemini';
  if (trimmed.startsWith('sk-')) return 'openai';
  return null;
}

export function normalizeApiKeysByProvider(
  raw?: Partial<Record<string, string | undefined | null>> | null
): ApiKeysByProvider {
  const base = createEmptyApiKeysByProvider();
  if (!raw || typeof raw !== 'object') return base;
  for (const p of AI_PROVIDER_ORDER) {
    const val = raw[p];
    if (typeof val === 'string') {
      base[p] = val.trim();
    }
  }
  return base;
}

/**
 * Reads independent per-provider API keys from localStorage while preserving
 * any previously stored legacy key (`jacs_gemini_api_key`).
 */
export function getApiKeysByProvider(): ApiKeysByProvider {
  const keys = createEmptyApiKeysByProvider();
  try {
    const rawMap = localStorage.getItem(JACS_AI_KEYS_BY_PROVIDER_STORAGE);
    if (rawMap) {
      const parsed = JSON.parse(rawMap);
      if (parsed && typeof parsed === 'object') {
        for (const p of AI_PROVIDER_ORDER) {
          if (typeof parsed[p] === 'string') {
            keys[p] = parsed[p].trim();
          }
        }
      }
    }

    // Preserve legacy stored key without overwriting newer per-provider values
    const legacyKey = (localStorage.getItem(JACS_CUSTOM_GEMINI_API_KEY_STORAGE) || '').trim();
    if (legacyKey) {
      const detected = detectAiProviderFromKey(legacyKey);
      const targetSlot: AiEngineProvider = detected || 'gemini';
      if (!keys[targetSlot]) {
        keys[targetSlot] = legacyKey;
      }
    }
  } catch {}
  return keys;
}

export function setApiKeysByProvider(
  nextMap: Partial<Record<AiEngineProvider, string>>
): ApiKeysByProvider {
  const merged: ApiKeysByProvider = {
    ...getApiKeysByProvider(),
    ...normalizeApiKeysByProvider(nextMap),
  };
  try {
    localStorage.setItem(JACS_AI_KEYS_BY_PROVIDER_STORAGE, JSON.stringify(merged));
    // Mirror Gemini key to legacy storage key so older helpers continue working seamlessly
    if (merged.gemini) {
      localStorage.setItem(JACS_CUSTOM_GEMINI_API_KEY_STORAGE, merged.gemini);
    } else {
      localStorage.removeItem(JACS_CUSTOM_GEMINI_API_KEY_STORAGE);
    }
    window.dispatchEvent(new Event('jacs_gemini_key_updated'));
  } catch {}
  return merged;
}

export function setProviderApiKey(provider: AiEngineProvider, rawKey: string): ApiKeysByProvider {
  const normalizedProvider = normalizeAiProvider(provider);
  const current = getApiKeysByProvider();
  current[normalizedProvider] = String(rawKey || '').trim();
  return setApiKeysByProvider(current);
}

export function getCustomStoreAiProvider(): AiEngineProvider {
  try {
    const storedProvider = localStorage.getItem(JACS_CUSTOM_AI_PROVIDER_STORAGE);
    if (storedProvider) {
      return normalizeAiProvider(storedProvider);
    }
  } catch {}
  return 'gemini';
}

export function setCustomStoreAiProvider(provider: AiEngineProvider): AiEngineProvider {
  const normalized = normalizeAiProvider(provider);
  try {
    localStorage.setItem(JACS_CUSTOM_AI_PROVIDER_STORAGE, normalized);
    window.dispatchEvent(new Event('jacs_gemini_key_updated'));
  } catch {}
  return normalized;
}

export function getAiAutoFailoverEnabled(): boolean {
  try {
    const raw = localStorage.getItem(JACS_AI_AUTO_FAILOVER_STORAGE);
    if (raw === null || raw === '') return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

export function setAiAutoFailoverEnabled(enabled: boolean): boolean {
  const flag = Boolean(enabled);
  try {
    localStorage.setItem(JACS_AI_AUTO_FAILOVER_STORAGE, flag ? 'true' : 'false');
    window.dispatchEvent(new Event('jacs_gemini_key_updated'));
  } catch {}
  return flag;
}

// Legacy helpers retained for backward compatibility
export function getCustomStoreGeminiApiKey(): string {
  const keys = getApiKeysByProvider();
  const primary = getCustomStoreAiProvider();
  return keys[primary] || keys.gemini || '';
}

export function setCustomStoreGeminiApiKey(rawKey: string): string {
  const cleaned = String(rawKey || '').trim();
  const detected = detectAiProviderFromKey(cleaned);
  const target: AiEngineProvider = detected || 'gemini';
  setProviderApiKey(target, cleaned);
  if (detected) {
    setCustomStoreAiProvider(detected);
  }
  return cleaned;
}

export function getDefaultEnvGeminiApiKey(): string {
  // Server manages GEMINI_API_KEY via /api/gemini/generate (never exposed to the browser)
  return '';
}

export interface ResolvedAiConfigInfo {
  apiKey: string;
  provider: AiEngineProvider;
  detectedFromPrefix: boolean;
  source: GeminiKeySource;
  hasCustomKey: boolean;
  defaultModel: string;
  backupProvidersReady: AiEngineProvider[];
  autoFailoverEnabled: boolean;
}

export type ResolvedGeminiKeyInfo = ResolvedAiConfigInfo;

export function getConfiguredBackupProviders(
  primaryProvider: AiEngineProvider,
  keysMap?: ApiKeysByProvider
): AiEngineProvider[] {
  const keys = keysMap || getApiKeysByProvider();
  return AI_PROVIDER_ORDER.filter(
    (p) => p !== primaryProvider && Boolean((keys[p] || '').trim())
  );
}

export function resolveEffectiveAiConfig(
  overrideKey?: string,
  overrideProvider?: AiEngineProvider
): ResolvedAiConfigInfo {
  const keys = getApiKeysByProvider();
  const autoFailoverEnabled = getAiAutoFailoverEnabled();
  const primaryProvider: AiEngineProvider = overrideProvider
    ? normalizeAiProvider(overrideProvider)
    : getCustomStoreAiProvider();
  const backupProvidersReady = getConfiguredBackupProviders(primaryProvider, keys);

  const explicitKey = String(overrideKey || '').trim();
  if (explicitKey) {
    const detected = detectAiProviderFromKey(explicitKey);
    const provider: AiEngineProvider = overrideProvider
      ? normalizeAiProvider(overrideProvider)
      : detected || primaryProvider;
    return {
      apiKey: explicitKey,
      provider,
      detectedFromPrefix: Boolean(detected && !overrideProvider),
      source: 'CUSTOM_STORE',
      hasCustomKey: true,
      defaultModel: AI_PROVIDER_CATALOG[provider].defaultModel,
      backupProvidersReady: getConfiguredBackupProviders(provider, keys),
      autoFailoverEnabled,
    };
  }

  // 1. Primary provider's custom stored key
  const primaryKey = (keys[primaryProvider] || '').trim();
  if (primaryKey) {
    return {
      apiKey: primaryKey,
      provider: primaryProvider,
      detectedFromPrefix: false,
      source: 'CUSTOM_STORE',
      hasCustomKey: true,
      defaultModel: AI_PROVIDER_CATALOG[primaryProvider].defaultModel,
      backupProvidersReady,
      autoFailoverEnabled,
    };
  }

  // 2. If Auto-Failover is enabled and a backup provider has a stored key
  if (autoFailoverEnabled && backupProvidersReady.length > 0) {
    const firstBackup = backupProvidersReady[0];
    return {
      apiKey: keys[firstBackup],
      provider: firstBackup,
      detectedFromPrefix: false,
      source: 'CUSTOM_STORE',
      hasCustomKey: true,
      defaultModel: AI_PROVIDER_CATALOG[firstBackup].defaultModel,
      backupProvidersReady: backupProvidersReady.slice(1),
      autoFailoverEnabled,
    };
  }

  // 3. Fallback to server-side managed Gemini API (/api/gemini/generate using process.env.GEMINI_API_KEY)
  return {
    apiKey: '',
    provider: 'gemini',
    detectedFromPrefix: false,
    source: 'DEFAULT_ENV',
    hasCustomKey: false,
    defaultModel: DEFAULT_GEMINI_MODEL,
    backupProvidersReady,
    autoFailoverEnabled,
  };
}

export function resolveEffectiveGeminiApiKey(
  overrideKey?: string,
  overrideProvider?: AiEngineProvider
): ResolvedAiConfigInfo {
  return resolveEffectiveAiConfig(overrideKey, overrideProvider);
}

export function getAiProviderDisplayName(provider: AiEngineProvider): string {
  return AI_PROVIDER_CATALOG[normalizeAiProvider(provider)].shortName;
}

export function getAiActiveStatusBadgeLabel(config?: {
  primaryProvider?: AiEngineProvider;
  apiKeysByProvider?: ApiKeysByProvider;
  autoFailoverEnabled?: boolean;
}): {
  label: string;
  isCustom: boolean;
  provider: AiEngineProvider;
  backupCount: number;
} {
  const keys = config?.apiKeysByProvider || getApiKeysByProvider();
  const primary = normalizeAiProvider(config?.primaryProvider || getCustomStoreAiProvider());
  const failoverOn =
    config?.autoFailoverEnabled !== undefined
      ? config.autoFailoverEnabled
      : getAiAutoFailoverEnabled();
  const hasPrimaryKey = Boolean((keys[primary] || '').trim());
  const backupProviders = getConfiguredBackupProviders(primary, keys);
  const backupCount = backupProviders.length;
  const badgeCode = AI_PROVIDER_CATALOG[primary].badgeCode;

  if (hasPrimaryKey) {
    return {
      label: failoverOn
        ? `UTAMA: ${badgeCode} • ${backupCount} CADANGAN SIAP`
        : `UTAMA: ${badgeCode} • FAILOVER OFF`,
      isCustom: true,
      provider: primary,
      backupCount,
    };
  }

  if (backupCount > 0 && failoverOn) {
    return {
      label: `UTAMA: ${badgeCode} (DEMO) • ${backupCount} CADANGAN SIAP`,
      isCustom: true,
      provider: primary,
      backupCount,
    };
  }

  return {
    label: `UTAMA: ${badgeCode} (DEFAULT DEMO) • 0 CADANGAN`,
    isCustom: false,
    provider: primary,
    backupCount: 0,
  };
}

export interface AiDirectRequest {
  systemPrompt?: string;
  userPrompt: string;
  model?: string;
  maxTokens?: number;
  responseMimeType?: 'text/plain' | 'application/json';
  /** Set true when expecting a root JSON object so OpenAI-compatible endpoints can enforce json_object */
  responseJsonObject?: boolean;
  apiKeyOverride?: string;
  providerOverride?: AiEngineProvider;
  /** Set true during single-provider connection test to prevent failing over to other providers */
  disableFailover?: boolean;
}

export type GeminiDirectRequest = AiDirectRequest;

export interface AiDirectResult {
  ok: boolean;
  text: string;
  providerUsed: AiEngineProvider;
  modelUsed: string;
  source: GeminiKeySource;
  latencyMs: number;
  statusCode?: number;
  error?: string;
  usedFailover?: boolean;
  attemptedProviders?: AiEngineProvider[];
}

export type GeminiDirectResult = AiDirectResult;

async function fetchGeminiOfficialRestDirect(
  apiKey: string,
  model: string,
  req: AiDirectRequest
): Promise<{
  ok: boolean;
  status: number;
  text: string;
  modelUsed?: string;
  source?: GeminiKeySource;
  errorMessage?: string;
}> {
  const modelName = model || DEFAULT_GEMINI_MODEL;
  const endpoint = `${GEMINI_OFFICIAL_REST_BASE}/${encodeURIComponent(
    modelName
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const bodyPayload: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: req.userPrompt }],
      },
    ],
  };

  if (req.systemPrompt?.trim()) {
    bodyPayload.systemInstruction = {
      parts: [{ text: req.systemPrompt.trim() }],
    };
  }

  const generationConfig: Record<string, unknown> = {};
  if (req.responseMimeType) {
    generationConfig.responseMimeType = req.responseMimeType;
  }
  if (typeof req.maxTokens === 'number' && req.maxTokens > 0) {
    generationConfig.maxOutputTokens = req.maxTokens;
  }
  if (Object.keys(generationConfig).length > 0) {
    bodyPayload.generationConfig = generationConfig;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyPayload),
  });

  const rawJson = await response.json().catch(() => null);

  if (!response.ok) {
    const errMsg =
      rawJson?.error?.message ||
      `HTTP ${response.status} ${response.statusText || 'Google Gemini REST API Error'}`;
    return {
      ok: false,
      status: response.status,
      text: '',
      modelUsed: modelName,
      source: 'CUSTOM_STORE',
      errorMessage: errMsg,
    };
  }

  const parts = rawJson?.candidates?.[0]?.content?.parts;
  const extracted = Array.isArray(parts)
    ? parts
        .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim()
    : '';

  return {
    ok: true,
    status: response.status,
    text: extracted,
    modelUsed: modelName,
    source: 'CUSTOM_STORE',
  };
}

async function fetchGeminiGenerateContent(
  customApiKey: string,
  model: string,
  req: AiDirectRequest
): Promise<{
  ok: boolean;
  status: number;
  text: string;
  modelUsed?: string;
  source?: GeminiKeySource;
  errorMessage?: string;
}> {
  const trimmedKey = customApiKey.trim();
  const payload: Record<string, unknown> = {
    userPrompt: req.userPrompt,
    model: model || DEFAULT_GEMINI_MODEL,
  };

  if (req.systemPrompt?.trim()) {
    payload.systemPrompt = req.systemPrompt.trim();
  }
  if (req.responseMimeType) {
    payload.responseMimeType = req.responseMimeType;
  }
  if (typeof req.maxTokens === 'number' && req.maxTokens > 0) {
    payload.maxTokens = req.maxTokens;
  }
  if (trimmedKey) {
    payload.customApiKey = trimmedKey;
  }

  try {
    const response = await fetch(SERVER_GEMINI_GENERATE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = response.headers.get('content-type') || '';
    const isJsonResponse = contentType.toLowerCase().includes('application/json');

    // If deployed as a static bundle without the Express backend, fall back to direct REST with BYOK key
    if ((!isJsonResponse || response.status === 404 || response.status === 405) && trimmedKey) {
      return await fetchGeminiOfficialRestDirect(trimmedKey, model || DEFAULT_GEMINI_MODEL, req);
    }

    const rawJson = isJsonResponse ? await response.json().catch(() => null) : null;

    if (!response.ok || !rawJson?.ok) {
      const errMsg =
        rawJson?.error ||
        `HTTP ${response.status} ${response.statusText || 'Server Gemini API Error'}`;
      return {
        ok: false,
        status: rawJson?.statusCode || response.status,
        text: '',
        modelUsed: rawJson?.modelUsed || model || DEFAULT_GEMINI_MODEL,
        source: rawJson?.source,
        errorMessage: errMsg,
      };
    }

    return {
      ok: true,
      status: rawJson.statusCode || response.status,
      text: typeof rawJson.text === 'string' ? rawJson.text.trim() : '',
      modelUsed: rawJson.modelUsed || model || DEFAULT_GEMINI_MODEL,
      source: rawJson.source,
    };
  } catch (err: any) {
    // If local /api/gemini/generate endpoint is unreachable and store BYOK key is present, call official REST directly
    if (trimmedKey) {
      return await fetchGeminiOfficialRestDirect(trimmedKey, model || DEFAULT_GEMINI_MODEL, req);
    }
    return {
      ok: false,
      status: 0,
      text: '',
      modelUsed: model || DEFAULT_GEMINI_MODEL,
      errorMessage: err?.message || 'Koneksi jaringan ke server Gemini API terputus.',
    };
  }
}

async function fetchOpenAiCompatibleCompletion(
  endpointUrl: string,
  apiKey: string,
  model: string,
  req: AiDirectRequest,
  extraHeaders?: Record<string, string>
): Promise<{ ok: boolean; status: number; text: string; errorMessage?: string }> {
  const messages: Array<{ role: 'system' | 'user'; content: string }> = [];

  if (req.systemPrompt?.trim()) {
    messages.push({ role: 'system', content: req.systemPrompt.trim() });
  }
  messages.push({ role: 'user', content: req.userPrompt });

  const bodyPayload: Record<string, any> = {
    model,
    messages,
  };

  if (typeof req.maxTokens === 'number' && req.maxTokens > 0) {
    bodyPayload.max_tokens = req.maxTokens;
  }

  if (req.responseMimeType === 'application/json' && req.responseJsonObject) {
    bodyPayload.response_format = { type: 'json_object' };
  }

  const response = await fetch(endpointUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...(extraHeaders || {}),
    },
    body: JSON.stringify(bodyPayload),
  });

  const rawJson = await response.json().catch(() => null);

  if (!response.ok) {
    const errMsg =
      rawJson?.error?.message ||
      rawJson?.message ||
      `HTTP ${response.status} ${response.statusText || 'API Error'}`;
    return { ok: false, status: response.status, text: '', errorMessage: errMsg };
  }

  const content = rawJson?.choices?.[0]?.message?.content;
  const extracted = typeof content === 'string' ? content.trim() : '';

  return { ok: true, status: response.status, text: extracted };
}

async function fetchAnthropicMessages(
  apiKey: string,
  model: string,
  req: AiDirectRequest
): Promise<{ ok: boolean; status: number; text: string; errorMessage?: string }> {
  const bodyPayload: Record<string, any> = {
    model,
    max_tokens: typeof req.maxTokens === 'number' && req.maxTokens > 0 ? req.maxTokens : 1024,
    messages: [{ role: 'user', content: req.userPrompt }],
  };

  if (req.systemPrompt?.trim()) {
    bodyPayload.system = req.systemPrompt.trim();
  }

  const response = await fetch(ANTHROPIC_MESSAGES_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify(bodyPayload),
  });

  const rawJson = await response.json().catch(() => null);

  if (!response.ok) {
    const errMsg =
      rawJson?.error?.message ||
      rawJson?.message ||
      `HTTP ${response.status} ${response.statusText || 'Anthropic API Error'}`;
    return { ok: false, status: response.status, text: '', errorMessage: errMsg };
  }

  const blocks = Array.isArray(rawJson?.content) ? rawJson.content : [];
  const extracted = blocks
    .filter((b: any) => b?.type === 'text' && typeof b?.text === 'string')
    .map((b: any) => b.text)
    .join('')
    .trim();

  return { ok: true, status: response.status, text: extracted };
}

async function executeSingleProviderRequest(
  provider: AiEngineProvider,
  apiKey: string,
  source: GeminiKeySource,
  req: AiDirectRequest
): Promise<AiDirectResult> {
  const startedAt = performance.now();

  if (provider === 'gemini') {
    const preferredModel =
      req.model && req.model.toLowerCase().startsWith('gemini')
        ? req.model.trim()
        : DEFAULT_GEMINI_MODEL;

    try {
      const attempt = await fetchGeminiGenerateContent(apiKey, preferredModel, req);
      if (attempt.ok) {
        return {
          ok: true,
          text: attempt.text,
          providerUsed: 'gemini',
          modelUsed: attempt.modelUsed || preferredModel,
          source: attempt.source || source,
          latencyMs: Math.round(performance.now() - startedAt),
          statusCode: attempt.status,
        };
      }

      return {
        ok: false,
        text: '',
        providerUsed: 'gemini',
        modelUsed: attempt.modelUsed || preferredModel,
        source: attempt.source || source,
        latencyMs: Math.round(performance.now() - startedAt),
        statusCode: attempt.status,
        error: attempt.errorMessage || `HTTP ${attempt.status}`,
      };
    } catch (err: any) {
      return {
        ok: false,
        text: '',
        providerUsed: 'gemini',
        modelUsed: preferredModel,
        source,
        latencyMs: Math.round(performance.now() - startedAt),
        error: err?.message || 'Koneksi jaringan ke server Gemini API terputus.',
      };
    }
  }

  if (provider === 'anthropic') {
    const modelName = DEFAULT_ANTHROPIC_MODEL;
    try {
      const attempt = await fetchAnthropicMessages(apiKey, modelName, req);
      return {
        ok: attempt.ok,
        text: attempt.text,
        providerUsed: 'anthropic',
        modelUsed: modelName,
        source,
        latencyMs: Math.round(performance.now() - startedAt),
        statusCode: attempt.status,
        error: attempt.ok ? undefined : attempt.errorMessage || `HTTP ${attempt.status}`,
      };
    } catch (err: any) {
      return {
        ok: false,
        text: '',
        providerUsed: 'anthropic',
        modelUsed: modelName,
        source,
        latencyMs: Math.round(performance.now() - startedAt),
        error: err?.message || 'Koneksi jaringan ke Anthropic API terputus.',
      };
    }
  }

  // OpenAI-compatible providers: OpenAI, DeepSeek, Groq, OpenRouter
  const providerEndpoints: Record<'openai' | 'deepseek' | 'groq' | 'openrouter', {
    url: string;
    model: string;
    extraHeaders?: Record<string, string>;
  }> = {
    openai: {
      url: OPENAI_CHAT_COMPLETIONS_ENDPOINT,
      model: DEFAULT_OPENAI_MODEL,
    },
    deepseek: {
      url: DEEPSEEK_CHAT_COMPLETIONS_ENDPOINT,
      model: DEFAULT_DEEPSEEK_MODEL,
    },
    groq: {
      url: GROQ_CHAT_COMPLETIONS_ENDPOINT,
      model: DEFAULT_GROQ_MODEL,
    },
    openrouter: {
      url: OPENROUTER_CHAT_COMPLETIONS_ENDPOINT,
      model: DEFAULT_OPENROUTER_MODEL,
      extraHeaders: {
        'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://jacs-retailos.app',
        'X-Title': 'JacS RetailOS ERP',
      },
    },
  };

  const target = providerEndpoints[provider];
  try {
    const attempt = await fetchOpenAiCompatibleCompletion(
      target.url,
      apiKey,
      target.model,
      req,
      target.extraHeaders
    );
    return {
      ok: attempt.ok,
      text: attempt.text,
      providerUsed: provider,
      modelUsed: target.model,
      source,
      latencyMs: Math.round(performance.now() - startedAt),
      statusCode: attempt.status,
      error: attempt.ok ? undefined : attempt.errorMessage || `HTTP ${attempt.status}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      text: '',
      providerUsed: provider,
      modelUsed: target.model,
      source,
      latencyMs: Math.round(performance.now() - startedAt),
      error: err?.message || `Koneksi jaringan ke ${AI_PROVIDER_CATALOG[provider].shortName} terputus.`,
    };
  }
}

/**
 * Calls the primary configured AI provider.
 * When "Mode Kerja Bersama (Auto-Failover)" is enabled, automatically fails over
 * to any other provider that has a saved API key if the primary fails or hits quota limits.
 */
export async function callAiDirect(req: AiDirectRequest): Promise<AiDirectResult> {
  const startedAt = performance.now();

  // Direct single-provider test/override path
  if (req.disableFailover || req.apiKeyOverride !== undefined) {
    const provider: AiEngineProvider = req.providerOverride
      ? normalizeAiProvider(req.providerOverride)
      : detectAiProviderFromKey(req.apiKeyOverride) || getCustomStoreAiProvider();

    const explicitKey = String(req.apiKeyOverride || '').trim();
    const keys = getApiKeysByProvider();
    const apiKey = explicitKey || (keys[provider] || '').trim();
    let source: GeminiKeySource = apiKey ? 'CUSTOM_STORE' : 'NONE';

    if (!apiKey && provider === 'gemini') {
      // Delegate to server-side GEMINI_API_KEY via /api/gemini/generate
      source = 'DEFAULT_ENV';
    }

    if (!apiKey && provider !== 'gemini') {
      return {
        ok: false,
        text: '',
        providerUsed: provider,
        modelUsed: AI_PROVIDER_CATALOG[provider].defaultModel,
        source: 'NONE',
        latencyMs: Math.round(performance.now() - startedAt),
        error: `API Key ${AI_PROVIDER_CATALOG[provider].shortName} belum diisi.`,
        attemptedProviders: [provider],
      };
    }

    const res = await executeSingleProviderRequest(provider, apiKey, source, req);
    return {
      ...res,
      usedFailover: false,
      attemptedProviders: [provider],
    };
  }

  // Standard multi-provider runtime execution with optional Auto-Failover
  const keys = getApiKeysByProvider();
  const primaryProvider: AiEngineProvider = req.providerOverride
    ? normalizeAiProvider(req.providerOverride)
    : getCustomStoreAiProvider();
  const autoFailoverEnabled = getAiAutoFailoverEnabled();

  type CandidateSlot = {
    provider: AiEngineProvider;
    apiKey: string;
    source: GeminiKeySource;
    isPrimary: boolean;
  };

  const candidates: CandidateSlot[] = [];

  // 1. Primary provider slot
  const primaryKey = (keys[primaryProvider] || '').trim();
  if (primaryKey) {
    candidates.push({
      provider: primaryProvider,
      apiKey: primaryKey,
      source: 'CUSTOM_STORE',
      isPrimary: true,
    });
  }

  // 2. Backup provider slots when Auto-Failover is enabled
  if (autoFailoverEnabled) {
    for (const p of AI_PROVIDER_ORDER) {
      if (p === primaryProvider) continue;
      const backupKey = (keys[p] || '').trim();
      if (backupKey) {
        candidates.push({
          provider: p,
          apiKey: backupKey,
          source: 'CUSTOM_STORE',
          isPrimary: false,
        });
      }
    }
  }

  // 3. Server-side managed Gemini API fallback (/api/gemini/generate using process.env.GEMINI_API_KEY)
  if (!candidates.some((c) => c.provider === 'gemini' && c.source === 'DEFAULT_ENV')) {
    candidates.push({
      provider: 'gemini',
      apiKey: '',
      source: 'DEFAULT_ENV',
      isPrimary: candidates.length === 0 && primaryProvider === 'gemini',
    });
  }

  if (candidates.length === 0) {
    return {
      ok: false,
      text: '',
      providerUsed: primaryProvider,
      modelUsed: AI_PROVIDER_CATALOG[primaryProvider].defaultModel,
      source: 'NONE',
      latencyMs: Math.round(performance.now() - startedAt),
      error: 'Belum ada API Key AI yang dikonfigurasi.',
      attemptedProviders: [],
    };
  }

  const attemptedProviders: AiEngineProvider[] = [];
  let lastFailure: AiDirectResult | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const slot = candidates[i];
    attemptedProviders.push(slot.provider);
    const attempt = await executeSingleProviderRequest(slot.provider, slot.apiKey, slot.source, req);

    if (attempt.ok && attempt.text) {
      return {
        ...attempt,
        latencyMs: Math.round(performance.now() - startedAt),
        usedFailover: !slot.isPrimary && i > 0,
        attemptedProviders,
      };
    }

    lastFailure = attempt;
    if (!autoFailoverEnabled) {
      break;
    }
  }

  return (
    lastFailure || {
      ok: false,
      text: '',
      providerUsed: primaryProvider,
      modelUsed: AI_PROVIDER_CATALOG[primaryProvider].defaultModel,
      source: 'NONE',
      latencyMs: Math.round(performance.now() - startedAt),
      error: 'Seluruh provider AI yang tersedia gagal merespons.',
      attemptedProviders,
    }
  );
}

// Backward-compatible alias
export async function callGeminiDirect(req: AiDirectRequest): Promise<AiDirectResult> {
  return callAiDirect(req);
}

export interface AiConnectionTestResult {
  ok: boolean;
  provider: AiEngineProvider;
  source: GeminiKeySource;
  modelUsed: string;
  latencyMs: number;
  message: string;
}

export type GeminiConnectionTestResult = AiConnectionTestResult;

/**
 * Verifies connectivity and key validity for a specific provider selected in the SuperAdmin dropdown.
 * Never fails over silently so the admin gets accurate feedback for the exact provider being tested.
 */
export async function testAiByokConnection(
  candidateKey?: string,
  candidateProvider?: AiEngineProvider
): Promise<AiConnectionTestResult> {
  const provider: AiEngineProvider = normalizeAiProvider(
    candidateProvider || detectAiProviderFromKey(candidateKey) || getCustomStoreAiProvider()
  );
  const providerMeta = AI_PROVIDER_CATALOG[provider];
  const trimmedCandidate = String(candidateKey || '').trim();
  const keys = getApiKeysByProvider();

  const effectiveKey = trimmedCandidate || (keys[provider] || '').trim();
  const source: GeminiKeySource = effectiveKey
    ? 'CUSTOM_STORE'
    : provider === 'gemini'
    ? 'DEFAULT_ENV'
    : 'NONE';

  if (!effectiveKey && provider !== 'gemini') {
    return {
      ok: false,
      provider,
      source: 'NONE',
      modelUsed: providerMeta.defaultModel,
      latencyMs: 0,
      message: `API Key ${providerMeta.shortName} masih kosong. Masukkan kunci (prefix ${providerMeta.prefixHint}) terlebih dahulu.`,
    };
  }

  const ping = await callAiDirect({
    apiKeyOverride: effectiveKey,
    providerOverride: provider,
    disableFailover: true,
    userPrompt: 'Balas singkat dengan satu kata: OK',
    model: providerMeta.defaultModel,
    maxTokens: 16,
  });

  const resolvedSource = ping.source || source;
  const sourceLabel =
    resolvedSource === 'CUSTOM_STORE'
      ? `CUSTOM ${providerMeta.badgeCode}`
      : 'SERVER GEMINI API (DEFAULT)';

  if (ping.ok) {
    return {
      ok: true,
      provider: ping.providerUsed,
      source,
      modelUsed: ping.modelUsed,
      latencyMs: ping.latencyMs,
      message: `Koneksi ${providerMeta.shortName} BERHASIL via ${sourceLabel} (${ping.modelUsed} • ${ping.latencyMs} ms).`,
    };
  }

  return {
    ok: false,
    provider: ping.providerUsed,
    source,
    modelUsed: ping.modelUsed,
    latencyMs: ping.latencyMs,
    message: `Tes Koneksi ${providerMeta.shortName} Gagal (${sourceLabel}): ${ping.error || 'Periksa kembali keabsahan API Key Anda.'}`,
  };
}

export async function testGeminiByokConnection(
  candidateKey?: string,
  candidateProvider?: AiEngineProvider
): Promise<AiConnectionTestResult> {
  return testAiByokConnection(candidateKey, candidateProvider);
}
