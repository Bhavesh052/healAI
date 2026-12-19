import { createHash } from "node:crypto";
import type {
  ChatMessage,
  ProviderId,
  ProviderInfo,
} from "@/lib/types";
import { SYSTEM_PROMPT } from "./prompt";

export interface ProviderConfig {
  id: ProviderId;
  label: string;
  apiKey: string;
  baseUrl: string;
  envModel: string;
  fallbackModels: string[];
}

const PROVIDER_ORDER: ProviderId[] = ["groq", "gemini", "mistral"];

const PROVIDER_DEFAULTS: Record<
  ProviderId,
  { label: string; baseUrl: string; envKey: string; envModel: string }
> = {
  groq: {
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    envKey: "GROQ_API_KEY",
    envModel: "GROQ_MODEL",
  },
  gemini: {
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    envKey: "GEMINI_API_KEY",
    envModel: "GEMINI_MODEL",
  },
  mistral: {
    label: "Mistral",
    baseUrl: "https://api.mistral.ai/v1",
    envKey: "MISTRAL_API_KEY",
    envModel: "MISTRAL_MODEL",
  },
};

/**
 * Preferred models are only used when the provider's live /models list does
 * not include anything better, or when discovery fails. Free tiers and model
 * names change often, so runtime discovery is the source of truth.
 */
const PREFERRED_MODELS: Record<ProviderId, string[]> = {
  groq: [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
    "llama-3.1-8b-instant",
    "llama-3.3-70b-versatile",
  ],
  gemini: [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-helium",
    "gemini-3-flash-preview",
    "gemini-2.5-flash-lite",
    "gemini-flash-latest",
    "gemini-2.5-flash",
  ],
  mistral: [
    "mistral-small-latest",
    "mistral-small-4-0-26-03",
    "mistral-5-nano",
    "mistral-5-flash",
    "ministral-8b-latest",
    "open-mistral-nemo",
    "mistral-large-latest",
  ],
};

const NON_CHAT_MODEL_RE: Record<ProviderId, RegExp> = {
  groq: /whisper|tts|guard|orpheus|embed|moderation|audio|realtime|transcribe|compound|vision/i,
  gemini:
    /image|imagen|tts|audio|live|embedding|robotics|computer|veo|lyria|deep-research|antigravity|nano-banana|omni|genie|decision|transcribe|gemma/i,
  mistral:
    /embed|moderation|ocr|voxtral|transcribe|tts|audio|realtime|codestral|devstral|magistral|timestral|crash|clipstral|shieldstral/i,
};

const MAX_HISTORY_MESSAGES = 20;
const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;
const MODEL_FAILURE_CACHE_TTL_MS = 60 * 1000;
const OVERALL_DEADLINE_MS = 30_000;

interface ModelCacheEntry {
  models: string[];
  expiresAt: number;
}

const modelCache = new Map<string, ModelCacheEntry>();

function readEnv(name: string): string {
  return (process.env[name] ?? "").trim();
}

function isProviderId(value: string): value is ProviderId {
  return value === "groq" || value === "gemini" || value === "mistral";
}

function buildConfig(id: ProviderId): ProviderConfig {
  const defaults = PROVIDER_DEFAULTS[id];
  return {
    id,
    label: defaults.label,
    apiKey: readEnv(defaults.envKey),
    baseUrl: defaults.baseUrl,
    envModel: readEnv(defaults.envModel),
    fallbackModels: PREFERRED_MODELS[id],
  };
}

/**
 * Providers that may be used for a live reply, in order.
 * `LLM_PROVIDER=auto` (default) tries every configured provider in the order
 * groq → gemini → mistral. An explicit value like `gemini,groq` restricts
 * the order to those providers.
 */
export function getConfiguredProviders(): ProviderConfig[] {
  const setting = readEnv("LLM_PROVIDER").toLowerCase();
  let order = PROVIDER_ORDER;
  if (setting && setting !== "auto") {
    const requested = setting
      .split(/[\s,]+/)
      .filter(isProviderId);
    if (requested.length > 0) order = Array.from(new Set(requested));
  }
  return order.map(buildConfig).filter((config) => config.apiKey.length > 0);
}

export function isChatModel(id: ProviderId, model: string): boolean {
  if (!model || NON_CHAT_MODEL_RE[id].test(model)) return false;
  if (id === "gemini" && !model.startsWith("gemini-")) return false;
  return true;
}

