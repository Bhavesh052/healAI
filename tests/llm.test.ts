import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  buildCandidateModels,
  cleanReply,
  clearModelCache,
  generateLiveReply,
  getConfiguredProviders,
  getProviderSnapshot,
  isChatModel,
} from "@/lib/server/llm";

const ENV_KEYS = [
  "LLM_PROVIDER",
  "GROQ_API_KEY",
  "GROQ_MODEL",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "MISTRAL_API_KEY",
  "MISTRAL_MODEL",
] as const;

const realFetch = globalThis.fetch;
let savedEnv: Record<string, string | undefined> = {};

function clearEnv() {
  for (const key of ENV_KEYS) delete process.env[key];
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface RecordedCall {
  url: string;
  body?: {
    model?: string;
    messages?: Array<{ role: string; content: string }>;
    max_tokens?: number;
    temperature?: number;
  };
}

function mockFetch(
  handler: (url: string, body?: RecordedCall["body"]) => Response | Promise<Response>,
): RecordedCall[] {
  const calls: RecordedCall[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const body =
      typeof init?.body === "string"
        ? (JSON.parse(init.body) as RecordedCall["body"])
        : undefined;
    calls.push({ url, body });
    return handler(url, body);
  }) as typeof fetch;
  return calls;
}

function completion(text: string) {
  return jsonResponse({ choices: [{ message: { role: "assistant", content: text } }] });
}

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  clearEnv();
  clearModelCache();
});

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  clearModelCache();
});

test("provider order follows auto or the explicit LLM_PROVIDER list", () => {
  process.env.GROQ_API_KEY = "groq-key";
  process.env.GEMINI_API_KEY = "gemini-key";
  process.env.MISTRAL_API_KEY = "mistral-key";

  assert.deepEqual(
    getConfiguredProviders().map((p) => p.id),
    ["groq", "gemini", "mistral"],
  );

  process.env.LLM_PROVIDER = "mistral, groq";
  assert.deepEqual(
    getConfiguredProviders().map((p) => p.id),
    ["mistral", "groq"],
  );

  process.env.LLM_PROVIDER = "gemini";
  assert.deepEqual(
    getConfiguredProviders().map((p) => p.id),
    ["gemini"],
  );

  process.env.LLM_PROVIDER = "auto";
  process.env.GROQ_API_KEY = "";
  assert.deepEqual(
    getConfiguredProviders().map((p) => p.id),
    ["gemini", "mistral"],
  );
});

test("candidate models put env overrides first and filter out non-chat models", () => {
  assert.deepEqual(
    buildCandidateModels("groq", "custom/model", ["openai/gpt-oss-120b"], 3),
    ["custom/model", "openai/gpt-oss-120b"],
  );

  assert.deepEqual(
    buildCandidateModels(
      "groq",
      "",
      ["whisper-large-v3", "openai/gpt-oss-120b", "openai/gpt-oss-20b", "playai-tts"],
      3,
    ),
    ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
  );

  assert.deepEqual(
    buildCandidateModels(
      "gemini",
      "",
      [
        "gemini-2.5-pro",
        "gemini-3-flash-preview",
        "gemini-3.5-flash-lite",
        "gemma-3-27b-it",
        "text-embedding-004",
      ],
      3,
    ),
    ["gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-2.5-pro"],
  );

  // Without discovery, fall back to the built-in preference list.
  assert.deepEqual(buildCandidateModels("groq", "", [], 2), [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
  ]);
});

test("isChatModel rejects non-chat endpoints", () => {
  assert.equal(isChatModel("groq", "openai/gpt-oss-120b"), true);
  assert.equal(isChatModel("groq", "whisper-large-v3"), false);
  assert.equal(isChatModel("gemini", "gemini-3.5-flash-lite"), true);
  assert.equal(isChatModel("gemini", "gemma-3-27b-it"), false);
  assert.equal(isChatModel("mistral", "mistral-small-latest"), true);
  assert.equal(isChatModel("mistral", "mistral-embed"), false);
});

test("cleanReply strips markdown, reasoning tags, labels and emoji", () => {
  assert.equal(cleanReply("  **Hello** there.  "), "Hello there.");
  assert.equal(
    cleanReply(
      `${"<thi"}nk>I should stay calm. Let me think about this.${"</thi"}nk>\n\nHi there, I hear you.`,
    ),
    "Hi there, I hear you.",
  );
  assert.equal(cleanReply("## Heading\n- one\n- two"), "Heading one two");
  assert.equal(cleanReply("I hear you \u{1F60A}."), "I hear you.");
  assert.equal(cleanReply("[softly] It's okay."), "It's okay.");
  assert.equal(cleanReply("Assistant: I hear you."), "I hear you.");
  assert.equal(cleanReply("```text\nBreathe in.\nBreathe out.\n```"), "Breathe in. Breathe out.");
});

test("cleanReply trims very long output at a sentence boundary", () => {
  const long = Array.from(
    { length: 80 },
    (_, i) => `This is sentence number ${i} and it keeps going for a while.`,
  ).join(" ");
  const cleaned = cleanReply(long);
  assert.ok(cleaned.length <= 1_100, `length was ${cleaned.length}`);
  assert.ok(cleaned.length > 300);
  assert.match(cleaned, /[.!?]$/);
});

