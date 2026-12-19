"use client";

import { useEffect, useRef, useState } from "react";
import type {
  ChatMessage,
  HealthResponse,
  RespondResponse,
} from "@/lib/types";
import {
  browserSupportsVoiceInput,
  browserSupportsVoiceOutput,
  getSpeechRecognitionCtor,
  speakText,
  SPEECH_RATE,
  type SpeechHandle,
} from "@/lib/voice";

export type CallPhase =
  | "lobby"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "ended";

export interface LiveCaption {
  user: string;
  assistant: string;
}

export interface CallNotice {
  tone: "info" | "error";
  text: string;
}

export interface UsedProvider {
  provider: RespondResponse["provider"];
  model: string;
  mode: RespondResponse["mode"];
}

const MAX_REQUEST_MESSAGES = 32;
const MAX_USER_CHARS = 1_900;
const FETCH_TIMEOUT_MS = 42_000;

const DEMO_GREETING =
  "Hi, I'm HealAI's demo voice. I'll reply with scripted prompts so you can try a call. What's been on your mind today?";
const LIVE_GREETING =
  "Hi, I'm HealAI. I'm glad you're here. Take your time. What's been on your mind today?";

const CONNECTION_FALLBACK =
  "I'm sorry, I lost my connection for a moment. Could you say that again?";
const SLOW_DOWN_FALLBACK =
  "Let's slow down for a moment. Take a breath, then tell me again.";

const PURE_FILLER_RE =
  /^(?:u+m+|u+h+|h+m+|h+m+m+|a+h+|e+r+|m+h+m+|o+h+)(?:[\s,.!?…-]+(?:u+m+|u+h+|h+m+|h+m+m+|a+h+|e+r+|m+h+m+|o+h+))*[\s,.!?…-]*$/i;

export function isMeaningfulTranscript(text: string): boolean {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.replace(/[^\p{L}\p{N}]/gu, "").length < 2) return false;
  return !PURE_FILLER_RE.test(trimmed);
}

function isSpeechFatalError(error: string): boolean {
  return (
    error === "not-allowed" ||
    error === "service-not-allowed" ||
    error === "audio-capture" ||
    error === "language-not-supported"
  );
}

function fatalSpeechMessage(error: string): string {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was blocked. Allow microphone permission in your browser, then start a new call.";
    case "audio-capture":
      return "No microphone is available right now. Check your device, then start a new call.";
    case "language-not-supported":
      return "Speech recognition isn't available for this language in your browser.";
    default:
      return "Speech recognition stopped unexpectedly. Please start a new call.";
  }
}

export interface UseVoiceCall {
  phase: CallPhase;
  isActive: boolean;
  captions: LiveCaption;
  captionsOn: boolean;
  micMuted: boolean;
  speakerOn: boolean;
  elapsed: number;
  analyser: AnalyserNode | null;
  crisisOpen: boolean;
  notice: CallNotice | null;
  setupError: string | null;
  finalError: string | null;
  endedReason: "user" | "error";
  lastAssistantReply: string;
  usedProvider: UsedProvider | null;
  startCall: () => Promise<void>;
  endCall: () => void;
  toggleMic: () => void;
  toggleSpeaker: () => void;
  toggleCaptions: () => void;
  onOrbAction: () => void;
  interruptSpeech: () => void;
  finishListening: () => void;
  openCrisisManually: () => void;
  dismissCrisis: () => void;
}

