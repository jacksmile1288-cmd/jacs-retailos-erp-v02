import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Active supported Gemini models (never deprecated 1.5 or 2.0 models)
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const ALLOWED_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

const FALLBACK_GEMINI_MODELS: readonly string[] = [
  'gemini-2.5-flash',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];

const OFFICIAL_GEMINI_REST_BASE =
  'https://generativelanguage.googleapis.com/v1beta/models';

function createServerManagedGeminiClient(): GoogleGenAI | null {
  const serverKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!serverKey) {
    return null;
  }

  return new GoogleGenAI({
    apiKey: serverKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveCandidateModels(requestedModel?: unknown): string[] {
  const raw = typeof requestedModel === 'string' ? requestedModel.trim() : '';
  const isAllowed = (ALLOWED_GEMINI_MODELS as readonly string[]).includes(raw);
  const preferred = isAllowed ? raw : DEFAULT_GEMINI_MODEL;
  return Array.from(new Set([preferred, ...FALLBACK_GEMINI_MODELS]));
}

function isRetryableUpstreamStatus(statusCode?: number): boolean {
  return (
    statusCode === 404 ||
    statusCode === 429 ||
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504
  );
}

function sanitizeErrorMessage(err: unknown): { message: string; statusCode?: number } {
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || 'Gemini API error')
      : String(err || 'Gemini API error');

  const statusRaw =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : typeof err === 'object' && err !== null && 'statusCode' in err
      ? Number((err as { statusCode?: unknown }).statusCode)
      : undefined;

  let readableMessage = rawMessage;
  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed?.error?.message && typeof parsed.error.message === 'string') {
      readableMessage = parsed.error.message;
    }
  } catch {
    // keep rawMessage if not JSON
  }

  // Strip any accidental key fragments from upstream error strings
  const cleaned = readableMessage
    .replace(/key=[^&\s"']+/gi, 'key=[REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED]')
    .slice(0, 500);

  return {
    message: cleaned || 'Gagal menghubungi layanan Gemini AI.',
    statusCode: Number.isFinite(statusRaw) ? statusRaw : undefined,
  };
}

interface ParsedGeneratePayload {
  userPrompt: string;
  systemPrompt?: string;
  model?: string;
  maxTokens?: number;
  responseMimeType?: 'text/plain' | 'application/json';
  customApiKey?: string;
}

interface ValidationResult {
  ok: boolean;
  data?: ParsedGeneratePayload;
  error?: string;
}

function validateGenerateBody(body: unknown): ValidationResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Payload permintaan tidak valid.' };
  }

  const obj = body as Record<string, unknown>;
  const userPrompt = typeof obj.userPrompt === 'string' ? obj.userPrompt.trim() : '';
  if (!userPrompt) {
    return { ok: false, error: 'Parameter userPrompt wajib diisi.' };
  }
  if (userPrompt.length > 120_000) {
    return { ok: false, error: 'Panjang userPrompt melebihi batas maksimum.' };
  }

  const systemPrompt =
    typeof obj.systemPrompt === 'string' && obj.systemPrompt.trim()
      ? obj.systemPrompt.trim().slice(0, 30_000)
      : undefined;

  const model = typeof obj.model === 'string' ? obj.model.trim() : undefined;
  const responseMimeType =
    obj.responseMimeType === 'application/json' || obj.responseMimeType === 'text/plain'
      ? obj.responseMimeType
      : undefined;

  const maxTokensRaw = Number(obj.maxTokens);
  const maxTokens =
    Number.isFinite(maxTokensRaw) && maxTokensRaw > 0
      ? Math.min(8192, Math.round(maxTokensRaw))
      : undefined;

  const customApiKey =
    typeof obj.customApiKey === 'string' && obj.customApiKey.trim().length > 0
      ? obj.customApiKey.trim().slice(0, 256)
      : undefined;

  return {
    ok: true,
    data: {
      userPrompt,
      systemPrompt,
      model,
      maxTokens,
      responseMimeType,
      customApiKey,
    },
  };
}

/**
 * Direct REST call to Google Generative Language API for store BYOK keys.
 * Runs server-side in Node.js so browser proxies never interfere.
 */