function geminiRank(model: string): number {
  const previewPenalty = /preview|exp/i.test(model) ? 2 : 0;
  if (/flash-lite/i.test(model)) return 0 + previewPenalty;
  if (/helium/i.test(model)) return 1 + previewPenalty;
  if (/flash/i.test(model)) return 2 + previewPenalty;
  if (/pro/i.test(model)) return 4 + previewPenalty;
  return 3 + previewPenalty;
}

/**
 * Ordered model candidates for a provider. Exported for unit tests.
 */
export function buildCandidateModels(
  id: ProviderId,
  envModel: string,
  discovered: string[],
  limit = 3,
): string[] {
  const unique = (values: string[]) =>
    Array.from(new Set(values.map((v) => v.trim()).filter(Boolean)));

  let ordered: string[];
  if (discovered.length > 0) {
    const preferred = PREFERRED_MODELS[id].filter((m) =>
      discovered.includes(m),
    );
    let others = discovered.filter(
      (m) => isChatModel(id, m) && !preferred.includes(m),
    );
    if (id === "gemini") {
      others = others.sort(
        (a, b) => geminiRank(a) - geminiRank(b) || a.localeCompare(b),
      );
    }
    ordered = [...preferred, ...others];
  } else {
    ordered = [...PREFERRED_MODELS[id]];
  }

  return unique([envModel, ...ordered]).slice(0, limit);
}

async function discoverModels(config: ProviderConfig): Promise<string[]> {
  const keyHash = createHash("sha256")
    .update(config.apiKey)
    .digest("hex")
    .slice(0, 16);
  const cacheKey = `${config.id}:${keyHash}`;
  const cached = modelCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.models;

  try {
    const response = await fetch(`${config.baseUrl}/models`, {
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`models ${response.status}`);
    const payload = (await response.json()) as {
      data?: Array<{ id?: unknown }>;
    };
    const models = Array.isArray(payload.data)
      ? payload.data
          .map((item) => (typeof item?.id === "string" ? item.id : ""))
          .filter((id) => id.length > 0)
      : [];
    modelCache.set(cacheKey, {
      models,
      expiresAt:
        Date.now() +
        (models.length > 0 ? MODEL_CACHE_TTL_MS : MODEL_FAILURE_CACHE_TTL_MS),
    });
    return models;
  } catch {
    modelCache.set(cacheKey, {
      models: [],
      expiresAt: Date.now() + MODEL_FAILURE_CACHE_TTL_MS,
    });
    return [];
  }
}

async function resolveCandidateModels(
  config: ProviderConfig,
  limit = 3,
): Promise<string[]> {
  const discovered = await discoverModels(config);
  return buildCandidateModels(config.id, config.envModel, discovered, limit);
}

/**
 * Lightweight status for the UI. Only asks the active provider for its model
 * list, so it stays cheap and never makes a billable completion request.
 */
export async function getProviderSnapshot(): Promise<{
  mode: "live" | "demo";
  provider: ProviderId | "demo";
  model: string | null;
  providers: ProviderInfo[];
}> {
  const active = getConfiguredProviders();
  const enabledIds = new Set(active.map((c) => c.id));
  const configs = PROVIDER_ORDER.map(buildConfig);

  const providers = await Promise.all(
    configs.map(async (config): Promise<ProviderInfo> => {
      const hasKey = config.apiKey.length > 0;
      if (!hasKey) return { id: config.id, configured: false, model: null };
      if (enabledIds.has(config.id)) {
        const models = await resolveCandidateModels(config, 1);
        return { id: config.id, configured: true, model: models[0] ?? null };
      }
      return { id: config.id, configured: true, model: config.envModel || null };
    }),
  );

  const first = active[0];
  if (!first) {
    return { mode: "demo", provider: "demo", model: null, providers };
  }
  const firstInfo = providers.find((p) => p.id === first.id);
  return {
    mode: "live",
    provider: first.id,
    model: firstInfo?.model ?? null,
    providers,
  };
}

class ProviderCallError extends Error {
  status: number | null;
  fatal: boolean;
  rateLimited: boolean;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = "ProviderCallError";
    this.status = status;
    this.fatal = status === 401 || status === 403;
    this.rateLimited = status === 429;
  }
}

function extractContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          const text = (part as { text?: unknown }).text;
          return typeof text === "string" ? text : "";
        }
        return "";
      })
      .join(" ");
  }
  return "";
}

