import type { ChatMessage } from "@/lib/types";

export const LIMITS = {
  maxMessagesPerRequest: 32,
  maxMessageChars: 2_000,
  maxTotalChars: 16_000,
  maxRequestsPerMinute: 20,
} as const;

export type ValidationResult =
  | { ok: true; messages: ChatMessage[] }
  | { ok: false; error: string };

/**
 * Validates and normalises the conversation array. This is the only shape the
 * client can send; there is no user-supplied system prompt and no provider or
 * model selection from the browser.
 */
export function validateRespondBody(input: unknown): ValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const messages = (input as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return { ok: false, error: "Messages must be a non-empty array." };
  }
  if (messages.length > LIMITS.maxMessagesPerRequest) {
    return {
      ok: false,
      error: `Too many messages (max ${LIMITS.maxMessagesPerRequest}).`,
    };
  }

  const clean: ChatMessage[] = [];
  let totalChars = 0;

  for (const item of messages) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: "Each message must be an object." };
    }
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") {
      return { ok: false, error: "Message role must be user or assistant." };
    }
    if (typeof content !== "string") {
      return { ok: false, error: "Message content must be a string." };
    }
    // Strip control characters except tab/newline, then collapse whitespace.
    const cleaned = content
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) {
      return { ok: false, error: "Message content cannot be empty." };
    }
    if (cleaned.length > LIMITS.maxMessageChars) {
      return {
        ok: false,
        error: `Each message must be under ${LIMITS.maxMessageChars} characters.`,
      };
    }
    totalChars += cleaned.length;
    clean.push({ role, content: cleaned });
  }

  if (totalChars > LIMITS.maxTotalChars) {
    return { ok: false, error: "Conversation is too long for one request." };
  }
  if (clean.at(-1)?.role !== "user") {
    return {
      ok: false,
      error: "The last message must be from the user.",
    };
  }

  return { ok: true, messages: clean };
}