async function callOfficialGeminiRestApi(params: {
  apiKey: string;
  modelName: string;
  userPrompt: string;
  systemPrompt?: string;
  responseMimeType?: 'text/plain' | 'application/json';
  maxTokens?: number;
}): Promise<{ ok: boolean; statusCode: number; text: string; error?: string }> {
  const endpoint = `${OFFICIAL_GEMINI_REST_BASE}/${encodeURIComponent(
    params.modelName
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const payload: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: params.userPrompt }],
      },
    ],
  };

  if (params.systemPrompt) {
    payload.systemInstruction = {
      parts: [{ text: params.systemPrompt }],
    };
  }

  const generationConfig: Record<string, unknown> = {};
  if (params.responseMimeType) {
    generationConfig.responseMimeType = params.responseMimeType;
  }
  if (
    params.maxTokens &&
    params.maxTokens > 0 &&
    !params.modelName.startsWith('gemini-4-')
  ) {
    generationConfig.maxOutputTokens = params.maxTokens;
  }
  if (Object.keys(generationConfig).length > 0) {
    payload.generationConfig = generationConfig;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify(payload),
  });

  const rawJson = (await response.json().catch(() => null)) as Record<string, any> | null;

  if (!response.ok) {
    const rawErr =
      rawJson?.error?.message ||
      `HTTP ${response.status} ${response.statusText || 'Google Gemini REST API Error'}`;
    const sanitized = sanitizeErrorMessage({
      message: rawErr,
      statusCode: response.status,
    });
    return {
      ok: false,
      statusCode: response.status,
      text: '',
      error: sanitized.message,
    };
  }

  const parts = rawJson?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts)
    ? parts
        .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim()
    : '';

  return {
    ok: true,
    statusCode: response.status,
    text,
  };
}

// Server-side SUPERADMIN PIN gate state (in-memory only, never persisted to disk)
const SUPERADMIN_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const SUPERADMIN_MAX_ATTEMPTS = 5;
const SUPERADMIN_COOLDOWN_MS = 30 * 1000; // 30 seconds cooldown after max attempts
const SUPERADMIN_DEFAULT_SALT = '68407c3593a5343ff754e258945dd422';
const SUPERADMIN_DEFAULT_HASH =
  '5233391e65490ca19dcbff360f81b1b1152119130f7b1a9d2ffee7be7752deac';

interface SuperAdminSessionRecord {
  expiresAt: number;
}

interface SuperAdminAttemptRecord {
  failedCount: number;
  lockUntil: number;
}

const superAdminSessions = new Map<string, SuperAdminSessionRecord>();
const superAdminAttempts = new Map<string, SuperAdminAttemptRecord>();

function pruneSuperAdminStores(now: number): void {
  if (superAdminSessions.size > 200) {
    for (const [token, rec] of superAdminSessions.entries()) {
      if (rec.expiresAt <= now) {
        superAdminSessions.delete(token);
      }
    }
  }
  if (superAdminAttempts.size > 500) {
    for (const [key, rec] of superAdminAttempts.entries()) {
      if (rec.lockUntil <= now && rec.failedCount === 0) {
        superAdminAttempts.delete(key);
      }
    }
  }
}

function getClientAttemptKey(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const firstFwd = typeof fwd === 'string' ? fwd.split(',')[0]?.trim() : '';
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 64) : '';
  return `${firstFwd || req.socket.remoteAddress || 'local'}::${crypto
    .createHash('sha256')
    .update(ua)
    .digest('hex')
    .slice(0, 12)}`;
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) {
    return null;
  }
  const token = auth.slice(7).trim();
  return token.length >= 16 && token.length <= 256 ? token : null;
}

function verifySuperAdminPin(candidate: string): boolean {
  const configuredEnvPin = (process.env.SUPERADMIN_PIN || '').trim();
  if (configuredEnvPin.length > 0) {
    const candidateDigest = crypto.createHash('sha256').update(candidate).digest();
    const expectedDigest = crypto.createHash('sha256').update(configuredEnvPin).digest();
    return crypto.timingSafeEqual(candidateDigest, expectedDigest);
  }
  try {
    const derived = crypto.scryptSync(candidate, SUPERADMIN_DEFAULT_SALT, 32);
    const expected = Buffer.from(SUPERADMIN_DEFAULT_HASH, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health & Gemini server configuration status (never exposes the key)
  app.get('/api/gemini/status', (_req: Request, res: Response) => {
    const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
    res.json({
      configured,
      defaultModel: DEFAULT_GEMINI_MODEL,
    });
  });

  // Verify SUPERADMIN PIN and issue ephemeral in-memory Bearer token
  app.post('/api/superadmin/verify-pin', (req: Request, res: Response) => {
    const now = Date.now();
    pruneSuperAdminStores(now);

    const clientKey = getClientAttemptKey(req);
    const attempt = superAdminAttempts.get(clientKey) || { failedCount: 0, lockUntil: 0 };

    if (attempt.lockUntil > now) {
      const retryAfterSeconds = Math.max(1, Math.ceil((attempt.lockUntil - now) / 1000));
      res.status(429).json({
        ok: false,
        error: `Terlalu banyak percobaan salah. Silakan tunggu ${retryAfterSeconds} detik.`,
        retryAfterSeconds,
        remainingAttempts: 0,
      });
      return;
    }

    const rawPin =
      req.body && typeof req.body === 'object' && typeof (req.body as { pin?: unknown }).pin === 'string'
        ? (req.body as { pin: string }).pin.trim()
        : '';

    if (!rawPin || rawPin.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'PIN wajib diisi.',
        remainingAttempts: Math.max(0, SUPERADMIN_MAX_ATTEMPTS - attempt.failedCount),
      });
      return;
    }

    if (!verifySuperAdminPin(rawPin)) {
      const nextFailed = attempt.failedCount + 1;
      if (nextFailed >= SUPERADMIN_MAX_ATTEMPTS) {
        const lockUntil = now + SUPERADMIN_COOLDOWN_MS;
        superAdminAttempts.set(clientKey, { failedCount: 0, lockUntil });
        const retryAfterSeconds = Math.ceil(SUPERADMIN_COOLDOWN_MS / 1000);
        res.status(429).json({
          ok: false,
          error: `Batas percobaan tercapai. Akses dikunci sementara selama ${retryAfterSeconds} detik.`,
          retryAfterSeconds,
          remainingAttempts: 0,
        });
        return;
      }

      superAdminAttempts.set(clientKey, { failedCount: nextFailed, lockUntil: 0 });
      const remainingAttempts = SUPERADMIN_MAX_ATTEMPTS - nextFailed;
      res.status(401).json({
        ok: false,
        error: `PIN tidak valid. Sisa percobaan: ${remainingAttempts}.`,
        remainingAttempts,
      });
      return;
    }

    superAdminAttempts.delete(clientKey);
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = now + SUPERADMIN_SESSION_TTL_MS;
    superAdminSessions.set(token, { expiresAt });

    res.json({
      ok: true,
      token,
      expiresAt,
      source: (process.env.SUPERADMIN_PIN || '').trim() ? 'env' : 'configured',
    });
  });

  // Check active SUPERADMIN session validity
  app.get('/api/superadmin/session', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ ok: false, valid: false });
      return;
    }
    const record = superAdminSessions.get(token);
    if (!record || record.expiresAt <= Date.now()) {
      superAdminSessions.delete(token);
      res.status(401).json({ ok: false, valid: false });
      return;
    }
    res.json({ ok: true, valid: true, expiresAt: record.expiresAt });
  });

  // Lock / revoke SUPERADMIN session
  app.post('/api/superadmin/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      superAdminSessions.delete(token);
    }
    res.json({ ok: true });
  });

  // Standard server-side Gemini generateContent endpoint
  app.post('/api/gemini/generate', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const validation = validateGenerateBody(req.body);
    if (!validation.ok || !validation.data) {
      res.status(400).json({
        ok: false,
        error: validation.error || 'Payload permintaan tidak valid.',
        latencyMs: Date.now() - startedAt,
      });
      return;
    }

    const { userPrompt, systemPrompt, model, maxTokens, responseMimeType, customApiKey } =
      validation.data;

    const useCustomByok = Boolean(customApiKey);
    const managedClient = useCustomByok ? null : createServerManagedGeminiClient();

    if (!useCustomByok && !managedClient) {
      res.status(503).json({
        ok: false,
        error:
          'GEMINI_API_KEY belum dikonfigurasi di server. Pastikan API key tersedia di Settings > Secrets atau masukkan Custom API Key di SuperAdmin.',
        source: 'NONE',
        modelUsed: DEFAULT_GEMINI_MODEL,
        latencyMs: Date.now() - startedAt,
      });
      return;
    }

    const source: 'CUSTOM_STORE' | 'DEFAULT_ENV' = useCustomByok
      ? 'CUSTOM_STORE'
      : 'DEFAULT_ENV';
    const candidateModels = resolveCandidateModels(model);
    let lastError = 'Gagal menghubungi Google Gemini API.';
    let lastStatus = 502;
    let lastAttemptedModel = candidateModels[0];

    for (const modelName of candidateModels) {
      lastAttemptedModel = modelName;
      try {
        if (useCustomByok && customApiKey) {
          const restRes = await callOfficialGeminiRestApi({
            apiKey: customApiKey,
            modelName,
            userPrompt,
            systemPrompt,
            responseMimeType,
            maxTokens,
          });

          if (restRes.ok) {
            res.json({
              ok: true,
              text: restRes.text,
              modelUsed: modelName,
              source,
              latencyMs: Date.now() - startedAt,
              statusCode: restRes.statusCode,
            });
            return;
          }

          lastError = restRes.error || `HTTP ${restRes.statusCode}`;
          lastStatus = restRes.statusCode || 502;
          if (!isRetryableUpstreamStatus(lastStatus)) {
            break;
          }
          continue;
        }

        if (managedClient) {
          const config: Record<string, unknown> = {};
          if (systemPrompt) {
            config.systemInstruction = systemPrompt;
          }
          if (responseMimeType) {
            config.responseMimeType = responseMimeType;
          }

          const response = await managedClient.models.generateContent({
            model: modelName,
            contents: userPrompt,
            ...(Object.keys(config).length > 0 ? { config } : {}),
          });

          const text = (response.text ?? '').trim();
          res.json({
            ok: true,
            text,
            modelUsed: modelName,
            source,
            latencyMs: Date.now() - startedAt,
            statusCode: 200,
          });
          return;
        }
      } catch (err) {
        const info = sanitizeErrorMessage(err);
        lastError = info.message;
        lastStatus = info.statusCode || 502;
        if (!isRetryableUpstreamStatus(info.statusCode)) {
          break;
        }
      }
    }

    res.status(lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502).json({
      ok: false,
      text: '',
      error: lastError,
      modelUsed: lastAttemptedModel,
      source,
      statusCode: lastStatus,
      latencyMs: Date.now() - startedAt,
    });
  });

  // Server-side Gemini streaming endpoint (SSE)
  app.post('/api/gemini/stream', async (req: Request, res: Response) => {
    const validation = validateGenerateBody(req.body);
    if (!validation.ok || !validation.data) {
      res.status(400).json({
        ok: false,
        error: validation.error || 'Payload permintaan tidak valid.',
      });
      return;
    }

    const { userPrompt, systemPrompt, model, responseMimeType, customApiKey } = validation.data;
    const effectiveKey = customApiKey || (process.env.GEMINI_API_KEY || '').trim();
    if (!effectiveKey) {
      res.status(503).json({
        ok: false,
        error: 'GEMINI_API_KEY belum dikonfigurasi di server.',
      });
      return;
    }

    const streamClient = new GoogleGenAI({
      apiKey: effectiveKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const candidateModels = resolveCandidateModels(model);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let streamed = false;
    let lastError = 'Gagal melakukan streaming dari Google Gemini API.';

    for (const modelName of candidateModels) {
      try {
        const config: Record<string, unknown> = {};
        if (systemPrompt) {
          config.systemInstruction = systemPrompt;
        }
        if (responseMimeType) {
          config.responseMimeType = responseMimeType;
        }

        const stream = await streamClient.models.generateContentStream({
          model: modelName,
          contents: userPrompt,
          ...(Object.keys(config).length > 0 ? { config } : {}),
        });

        for await (const chunk of stream) {
          const chunkText = chunk.text ?? '';
          if (chunkText) {
            res.write(`data: ${JSON.stringify({ text: chunkText, modelUsed: modelName })}\n\n`);
          }
        }
        res.write(`data: ${JSON.stringify({ done: true, modelUsed: modelName })}\n\n`);
        streamed = true;
        break;
      } catch (err) {
        const info = sanitizeErrorMessage(err);
        lastError = info.message;
        if (!isRetryableUpstreamStatus(info.statusCode)) {
          break;
        }
      }
    }

    if (!streamed) {
      res.write(`data: ${JSON.stringify({ error: lastError, done: true })}\n\n`);
    }
    res.end();
  });

  // Catch-all JSON 404 for unknown /api/* routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'API route not found' });
  });

  if (IS_PRODUCTION) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[JacS RetailOS Server] Running on http://0.0.0.0:${PORT} (${
        IS_PRODUCTION ? 'production' : 'development'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('[JacS RetailOS Server] Fatal startup error:', err);
  process.exit(1);
});