async function callChatCompletion(
  config: ProviderConfig,
  model: string,
  messages: ChatMessage[],
  timeoutMs: number,
): Promise<string> {
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      ...messages.slice(-MAX_HISTORY_MESSAGES),
    ],
    max_tokens: 400,
    stream: false,
  };

  if (config.id === "groq") {
    body.temperature = 0.65;
    body.top_p = 0.9;
    if (/gpt-oss/i.test(model)) body.reasoning_effort = "low";
  } else if (config.id === "mistral") {
    body.temperature = 0.65;
  }
  // Gemini 3 models are tuned for their default temperature; leave it unset.

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch {
    throw new ProviderCallError("network or timeout", null);
  }

  if (!response.ok) {
    // Consume a bounded amount of the body so the connection can close, but
    // never log it: provider errors can echo request content.
    try {
      await response.text();
    } catch {
      // ignore
    }
    throw new ProviderCallError(
      `provider returned ${response.status}`,
      response.status,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ProviderCallError("invalid JSON from provider", null);
  }

  const choices = (payload as { choices?: unknown }).choices;
  const first = Array.isArray(choices) ? choices[0] : undefined;
  const message =
    first && typeof first === "object"
      ? (first as { message?: { content?: unknown } }).message
      : undefined;
  const text = extractContent(message?.content);
  if (!text.trim()) throw new ProviderCallError("empty completion", null);
  return text;
}

/**
 * Turns a model's output into plain spoken text. Models occasionally ignore
 * the "no markdown" rule, so we strip the most common offenders before TTS.
 */
export function cleanReply(raw: string): string {
  let text = raw.replace(/\r\n/g, "\n");

  // Reasoning tags some open-weight models emit inline.
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, " ");
  text = text.replace(/^[\s\S]*?<\/think>/i, " ");

  // Fenced code blocks: keep inner text rather than dropping the whole reply.
  text = text.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, " $1 ");
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  text = text.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)/gm, "");
  text = text.replace(
    /\[(?:pause|breathe|softly|smil(?:e|ing)|laughs?|sighs?|whispers?)\]/gi,
    " ",
  );
  text = text.replace(/\*\*([^*]+)\*\*/g, "$1");
  text = text.replace(/__([^_]+)__/g, "$1");
  text = text.replace(/[*_`~#>|]/g, "");
  text = text.replace(/\p{Extended_Pictographic}/gu, "");
  text = text.replace(/^\s*(?:HealAI|Assistant|AI|Therapist)\s*:\s*/i, "");
  text = text.replace(/\s+([.,!?;:])/g, "$1");
  text = text.replace(/\s+/g, " ").trim();

  const MAX_CHARS = 1_100;
  if (text.length > MAX_CHARS) {
    const slice = text.slice(0, MAX_CHARS);
    const lastStop = Math.max(
      slice.lastIndexOf(". "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf("! "),
    );
    if (lastStop > 300) {
      text = slice.slice(0, lastStop + 1).trim();
    } else {
      text =
        slice.replace(/\s+\S*$/, "").replace(/[,;:\s]+$/, "") + ".";
    }
  }

  return text.trim();
}

export interface LiveReply {
  reply: string;
  provider: ProviderId;
  model: string;
}

/**
 * Try each configured provider/model in order. Returns null if none produced a
 * usable reply; the route then returns a clean 502 so the client can speak its
 * own short recovery line.
 */
export async function generateLiveReply(
  messages: ChatMessage[],
): Promise<LiveReply | null> {
  const configs = getConfiguredProviders();
  const startedAt = Date.now();

  for (const config of configs) {
    if (Date.now() - startedAt > OVERALL_DEADLINE_MS) break;
    const models = await resolveCandidateModels(config, 3);
    for (const model of models) {
      const remaining = OVERALL_DEADLINE_MS - (Date.now() - startedAt);
      if (remaining < 1_500) break;
      try {
        const raw = await callChatCompletion(
          config,
          model,
          messages,
          Math.min(18_000, remaining),
        );
        const reply = cleanReply(raw);
        if (reply) return { reply, provider: config.id, model };
      } catch (error) {
        if (error instanceof ProviderCallError) {
          // A bad key or rate limit affects the whole provider, so move on.
          if (error.fatal || error.rateLimited) break;
          // A model-specific 4xx/5xx/timeout: try the next candidate model.
          continue;
        }
        continue;
      }
    }
  }

  return null;
}

/** Test helper: forget discovered model lists. */
export function clearModelCache(): void {
  modelCache.clear();
}
