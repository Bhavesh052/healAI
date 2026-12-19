"use client";

import { useEffect, useState } from "react";
import type { HealthResponse } from "@/lib/types";

const PROVIDER_LABEL: Record<string, string> = {
  groq: "Groq",
  gemini: "Google Gemini",
  mistral: "Mistral",
};

type ModeState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; health: HealthResponse };

/**
 * Small, honest status line under the hero call to action. Tells a visitor
 * whether live AI replies are configured on the server or whether the site
 * is running in labelled demo mode.
 */
export default function ModeNote() {
  const [state, setState] = useState<ModeState>({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("health failed");
        return res.json() as Promise<HealthResponse>;
      })
      .then((health) => {
        if (!alive) return;
        setState(health.ok ? { kind: "ready", health } : { kind: "error" });
      })
      .catch(() => {
        if (alive) setState({ kind: "error" });
      });
    return () => {
      alive = false;
    };
  }, []);

  let tone: "live" | "demo" | "idle" = "idle";
  let text = "Checking whether live AI replies are on…";

  if (state.kind === "error") {
    text = "Couldn’t reach the server for its status.";
  } else if (state.kind === "ready") {
    if (state.health.mode === "demo") {
      tone = "demo";
      text = "Demo mode: replies are scripted, not AI.";
    } else {
      tone = "live";
      const label =
        PROVIDER_LABEL[state.health.provider] ?? state.health.provider;
      text = `Live AI replies via ${label}${
        state.health.model ? ` · ${state.health.model}` : ""
      }.`;
    }
  }

  return (
    <p className="modeNote" data-tone={tone} role="status" aria-live="polite">
      <span className="modeNoteDot" aria-hidden="true" />
      <span>{text}</span>
    </p>
  );
}
