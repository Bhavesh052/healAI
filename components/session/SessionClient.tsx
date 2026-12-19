"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import BrandMark from "@/components/brand/BrandMark";
import {
  CaptionsIcon,
  EndCallIcon,
  MicIcon,
  MicOffIcon,
  SoundOffIcon,
  SoundOnIcon,
} from "@/components/Icons";
import CrisisResources from "@/components/CrisisResources";
import VoiceOrb, { type OrbMode } from "@/components/VoiceOrb";
import CrisisDialog from "@/components/session/CrisisDialog";
import {
  useVoiceCall,
  type CallPhase,
  type UsedProvider,
} from "@/hooks/useVoiceCall";
import type { HealthResponse } from "@/lib/types";

const PROVIDER_LABEL: Record<string, string> = {
  groq: "Groq",
  gemini: "Google Gemini",
  mistral: "Mistral",
  demo: "Demo mode",
  safety: "Safety protocol",
};

function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getStatus(
  phase: CallPhase,
  micMuted: boolean,
): { title: string; hint: string } {
  switch (phase) {
    case "connecting":
      return {
        title: "Opening the room…",
        hint: "Allowing your microphone and getting ready.",
      };
    case "listening":
      return micMuted
        ? {
            title: "Microphone muted",
            hint: "Unmute below when you’re ready to keep talking.",
          }
        : {
            title: "I’m listening.",
            hint: "Speak naturally. Tap Done speaking when you’ve finished a thought.",
          };
    case "thinking":
      return {
        title: "Thinking…",
        hint: "Give it a moment. Your turn is still here.",
      };
    case "speaking":
      return {
        title: "HealAI is speaking",
        hint: "Tap Interrupt to stop the reply and say something.",
      };
    default:
      return { title: "Ready when you are.", hint: "" };
  }
}

function roomMode(
  health: HealthResponse | null,
  used: UsedProvider | null,
): { label: string; tone: "live" | "demo" | "safety" | "idle" } {
  if (used) {
    if (used.provider === "demo") {
      return { label: "Demo mode · scripted", tone: "demo" };
    }
    if (used.provider === "safety") {
      return { label: "Crisis support reply", tone: "safety" };
    }
    return {
      label: `Live · ${PROVIDER_LABEL[used.provider] ?? used.provider}`,
      tone: "live",
    };
  }
  if (!health) return { label: "Voice room", tone: "idle" };
  if (health.mode === "demo") {
    return { label: "Demo mode · scripted", tone: "demo" };
  }
  return {
    label: `Live · ${PROVIDER_LABEL[health.provider] ?? health.provider}`,
    tone: "live",
  };
}

function providerLine(used: UsedProvider): string {
  if (used.provider === "demo") return "Demo mode · scripted replies";
  if (used.provider === "safety") return "A crisis-support reply was shown";
  const label = PROVIDER_LABEL[used.provider] ?? used.provider;
  return `Live reply via ${label}${used.model ? ` · ${used.model}` : ""}`;
}

const LOBBY_POINTS = [
  {
    lead: "Sound on, mic ready.",
    body: " Use recent Chrome or Edge on desktop. Allow microphone access when your browser asks.",
  },
  {
    lead: "Talk in short turns.",
    body: " Say what’s on your mind, then tap Done speaking. HealAI replies aloud, then it’s your turn again.",
  },
  {
    lead: "Nothing is saved.",
    body: " No account, no transcript history. Ending the call clears it from this tab.",
  },
  {
    lead: "Not a therapist or an emergency line.",
    body: " HealAI is an AI companion. In a crisis, use the crisis support button or call your local emergency number.",
  },
];

type HealthState = "loading" | "ready" | "error";

