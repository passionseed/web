import { createDeepSeek } from '@ai-sdk/deepseek';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAI } from '@ai-sdk/openai';

/**
 * Google's Gemini API terms forbid use by anyone under 18 and in apps "likely
 * to be accessed by individuals under the age of 18"
 * (https://ai.google.dev/gemini-api/terms). Most PassionSeed users are high
 * school students, so no request goes to Gemini: every Gemini model name, and
 * any unknown name, is served by Claude Haiku 4.5. Anthropic allows API
 * products for minors with safeguards:
 * https://support.claude.com/en/articles/9307344
 */
const DEFAULT_MODEL = "claude-haiku-4-5";

export function isGeminiModelName(modelName: string): boolean {
  return /gemini/i.test(modelName);
}

const deepseek = createDeepSeek({
  apiKey: process.env.DEEPSEEK_API_KEY ?? '',
});
const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || "",
});
const MINIMAX_API_KEY = process.env.MINIMAX_API_KEY || "";
const minimax = createAnthropic({
  authToken: MINIMAX_API_KEY,
  baseURL: "https://api.minimaxi.com/anthropic/v1",
  headers: {
    Authorization: `Bearer ${MINIMAX_API_KEY}`,
  },
});
const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY || "",
});

const KIMI_API_KEY = process.env.KIMI_API_KEY || "";
const KIMI_BASE_URL = process.env.KIMI_BASE_URL || "https://api.moonshot.ai/v1";
const KIMI_MODEL = process.env.KIMI_MODEL || "kimi-k3";
const kimi = createOpenAI({
  apiKey: KIMI_API_KEY,
  baseURL: KIMI_BASE_URL,
});

// Allow up to 300 seconds (5 minutes) for AI generation to handle 65 concurrent users
// Vercel Pro allows up to 300s, provides buffer for 190s generation + network overhead
export const maxDuration = 300;

/**
 * Available AI models organized by provider
 * Currently using 3 providers: Google, Anthropic, and OpenAI
 */
export const AVAILABLE_MODELS = {
  google: [
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', speed: 'fast', cost: 'low' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', speed: 'fast', cost: 'low' },
    { id: 'gemini-flash-lite-latest', name: 'Gemini Flash Lite', speed: 'fastest', cost: 'lowest' },
  ],
  anthropic: [
    { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5', speed: 'fast', cost: 'medium' },
  ],
  minimax: [
    { id: 'minimax-m2-highspeed', name: 'MiniMax M2.7 Highspeed', speed: 'fastest', cost: 'low' },
  ],
  openai: [
    { id: 'gpt-5-mini-2025-08-07', name: 'GPT-5 Mini', speed: 'medium', cost: 'medium' },
    { id: 'gpt-5.3-chat-latest', name: 'GPT-5.3 Chat', speed: 'fast', cost: 'high' },
    { id: 'gpt-5.2-chat-latest', name: 'GPT-5.2 Chat', speed: 'slow', cost: 'high' },
    // { id: 'codex-mini-latest', name: 'Codex Mini', speed: 'medium', cost: 'medium' },
  ],
  kimi: [
    { id: 'kimi-for-coding', name: 'Kimi K3', speed: 'fast', cost: 'low' },
  ],
  // DeepSeek disabled - not used in A/B testing
  // deepseek: [
  //   { id: 'deepseek-chat', name: 'DeepSeek Chat', speed: 'medium', cost: 'low' },
  //   { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner (R1)', speed: 'slow', cost: 'medium' },
  // ],
} as const;

/**
 * Get a flat list of all available models
 */
export function getAllModels() {
  return Object.entries(AVAILABLE_MODELS).flatMap(([provider, models]) =>
    models.map(model => ({ ...model, provider }))
  );
}

export function getKimiModel() {
  if (!KIMI_API_KEY) {
    throw new Error(
      "KIMI_API_KEY is not set. Please set the KIMI_API_KEY environment variable to use the Kimi provider."
    );
  }
  return kimi.chat(KIMI_MODEL);
}

/**
 * Get AI model instance by name
 * Supports multiple models across 3 providers for A/B testing.
 */
export function normalizeModelName(modelName?: string): string | undefined {
  if (!modelName) return undefined;

  const trimmed = modelName.trim();
  if (!trimmed) return undefined;

  // Accept incoming values from several shapes:
  // - gemini-3-flash-preview
  // - google/gemini-3-flash-preview
  // - models/gemini-2.5-flash
  // - v1beta/models/gemini-2.5-flash:generateContent
  const baseName = trimmed
    .replace(/^google\//, '')
    .replace(/^models\//, '')
    .replace(/^v\d+(?:beta)?\/models\//, '')
    .split(':')[0];

  return baseName;
}

export function getModel(modelName?: string) {
  const normalized = normalizeModelName(modelName) ?? DEFAULT_MODEL;
  // Gemini is never called (see the note at the top of this file).
  const resolvedModelName = isGeminiModelName(normalized) ? DEFAULT_MODEL : normalized;

  if (resolvedModelName === 'claude-haiku-4-5') return anthropic('claude-haiku-4-5-20251001');

  // MiniMax Models (via Anthropic-compatible endpoint)
  if (resolvedModelName === 'minimax-m2-highspeed' || resolvedModelName === 'MiniMax-M2.7-highspeed') {
    return minimax('MiniMax-M2.7-highspeed');
  }

  // OpenAI Models (3 variants)
  if (resolvedModelName === 'gpt-5-mini-2025-08-07') return openai('gpt-5-mini-2025-08-07');
  if (resolvedModelName === 'gpt-5.3-chat-latest') return openai('gpt-5.3-chat-latest');
  if (resolvedModelName === 'gpt-5.2-chat-latest') return openai('gpt-5.2-chat-latest');
  // if (resolvedModelName === 'codex-mini-latest') return openai('codex-mini-latest');

  // Kimi Models (OpenAI-compatible endpoint)
  if (resolvedModelName === 'kimi-for-coding') {
    return getKimiModel();
  }

  // DeepSeek Models (2 variants)
  if (resolvedModelName.includes('deepseek')) {
    if (resolvedModelName.includes('reasoner') || resolvedModelName.includes('r1')) {
      return deepseek('deepseek-reasoner');
    }
    return deepseek('deepseek-chat');
  }

  // Default fallback
  console.warn(`[AI] Unknown model "${modelName}". Falling back to "${DEFAULT_MODEL}".`);
  return anthropic('claude-haiku-4-5-20251001');
}