test("no keys configured means clearly labelled demo mode", async () => {
  const snapshot = await getProviderSnapshot();
  assert.equal(snapshot.mode, "demo");
  assert.equal(snapshot.provider, "demo");
  assert.equal(snapshot.model, null);
  assert.equal(
    snapshot.providers.every((p) => p.configured === false),
    true,
  );
  assert.equal(getConfiguredProviders().length, 0);
});

test("health snapshot reports the live provider and discovered model", async () => {
  process.env.GEMINI_API_KEY = "gemini-key";
  const calls = mockFetch((url) => {
    if (url.endsWith("/models")) {
      return jsonResponse({
        data: [{ id: "gemini-2.5-pro" }, { id: "gemini-3.5-flash-lite" }],
      });
    }
    throw new Error(`unexpected ${url}`);
  });

  const snapshot = await getProviderSnapshot();
  assert.equal(snapshot.mode, "live");
  assert.equal(snapshot.provider, "gemini");
  assert.equal(snapshot.model, "gemini-3.5-flash-lite");
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /generativelanguage\.googleapis\.com/);
});

test("generateLiveReply falls through from a rate-limited provider to the next", async () => {
  process.env.GROQ_API_KEY = "groq-key";
  process.env.GEMINI_API_KEY = "gemini-key";
  process.env.LLM_PROVIDER = "auto";

  const calls = mockFetch((url, body) => {
    if (url.endsWith("/models")) {
      if (url.includes("groq.com")) {
        return jsonResponse({ data: [{ id: "openai/gpt-oss-120b" }] });
      }
      return jsonResponse({
        data: [{ id: "gemini-3.5-flash-lite" }, { id: "gemini-2.5-pro" }],
      });
    }
    if (url.includes("groq.com")) return jsonResponse({ error: "rate" }, 429);
    assert.equal(body?.model, "gemini-3.5-flash-lite");
    return completion("  **I hear you.** That sounds heavy.  ");
  });

  const result = await generateLiveReply([
    { role: "user", content: "I had a rough day." },
  ]);

  assert.ok(result);
  assert.equal(result.provider, "gemini");
  assert.equal(result.model, "gemini-3.5-flash-lite");
  assert.equal(result.reply, "I hear you. That sounds heavy.");

  const chatCalls = calls.filter((c) => c.url.endsWith("/chat/completions"));
  assert.equal(chatCalls.length, 2);
  assert.equal(chatCalls[0].body?.model, "openai/gpt-oss-120b");
  assert.equal(chatCalls[1].body?.model, "gemini-3.5-flash-lite");
  assert.equal(chatCalls[1].body?.messages?.[0].role, "system");
  assert.match(chatCalls[1].body?.messages?.[0].content ?? "", /not a licensed therapist/i);
  assert.equal(chatCalls[1].body?.messages?.at(-1)?.content, "I had a rough day.");
});

test("generateLiveReply tries the next model when the first one errors", async () => {
  process.env.GROQ_API_KEY = "groq-key";

  const calls = mockFetch((url, body) => {
    if (url.endsWith("/models")) {
      return jsonResponse({
        data: [{ id: "openai/gpt-oss-120b" }, { id: "openai/gpt-oss-20b" }],
      });
    }
    if (body?.model === "openai/gpt-oss-120b") {
      return jsonResponse({ error: "model unavailable" }, 503);
    }
    return completion("Take a slow breath. I'm here.");
  });

  const result = await generateLiveReply([{ role: "user", content: "I'm overwhelmed." }]);
  assert.ok(result);
  assert.equal(result.model, "openai/gpt-oss-20b");
  assert.equal(
    calls.filter((c) => c.url.endsWith("/chat/completions")).length,
    2,
  );
});

test("generateLiveReply gives up cleanly on bad credentials or network failure", async () => {
  process.env.GROQ_API_KEY = "bad-key";
  process.env.GEMINI_API_KEY = "bad-key-2";

  const calls = mockFetch(() => jsonResponse({ error: "unauthorized" }, 401));
  const result = await generateLiveReply([{ role: "user", content: "Hello" }]);
  assert.equal(result, null);
  // 401 is provider-wide: each provider is tried once, then skipped.
  const chatCalls = calls.filter((c) => c.url.endsWith("/chat/completions"));
  assert.equal(chatCalls.length, 2);
  assert.equal(chatCalls[0].body?.model, "openai/gpt-oss-120b");
  assert.equal(chatCalls[1].body?.model, "gemini-3.5-flash-lite");

  clearModelCache();
  globalThis.fetch = (async () => {
    throw new TypeError("network down");
  }) as typeof fetch;
  const offline = await generateLiveReply([{ role: "user", content: "Hello" }]);
  assert.equal(offline, null);
});

test("model discovery results are cached between calls", async () => {
  process.env.GROQ_API_KEY = "groq-key";
  const calls = mockFetch((url) => {
    if (url.endsWith("/models")) {
      return jsonResponse({ data: [{ id: "openai/gpt-oss-20b" }] });
    }
    return completion("Hello.");
  });

  await generateLiveReply([{ role: "user", content: "One" }]);
  await generateLiveReply([{ role: "user", content: "Two" }]);

  assert.equal(calls.filter((c) => c.url.endsWith("/models")).length, 1);
  assert.equal(calls.filter((c) => c.url.endsWith("/chat/completions")).length, 2);
});
