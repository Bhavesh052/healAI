import { NextResponse } from "next/server";
import { getProviderSnapshot } from "@/lib/server/llm";
import { LIMITS } from "@/lib/server/validate";
import type { HealthResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await getProviderSnapshot();
    const body: HealthResponse = {
      ok: true,
      version: "1.0.0",
      mode: snapshot.mode,
      provider: snapshot.provider,
      model: snapshot.model,
      providers: snapshot.providers,
      speech: {
        input: "browser-speech-recognition",
        output: "browser-speech-synthesis",
      },
      limits: {
        maxMessagesPerRequest: LIMITS.maxMessagesPerRequest,
        maxMessageChars: LIMITS.maxMessageChars,
        maxRequestsPerMinute: LIMITS.maxRequestsPerMinute,
      },
    };
    return NextResponse.json(body, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Health check failed.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