export function useVoiceCall(health: HealthResponse | null): UseVoiceCall {
  const [phase, setPhase] = useState<CallPhase>("lobby");
  const [captions, setCaptions] = useState<LiveCaption>({
    user: "",
    assistant: "",
  });
  const [captionsOn, setCaptionsOn] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [crisisOpen, setCrisisOpen] = useState(false);
  const [notice, setNotice] = useState<CallNotice | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [finalError, setFinalError] = useState<string | null>(null);
  const [endedReason, setEndedReason] = useState<"user" | "error">("user");
  const [lastAssistantReply, setLastAssistantReply] = useState("");
  const [usedProvider, setUsedProvider] = useState<UsedProvider | null>(null);

  // Mutable mirrors so async callbacks and speech events always read fresh values.
  const phaseRef = useRef<CallPhase>("lobby");
  const captionsRef = useRef<LiveCaption>({ user: "", assistant: "" });
  const captionsOnRef = useRef(false);
  const micMutedRef = useRef(false);
  const speakerOnRef = useRef(true);
  const crisisOpenRef = useRef(false);
  const sessionRef = useRef(0);
  const callActiveRef = useRef(false);
  const messagesRef = useRef<ChatMessage[]>([]);
  const startedAtRef = useRef(0);

  const recRef = useRef<SpeechRecognition | null>(null);
  const finalTextRef = useRef("");
  const interimTextRef = useRef("");
  const restartTimerRef = useRef<number | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const networkErrorCountRef = useRef(0);

  const speechHandleRef = useRef<SpeechHandle | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const isActive =
    phase === "connecting" ||
    phase === "listening" ||
    phase === "thinking" ||
    phase === "speaking";

  // Captions are an opt-in accessibility aid, off by default. Only the
  // preference is stored in localStorage; caption text never is.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem("healai:captions");
    } catch {
      stored = null;
    }
    const enabled = stored === "on";
    captionsOnRef.current = enabled;
    setCaptionsOn(enabled);
  }, []);

  useEffect(() => {
    if (!isActive) return;
    const tick = () => {
      if (startedAtRef.current > 0) {
        setElapsed(
          Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)),
        );
      }
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [isActive]);

  function updateCaption(patch: Partial<LiveCaption>) {
    captionsRef.current = { ...captionsRef.current, ...patch };
    setCaptions(captionsRef.current);
  }

  function setPhaseBoth(next: CallPhase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function pushMessage(message: ChatMessage) {
    messagesRef.current = [...messagesRef.current, message].slice(-40);
  }

  function rollbackLastUserMessage() {
    const list = messagesRef.current;
    if (list.at(-1)?.role === "user") {
      messagesRef.current = list.slice(0, -1);
    }
  }

  function clearRestartTimer() {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }

  function clearStopTimer() {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
  }

  function cancelSpeechHandle() {
    const handle = speechHandleRef.current;
    speechHandleRef.current = null;
    handle?.cancel();
  }

  function detachRecognition() {
    clearRestartTimer();
    clearStopTimer();
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // already stopped
      }
    }
  }

  function releaseMedia() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setAnalyser(null);
  }

  function hardStopAudio() {
    clearRestartTimer();
    clearStopTimer();
    cancelSpeechHandle();
    detachRecognition();
    releaseMedia();
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }

  function startAudioMeter(stream: MediaStream) {
    try {
      const AudioCtor =
        window.AudioContext ??
        (
          window as unknown as {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;
      if (!AudioCtor) return;
      const ctx = new AudioCtor();
      const source = ctx.createMediaStreamSource(stream);
      const node = ctx.createAnalyser();
      node.fftSize = 256;
      node.smoothingTimeConstant = 0.8;
      source.connect(node);
      void ctx.resume().catch(() => undefined);
      audioCtxRef.current = ctx;
      analyserRef.current = node;
      setAnalyser(node);
    } catch {
      // The voice call still works without the visual meter.
    }
  }

  function finishCall(options?: { error?: string }) {
    const wasActive = callActiveRef.current;
    callActiveRef.current = false;
    sessionRef.current += 1;
    if (wasActive && startedAtRef.current > 0) {
      setElapsed(
        Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)),
      );
    }
    hardStopAudio();
    crisisOpenRef.current = false;
    setCrisisOpen(false);
    setNotice(null);
    micMutedRef.current = false;
    setMicMuted(false);
    finalTextRef.current = "";
    interimTextRef.current = "";
    if (options?.error) {
      setFinalError(options.error);
      setEndedReason("error");
    } else {
      setFinalError(null);
      setEndedReason("user");
    }
    setPhaseBoth("ended");
  }

  function failCall(message: string) {
    finishCall({ error: message });
  }

  function afterSpeechDone(session: number) {
    if (session !== sessionRef.current || !callActiveRef.current) return;
    setPhaseBoth("listening");
    if (!micMutedRef.current && !crisisOpenRef.current) {
      scheduleRecognitionRestart(session, 140);
    }
  }

  function speakAndContinue(text: string, session: number) {
    if (session !== sessionRef.current || !callActiveRef.current) return;
    updateCaption({ assistant: "" });

    if (!speakerOnRef.current) {
      updateCaption({ assistant: text });
      afterSpeechDone(session);
      return;
    }

    setPhaseBoth("speaking");
    const handle = speakText(text, {
      rate: SPEECH_RATE,
      onProgress: (spoken) => {
        if (session === sessionRef.current) {
          updateCaption({ assistant: spoken });
        }
      },
      onEnd: (reason) => {
        if (session !== sessionRef.current || !callActiveRef.current) return;
        speechHandleRef.current = null;
        if (reason === "error") {
          setNotice({
            tone: "info",
            text: "The voice couldn't play aloud. Turn on captions or check your device volume.",
          });
        }
        afterSpeechDone(session);
      },
    });

    if (session === sessionRef.current) {
      speechHandleRef.current = handle;
    } else {
      handle.cancel();
    }
  }

  function scheduleRecognitionRestart(session: number, delay: number) {
    clearRestartTimer();
    restartTimerRef.current = window.setTimeout(() => {
      restartTimerRef.current = null;
      if (session !== sessionRef.current || !callActiveRef.current) return;
      if (
        phaseRef.current !== "listening" ||
        micMutedRef.current ||
        crisisOpenRef.current
      ) {
        return;
      }
      startRecognition(session);
    }, delay);
  }

  function startRecognition(session: number) {
    if (session !== sessionRef.current || !callActiveRef.current) return;
    if (
      phaseRef.current !== "listening" ||
      micMutedRef.current ||
      crisisOpenRef.current
    ) {
      return;
    }

    // Drop any previous instance silently before opening a new one.
    detachRecognition();

    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      failCall(
        "Voice input isn't supported in this browser. Please use a recent version of Chrome or Edge.",
      );
      return;
    }

    const rec = new SpeechRecognitionCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang = "en-US";
    finalTextRef.current = "";
    interimTextRef.current = "";

    rec.onresult = (event) => {
      if (session !== sessionRef.current || recRef.current !== rec) return;
      networkErrorCountRef.current = 0;
      setNotice((current) => (current?.tone === "info" ? null : current));
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) {
          finalTextRef.current = `${finalTextRef.current} ${transcript}`
            .replace(/\s+/g, " ")
            .trim();
        } else {
          interim += ` ${transcript}`;
        }
      }
      interimTextRef.current = interim.replace(/\s+/g, " ").trim();
      updateCaption({
        user: `${finalTextRef.current} ${interimTextRef.current}`
          .replace(/\s+/g, " ")
          .trim(),
      });
    };

    rec.onerror = (event) => {
      if (session !== sessionRef.current || recRef.current !== rec) return;
      const error = event.error;
      if (error === "no-speech" || error === "aborted") return;
      if (isSpeechFatalError(error)) {
        failCall(fatalSpeechMessage(error));
        return;
      }
      if (error === "network") {
        networkErrorCountRef.current += 1;
        if (networkErrorCountRef.current >= 3) {
          failCall(
            "Speech recognition lost its connection. Check your internet connection, then start a new call.",
          );
          return;
        }
        setNotice({
          tone: "info",
          text: "Speech recognition is reconnecting…",
        });
        // Restart explicitly in case the browser does not emit onend.
        scheduleRecognitionRestart(session, 700);
      }
    };

    rec.onend = () => {
      if (recRef.current !== rec) return;
      recRef.current = null;
      clearStopTimer();
      if (session !== sessionRef.current || !callActiveRef.current) return;
      if (phaseRef.current !== "listening") return;

      const text = `${finalTextRef.current} ${interimTextRef.current}`
        .replace(/\s+/g, " ")
        .trim();
      finalTextRef.current = "";
      interimTextRef.current = "";

      if (isMeaningfulTranscript(text)) {
        void submitUserTurn(text, session);
      } else {
        updateCaption({ user: "" });
        scheduleRecognitionRestart(session, 220);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      if (recRef.current === rec) recRef.current = null;
      scheduleRecognitionRestart(session, 350);
    }
  }

  function finishListening() {
    if (!callActiveRef.current || phaseRef.current !== "listening") return;
    if (micMutedRef.current) return;
    const rec = recRef.current;
    if (!rec) return;
    const session = sessionRef.current;
    clearRestartTimer();
    try {
      rec.stop();
    } catch {
      try {
        rec.abort();
      } catch {
        // ignore
      }
    }
    // Some engines occasionally fail to fire onend after stop().
    clearStopTimer();
    stopTimerRef.current = window.setTimeout(() => {
      stopTimerRef.current = null;
      if (
        recRef.current !== rec ||
        session !== sessionRef.current ||
        !callActiveRef.current ||
        phaseRef.current !== "listening"
      ) {
        return;
      }
      recRef.current = null;
      const text = `${finalTextRef.current} ${interimTextRef.current}`
        .replace(/\s+/g, " ")
        .trim();
      finalTextRef.current = "";
      interimTextRef.current = "";
      if (isMeaningfulTranscript(text)) {
        void submitUserTurn(text, session);
      } else {
        updateCaption({ user: "" });
        scheduleRecognitionRestart(session, 200);
      }
    }, 1_400);
  }

  function interruptSpeech() {
    if (phaseRef.current !== "speaking") return;
    const session = sessionRef.current;
    cancelSpeechHandle();
    afterSpeechDone(session);
  }

  function onOrbAction() {
    if (phaseRef.current === "speaking") {
      interruptSpeech();
    } else if (phaseRef.current === "listening") {
      finishListening();
    }
  }

  async function submitUserTurn(rawText: string, session: number) {
    if (session !== sessionRef.current || !callActiveRef.current) return;

    const text = rawText.slice(0, MAX_USER_CHARS).trim();
    if (!text) {
      afterSpeechDone(session);
      return;
    }

    clearStopTimer();
    updateCaption({ user: text, assistant: "" });
    pushMessage({ role: "user", content: text });
    setPhaseBoth("thinking");

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      FETCH_TIMEOUT_MS,
    );
    let failureStatus: number | null = null;

    try {
      const response = await fetch("/api/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: messagesRef.current.slice(-MAX_REQUEST_MESSAGES),
        }),
        signal: controller.signal,
      });

      if (session !== sessionRef.current || !callActiveRef.current) return;

      if (!response.ok) {
        failureStatus = response.status;
        throw new Error(`request failed: ${response.status}`);
      }

      const data = (await response.json()) as RespondResponse;
      const reply = typeof data.reply === "string" ? data.reply.trim() : "";
      if (!reply) throw new Error("empty reply");

      if (session !== sessionRef.current || !callActiveRef.current) return;

      pushMessage({ role: "assistant", content: reply });
      setLastAssistantReply(reply);
      setUsedProvider({
        provider: data.provider,
        model: data.model,
        mode: data.mode,
      });
      setNotice(null);

      if (data.crisis) {
        crisisOpenRef.current = true;
        setCrisisOpen(true);
      }

      speakAndContinue(reply, session);
    } catch {
      if (session !== sessionRef.current || !callActiveRef.current) return;
      rollbackLastUserMessage();
      updateCaption({ user: "" });
      const rateLimited = failureStatus === 429;
      setNotice({
        tone: "error",
        text: rateLimited
          ? "That was a little fast. Take a breath, then try again."
          : "The AI didn't answer just now. Check your connection or API key, then try again.",
      });
      speakAndContinue(
        rateLimited ? SLOW_DOWN_FALLBACK : CONNECTION_FALLBACK,
        session,
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  async function startCall() {
    if (phaseRef.current === "connecting" || callActiveRef.current) return;

    setSetupError(null);
    setFinalError(null);
    setEndedReason("user");
    setNotice(null);
    setCrisisOpen(false);
    crisisOpenRef.current = false;

    if (!browserSupportsVoiceInput()) {
      setSetupError(
        "Voice calls need speech recognition, which this browser doesn't offer. Open HealAI in a recent version of Chrome or Edge on desktop.",
      );
      return;
    }
    if (!browserSupportsVoiceOutput()) {
      setSetupError(
        "This browser can't speak replies aloud. Try a recent version of Chrome or Edge.",
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setSetupError(
        "Microphone access isn't available here. Use Chrome or Edge on localhost or HTTPS.",
      );
      return;
    }

    hardStopAudio();
    setPhaseBoth("connecting");
    const session = sessionRef.current + 1;
    sessionRef.current = session;

    startedAtRef.current = 0;
    setElapsed(0);
    messagesRef.current = [];
    setLastAssistantReply("");
    setUsedProvider(null);
    captionsRef.current = { user: "", assistant: "" };
    setCaptions(captionsRef.current);
    networkErrorCountRef.current = 0;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
    } catch (error) {
      if (session !== sessionRef.current) return;
      setPhaseBoth("lobby");
      const name = error instanceof DOMException ? error.name : "";
      setSetupError(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Microphone access is blocked. Allow microphone access in your browser's address bar, then try again."
          : name === "NotFoundError" || name === "DevicesNotFoundError"
            ? "No microphone was found. Connect one and try again."
            : name === "NotReadableError"
              ? "Your microphone is busy in another app. Close it and try again."
              : "We couldn't start your microphone. Check your device settings and try again.",
      );
      return;
    }

    if (session !== sessionRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    streamRef.current = stream;
    startAudioMeter(stream);

    callActiveRef.current = true;
    startedAtRef.current = Date.now();
    speakerOnRef.current = true;
    setSpeakerOn(true);
    micMutedRef.current = false;
    setMicMuted(false);

    const greeting = health?.mode === "demo" ? DEMO_GREETING : LIVE_GREETING;
    pushMessage({ role: "assistant", content: greeting });
    updateCaption({ user: "", assistant: "" });
    speakAndContinue(greeting, session);
  }

  function endCall() {
    if (phaseRef.current === "lobby" || phaseRef.current === "ended") return;
    finishCall();
  }

  function toggleMic() {
    if (!callActiveRef.current) return;
    const next = !micMutedRef.current;
    micMutedRef.current = next;
    setMicMuted(next);
    const session = sessionRef.current;
    if (next) {
      detachRecognition();
      finalTextRef.current = "";
      interimTextRef.current = "";
      if (phaseRef.current === "listening") {
        updateCaption({ user: "" });
      }
    } else if (phaseRef.current === "listening" && !crisisOpenRef.current) {
      scheduleRecognitionRestart(session, 80);
    }
  }

  function toggleSpeaker() {
    const next = !speakerOnRef.current;
    speakerOnRef.current = next;
    setSpeakerOn(next);
    if (!next && phaseRef.current === "speaking") {
      const session = sessionRef.current;
      cancelSpeechHandle();
      afterSpeechDone(session);
    }
  }

  function toggleCaptions() {
    const next = !captionsOnRef.current;
    captionsOnRef.current = next;
    setCaptionsOn(next);
    try {
      window.localStorage.setItem("healai:captions", next ? "on" : "off");
    } catch {
      // Preference persistence is optional.
    }
  }

  function openCrisisManually() {
    if (crisisOpenRef.current) return;
    crisisOpenRef.current = true;
    setCrisisOpen(true);
    if (callActiveRef.current) {
      // Pause listening while the support sheet is open. If HealAI is
      // speaking, the reply finishes and listening resumes after dismissal.
      detachRecognition();
      finalTextRef.current = "";
      interimTextRef.current = "";
    }
  }

  function dismissCrisis() {
    crisisOpenRef.current = false;
    setCrisisOpen(false);
    const session = sessionRef.current;
    if (
      callActiveRef.current &&
      phaseRef.current === "listening" &&
      !micMutedRef.current
    ) {
      scheduleRecognitionRestart(session, 120);
    }
  }

  // Clean up devices and speech when the page is hidden or the component unmounts.
  useEffect(() => {
    const handlePageHide = () => {
      callActiveRef.current = false;
      sessionRef.current += 1;
      hardStopAudio();
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      callActiveRef.current = false;
      sessionRef.current += 1;
      hardStopAudio();
    };
    // Functions only touch refs and stable state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    phase,
    isActive,
    captions,
    captionsOn,
    micMuted,
    speakerOn,
    elapsed,
    analyser,
    crisisOpen,
    notice,
    setupError,
    finalError,
    endedReason,
    lastAssistantReply,
    usedProvider,
    startCall,
    endCall,
    toggleMic,
    toggleSpeaker,
    toggleCaptions,
    onOrbAction,
    interruptSpeech,
    finishListening,
    openCrisisManually,
    dismissCrisis,
  };
}
