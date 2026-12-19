import { NextResponse, type NextRequest } from "next/server";
import { buildDemoReply } from "@/lib/server/demo";
import {
  generateLiveReply,
  getConfiguredProviders,
} from "@/lib/server/llm";
import { checkRateLimit } from "@/lib/server/rateLimit";
import {
  buildCrisisReply,
  checkConversationForCrisis,
} from "@/lib/server/safety";
import {
  LIMITS,
  validateRespondBody,
} from "@/lib/server/validate";
import type { ApiError, RespondResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RATE_WINDOW_MS = 60_000;
const NO_STORE = { "Cache-Control": "no-store" };

function jsonError(
  status: number,
  code: ApiError["code"],
  error: string,
  extraHeaders?: Record<string, string>,
) {
  return NextResponse.json<ApiError>(
    { error, code },
    { status, headers: { ...NO_STORE, ...extraHeaders } },
  );
}

function clientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(request: NextRequest) {
  // Reject oversized bodies before parsing JSON.
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 64_000) {
    return jsonError(413, "payload_too_large", "Request body is too large.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid_request", "Request body must be valid JSON.");
  }

  const validated = validateRespondBody(body);
  if (!validated.ok) {
    return jsonError(400, "invalid_request", validated.error);
  }
  const { messages } = validated;

  const limit = checkRateLimit(
    clientKey(request),
    LIMITS.maxRequestsPerMinute,
    RATE_WINDOW_MS,
  );
  if (!limit.allowed) {
    const retryAfter = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000));
    return jsonError(
      429,
      "rate_limited",
      "You're going a little fast. Take a breath and try again in a moment.",
      { "Retry-After": String(retryAfter) },
    );
  }

  // Layer 1: deterministic crisis protocol. Runs before any provider call so
  // it works in demo mode, with a missing key, or while a provider is down.
  const crisisCheck = checkConversationForCrisis(messages);
  if (crisisCheck.crisis) {
    const response: RespondResponse = {
      reply: buildCrisisReply(crisisCheck.priorCrisisTurns),
      provider: "safety",
      model: "crisis-protocol",
      mode: "safety",
      crisis: true,
    };
    return NextResponse.json(response, { headers: NO_STORE });
  }

  const liveProviders = getConfiguredProviders();

  // No provider configured: clearly labelled scripted demo.
  if (liveProviders.length === 0) {
    const response: RespondResponse = {
      reply: buildDemoReply(messages),
      provider: "demo",
      model: "scripted-demo",
      mode: "demo",
      crisis: false,
    };
    return NextResponse.json(response, { headers: NO_STORE });
  }

  // Layer 2: live model reply. The system prompt carries the softer safety
  // instructions; the deterministic layer above already caught explicit risk.
  const live = await generateLiveReply(messages);
  if (!live) {
    return jsonError(
      502,
      "server_error",
      "The AI provider did not answer. Check the server's API key and provider status, then try again.",
    );
  }

  const response: RespondResponse = {
    reply: live.reply,
    provider: live.provider,
    model: live.model,
    mode: "live",
    crisis: false,
  };
  return NextResponse.json(response, { headers: NO_STORE });
}
