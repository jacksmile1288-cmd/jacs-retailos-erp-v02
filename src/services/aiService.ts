import { callAiDirect, resolveEffectiveAiConfig } from './geminiByokService';

export interface AIPromptParams {
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  maxTokens?: number;
}

export async function callRouterAI({
  systemPrompt,
  userPrompt,
  model,
  maxTokens = 450,
}: AIPromptParams): Promise<string> {
  // Gunakan Multi-Provider AI Engine (6 Provider BYOK + Auto-Failover + Server-Side Gemini API)
  const aiConfig = resolveEffectiveAiConfig();
  const directRes = await callAiDirect({
    systemPrompt,
    userPrompt,
    model: model || aiConfig.defaultModel,
    maxTokens,
  });

  if (directRes.ok && directRes.text) {
    return directRes.text;
  }

  return `[Offline/Simulasi] ${
    directRes.error || 'Jalur Cloud AI sedang sibuk, beralih ke engine diagnosa lokal JacS.'
  }`;
}