export default function SessionClient() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthState, setHealthState] = useState<HealthState>("loading");
  const [lobbyCrisisOpen, setLobbyCrisisOpen] = useState(false);
  const [endedCrisisOpen, setEndedCrisisOpen] = useState(false);

  const loadHealth = useCallback(async () => {
    setHealthState("loading");
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      if (!response.ok) throw new Error("health failed");
      const data = (await response.json()) as HealthResponse;
      if (!data.ok) throw new Error("health not ok");
      setHealth(data);
      setHealthState("ready");
    } catch {
      setHealth(null);
      setHealthState("error");
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const call = useVoiceCall(health);

  /* ------------------------------- Lobby ------------------------------ */

  if (call.phase === "lobby") {
    const chip =
      healthState === "loading"
        ? { label: "Checking the room…", tone: "idle" as const }
        : healthState === "error" || !health
          ? { label: "Server status unavailable", tone: "idle" as const }
          : health.mode === "demo"
            ? { label: "Demo mode · scripted", tone: "demo" as const }
            : {
                label: `Live AI · ${PROVIDER_LABEL[health.provider] ?? health.provider}`,
                tone: "live" as const,
              };

    let detail: string;
    if (healthState === "loading") {
      detail = "Checking how replies are generated.";
    } else if (healthState === "error" || !health) {
      detail =
        "The server didn’t answer. Check that the app is running, then retry the status check.";
    } else if (health.mode === "demo") {
      detail =
        "No AI provider key is set on the server, so replies in this room are fixed scripts, not AI.";
    } else {
      detail = `Replies are generated live by ${
        PROVIDER_LABEL[health.provider] ?? health.provider
      }${health.model ? ` (${health.model})` : ""}.`;
    }

    return (
      <div className="sessionRoot">
        <main id="main" className="shell sessionShell">
          <header className="lobbyTop">
            <Link href="/" className="roomBrand roomBrandLink" aria-label="HealAI home">
              <BrandMark className="roomBrandMark" />
              <span>
                HealAI<span className="roomBrandDot" aria-hidden="true">.</span>
              </span>
            </Link>
          </header>
          <section className="ts-spotlight lobby" aria-labelledby="lobby-title">
            <h1 id="lobby-title" className="title">
              What’s on your mind?
            </h1>

            <div className="scope">
              <span className="modeChip" data-tone={chip.tone}>
                <span className="modeChipDot" aria-hidden="true" />
                {chip.label}
              </span>
              <span className="scopeDetail" role="status" aria-live="polite">
                {detail}
              </span>
              <Link href="/" className="backLink">
                Back to home
              </Link>
            </div>

            <div className="work lobbyWork">
              <div className="orbStage lobbyOrb" aria-hidden="true">
                <VoiceOrb mode="idle" />
              </div>
              <p className="lobbyStatus">
                A voice room, open for a few minutes.
              </p>
              {call.setupError ? (
                <p className="lobbyError" role="alert">
                  {call.setupError}
                </p>
              ) : null}
            </div>

            <div className="detail lobbyDetail">
              <h2 className="detailTitle">Before you start</h2>
              <ul className="lobbyList">
                {LOBBY_POINTS.map((point) => (
                  <li key={point.lead}>
                    <strong>{point.lead}</strong>
                    {point.body}
                  </li>
                ))}
              </ul>
            </div>

            <div className="actions lobbyActions">
              <button
                type="button"
                className="btn btnAccent startButton"
                onClick={() => void call.startCall()}
                disabled={healthState !== "ready"}
              >
                Start the call
              </button>
              <button
                type="button"
                className="btn btnQuietDark"
                onClick={() => setLobbyCrisisOpen(true)}
              >
                Crisis support
              </button>
              {healthState === "error" ? (
                <button
                  type="button"
                  className="textButtonDark"
                  onClick={() => void loadHealth()}
                >
                  Retry status check
                </button>
              ) : null}
            </div>
          </section>
        </main>

        <CrisisDialog
          open={lobbyCrisisOpen}
          onDismiss={() => setLobbyCrisisOpen(false)}
        />
      </div>
    );
  }

  /* ------------------------------- Ended ------------------------------ */

  if (call.phase === "ended") {
    const errored = Boolean(call.finalError);
    return (
      <div className="sessionRoot endedRoot">
        <header className="roomTop shell">
          <Link href="/" className="roomBrand roomBrandLink" aria-label="HealAI home">
            <BrandMark className="roomBrandMark" />
            <span>
              HealAI<span className="roomBrandDot" aria-hidden="true">.</span>
            </span>
          </Link>
          <span className="modeChip" data-tone="idle">
            <span className="modeChipDot" aria-hidden="true" />
            Call ended
          </span>
        </header>

        <main id="main" className="shell endedMain">
          <div className="endedIntro">
            <h1 className="endedTitle">
              {errored ? "The call stopped." : "You said it out loud."}
            </h1>
            <p className="endedLead">
              {errored
                ? call.finalError
                : "That took something. Nothing from this call has been saved — when you close this tab, it’s gone."}
            </p>
            <p className="endedMeta">
              <span>Duration {formatElapsed(call.elapsed)}</span>
              {call.usedProvider ? (
                <span>{providerLine(call.usedProvider)}</span>
              ) : null}
            </p>
            <div className="endedActions">
              <button
                type="button"
                className="btn btnAccent"
                onClick={() => void call.startCall()}
              >
                Start another call
              </button>
              <Link href="/" className="btn btnQuietDark">
                Back to home
              </Link>
              <button
                type="button"
                className="btn btnQuietDark"
                onClick={() => setEndedCrisisOpen(true)}
              >
                Crisis support
              </button>
            </div>
          </div>

          <aside className="endedSupport" aria-labelledby="ended-support-title">
            <h2 id="ended-support-title" className="endedSupportTitle">
              Talk to a person, not an app.
            </h2>
            <p className="endedSupportText">
              These lines are free and open now. You don’t have to be in crisis
              to call.
            </p>
            <CrisisResources
              tone="light"
              showEmergencyNote={false}
              headingLevel="h3"
            />
          </aside>
        </main>

        <CrisisDialog
          open={endedCrisisOpen}
          onDismiss={() => setEndedCrisisOpen(false)}
        />
      </div>
    );
  }

  /* -------------------------------- Room ------------------------------ */

  const status = getStatus(call.phase, call.micMuted);
  const orbMode: OrbMode =
    call.phase === "connecting"
      ? "connecting"
      : call.phase === "listening"
        ? call.micMuted
          ? "muted"
          : "listening"
        : call.phase === "thinking"
          ? "thinking"
          : call.phase === "speaking"
            ? "speaking"
            : "idle";

  const mode = roomMode(health, call.usedProvider);
  const activeModel = call.usedProvider?.model ?? health?.model ?? undefined;

  let turnControl: ReactNode = null;
  if (call.phase === "connecting") {
    turnControl = (
      <button type="button" className="turnButton" disabled>
        Connecting…
      </button>
    );
  } else if (call.phase === "listening" && !call.micMuted) {
    turnControl = (
      <button
        type="button"
        className="turnButton"
        onClick={call.finishListening}
      >
        Done speaking
      </button>
    );
  } else if (call.phase === "speaking") {
    turnControl = (
      <button
        type="button"
        className="turnButton"
        onClick={call.interruptSpeech}
      >
        Interrupt
      </button>
    );
  }

  const hasCaptions =
    Boolean(call.captions.user) || Boolean(call.captions.assistant);

  return (
    <div className="sessionRoot roomRoot">
      <header className="roomTop shell">
        <span className="roomBrand">
          <BrandMark className="roomBrandMark" />
          <span>
            HealAI<span className="roomBrandDot" aria-hidden="true">.</span>
          </span>
        </span>
        <div className="roomTopRight">
          <span
            className="modeChip"
            data-tone={mode.tone}
            title={activeModel}
          >
            <span className="modeChipDot" aria-hidden="true" />
            {mode.label}
          </span>
          <span
            className="timer"
            aria-label={`Call duration ${formatElapsed(call.elapsed)}`}
          >
            {formatElapsed(call.elapsed)}
          </span>
        </div>
      </header>

      <main id="main" className="roomMain">
        <div className="orbStage roomOrb" data-mode={orbMode}>
          <VoiceOrb mode={orbMode} analyser={call.analyser} />
        </div>

        <div className="roomStatusWrap" role="status" aria-live="polite">
          <h1 className="roomStatus">{status.title}</h1>
          <p className="roomHint">{status.hint}</p>
        </div>

        <div className="turnSlot">{turnControl}</div>

        {call.notice ? (
          <p className={`roomNotice roomNotice--${call.notice.tone}`}>
            {call.notice.text}
          </p>
        ) : null}

        {call.captionsOn ? (
          <div className="captions" aria-live="polite" aria-label="Live captions">
            {call.captions.user ? (
              <p className="captionLine">
                <span className="captionWho">You</span>
                {call.captions.user}
              </p>
            ) : null}
            {call.captions.assistant ? (
              <p className="captionLine">
                <span className="captionWho captionWho--ai">HealAI</span>
                {call.captions.assistant}
              </p>
            ) : null}
            {!hasCaptions ? (
              <p className="captionEmpty">
                Captions will appear here as you talk. They are never saved.
              </p>
            ) : null}
          </div>
        ) : null}
      </main>

      <footer className="roomFooter">
        <div className="shell roomControls">
          <div className="controls" role="group" aria-label="Call controls">
            <button
              type="button"
              className={`control${call.micMuted ? " control--warn" : ""}`}
              onClick={call.toggleMic}
            >
              {call.micMuted ? <MicOffIcon /> : <MicIcon />}
              <span>{call.micMuted ? "Unmute mic" : "Mute mic"}</span>
            </button>

            <button
              type="button"
              className={`control${call.speakerOn ? "" : " control--warn"}`}
              onClick={call.toggleSpeaker}
            >
              {call.speakerOn ? <SoundOnIcon /> : <SoundOffIcon />}
              <span>{call.speakerOn ? "Sound on" : "Sound off"}</span>
            </button>

            <button
              type="button"
              className={`control${call.captionsOn ? " control--selected" : ""}`}
              onClick={call.toggleCaptions}
            >
              <CaptionsIcon />
              <span>{call.captionsOn ? "Captions on" : "Captions off"}</span>
            </button>

            <button
              type="button"
              className="control controlSupport"
              onClick={call.openCrisisManually}
            >
              <span>Crisis support</span>
            </button>

            <button
              type="button"
              className="control controlEnd"
              onClick={call.endCall}
            >
              <EndCallIcon />
              <span>End call</span>
            </button>
          </div>

          <p className="controlsNote">
            {call.captionsOn
              ? "Captions are live and never saved."
              : "Voice only. Nothing from this call is saved by HealAI."}
          </p>
        </div>
      </footer>

      <CrisisDialog
        open={call.crisisOpen}
        onDismiss={call.dismissCrisis}
        onEndCall={call.endCall}
      />
    </div>
  );
}
