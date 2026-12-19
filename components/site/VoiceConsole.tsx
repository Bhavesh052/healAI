"use client";

import { useEffect, useRef, useState } from "react";
import { PlayIcon, StopIcon } from "@/components/Icons";
import VoiceOrb from "@/components/VoiceOrb";
import {
  browserSupportsVoiceOutput,
  speakText,
  SPEECH_RATE,
  type SpeechHandle,
} from "@/lib/voice";

const SAMPLE_REPLY =
  "It sounds like your mind is still trying to finish a conversation that hurt you. What would it be like to set that down for tonight?";

type SampleState = "idle" | "playing" | "done" | "error";

const STATUS_TEXT: Record<SampleState, string> = {
  idle: "About ten seconds, spoken aloud.",
  playing: "Playing the sample…",
  done: "That is the kind of voice you will hear.",
  error: "Audio could not play in this browser.",
};

/**
 * Landing-page preview of the voice room: a real "Hear a sample" button that
 * uses the same browser speech engine as a live call. It is a sample, not a
 * recording of a real session.
 */
export default function VoiceConsole() {
  const [state, setState] = useState<SampleState>("idle");
  const handleRef = useRef<SpeechHandle | null>(null);

  useEffect(() => {
    return () => {
      handleRef.current?.cancel();
      handleRef.current = null;
    };
  }, []);

  function stopSample(nextState: SampleState) {
    handleRef.current?.cancel();
    handleRef.current = null;
    setState(nextState);
  }

  function toggleSample() {
    if (state === "playing") {
      stopSample("idle");
      return;
    }
    if (!browserSupportsVoiceOutput()) {
      setState("error");
      return;
    }
    const handle = speakText(SAMPLE_REPLY, {
      rate: SPEECH_RATE,
      onEnd: (reason) => {
        if (handleRef.current !== handle) return;
        handleRef.current = null;
        setState(reason === "done" ? "done" : "error");
      },
    });
    handleRef.current = handle;
    setState("playing");
  }

  return (
    <aside className="voiceConsole" aria-label="Sample of a HealAI voice reply">
      <div className="consoleTop">
        <span className="consoleLabel">Inside a call</span>
        <span className="consoleTag">Sample</span>
      </div>

      <div className="consoleOrb">
        <VoiceOrb mode={state === "playing" ? "speaking" : "idle"} />
      </div>

      <p className="consoleQuote">“{SAMPLE_REPLY}”</p>

      <div className="consoleBottom">
        <button
          type="button"
          className="sampleButton"
          onClick={toggleSample}
          aria-pressed={state === "playing"}
        >
          {state === "playing" ? (
            <StopIcon width={18} height={18} />
          ) : (
            <PlayIcon width={18} height={18} />
          )}
          {state === "playing" ? "Stop sample" : "Hear a sample"}
        </button>
        <span className="consoleStatus" role="status" aria-live="polite">
          {STATUS_TEXT[state]}
        </span>
      </div>
    </aside>
  );
}
