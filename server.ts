import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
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
