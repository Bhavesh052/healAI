/**
 * Browser-side voice helpers. HealAI v1 uses the Web Speech API for both
 * listening (SpeechRecognition) and speaking (speechSynthesis), so no audio
 * ever passes through the HealAI server.
 */

export function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function browserSupportsVoiceInput(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function browserSupportsVoiceOutput(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

const VOICE_NAME_PREFERENCES: RegExp[] = [
  /Aria.*Natural/i,
  /Jenny.*Natural/i,
  /Sonia.*Natural/i,
  /Libby.*Natural/i,
  /Google UK English Female/i,
  /Google US English/i,
  /Samantha/i,
  /Ava/i,
  /Allison/i,
  /Serena/i,
  /Karen/i,
  /Moira/i,
  /Tessa/i,
  /Zira/i,
  /Female/i,
];

/** Picks a calm English voice when the browser exposes a choice. */
export function pickEnglishVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  const english = voices.filter((voice) => /^en(?:[-_]|$)/i.test(voice.lang));
  if (english.length === 0) return voices[0] ?? null;

  for (const pattern of VOICE_NAME_PREFERENCES) {
    const match = english.find(
      (voice) => pattern.test(voice.name) && /en[-_]US/i.test(voice.lang),
    );
    if (match) return match;
  }
  for (const pattern of VOICE_NAME_PREFERENCES) {
    const match = english.find((voice) => pattern.test(voice.name));
    if (match) return match;
  }
  const natural = english.find((voice) =>
    /natural|neural|premium|enhanced|online/i.test(voice.name),
  );
  return natural ?? english[0];
}

/** Removes markdown-ish noise so TTS does not read symbols aloud. */
export function stripForSpeech(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, " ")
    .replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, " $1 ")
    .replace(/[*_`~#>|]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Splits long replies into short utterances; some engines truncate long ones. */
export function splitForSpeech(text: string, maxLen = 190): string[] {
  const clean = stripForSpeech(text);
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences =
    clean.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) ?? [clean];
  const chunks: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };

  for (const sentence of sentences) {
    const candidate = `${current} ${sentence.trim()}`.trim();
    if (candidate.length <= maxLen) {
      current = candidate;
      continue;
    }
    pushCurrent();
    if (sentence.trim().length <= maxLen) {
      current = sentence.trim();
      continue;
    }
    // A single sentence is too long: break it at commas or word boundaries.
    let rest = sentence.trim();
    while (rest.length > maxLen) {
      const window = rest.slice(0, maxLen);
      const comma = Math.max(
        window.lastIndexOf(", "),
        window.lastIndexOf("; "),
        window.lastIndexOf(": "),
      );
      const splitAt =
        comma > maxLen * 0.45 ? comma + 1 : window.lastIndexOf(" ");
      const cut = splitAt > 0 ? splitAt : maxLen;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) current = rest;
  }
  pushCurrent();
  return chunks;
}

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  /** Called after each chunk with the text spoken so far. */
  onProgress?: (spokenSoFar: string) => void;
  /** Called once when speech finishes, errors, or the browser has no TTS. */
  onEnd: (reason: "done" | "error") => void;
}

export interface SpeechHandle {
  /** Stops speech immediately and suppresses the onEnd callback. */
  cancel: () => void;
}

/**
 * Speaks text in chunks. Any previous HealAI speech is cancelled first.
 * Each caller owns its handle, so stale events from an old utterance are
 * ignored and cannot move the call state machine forward by accident.
 */
export function speakText(text: string, options: SpeakOptions): SpeechHandle {
  if (
    typeof window === "undefined" ||
    !browserSupportsVoiceOutput()
  ) {
    options.onEnd("error");
    return { cancel: () => undefined };
  }

  const synth = window.speechSynthesis;
  const chunks = splitForSpeech(text);
  if (chunks.length === 0) {
    options.onEnd("done");
    return { cancel: () => undefined };
  }

  let cancelled = false;
  let index = 0;
  let startTimer: number | null = null;
  const voice = pickEnglishVoice(synth.getVoices());

  const finishWithError = () => {
    if (cancelled) return;
    cancelled = true;
    options.onEnd("error");
  };

  const speakNext = () => {
    if (cancelled) return;
    if (index >= chunks.length) {
      cancelled = true;
      options.onEnd("done");
      return;
    }
    const chunk = chunks[index];
    const utterance = new SpeechSynthesisUtterance(chunk);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "en-US";
    utterance.rate = options.rate ?? 0.96;
    utterance.pitch = options.pitch ?? 1;
    utterance.volume = 1;

    let settled = false;
    utterance.onend = () => {
      if (settled || cancelled) return;
      settled = true;
      index += 1;
      options.onProgress?.(chunks.slice(0, index).join(" "));
      speakNext();
    };
    utterance.onerror = (event) => {
      if (cancelled) return;
      if (
        event.error === "interrupted" ||
        event.error === "canceled"
      ) {
        return;
      }
      if (settled) return;
      settled = true;
      finishWithError();
    };

    try {
      synth.speak(utterance);
      if (synth.paused) synth.resume();
    } catch {
      finishWithError();
    }
  };

  try {
    synth.cancel();
  } catch {
    // ignore
  }
  // A small delay lets the previous queue clear cleanly in Chromium.
  startTimer = window.setTimeout(() => {
    startTimer = null;
    speakNext();
  }, 60);

  return {
    cancel() {
      if (cancelled) return;
      cancelled = true;
      if (startTimer !== null) {
        window.clearTimeout(startTimer);
        startTimer = null;
      }
      try {
        synth.cancel();
      } catch {
        // ignore
      }
    },
  };
}

/** Keeps the pitch and speed of the built-in voice consistent. */
export const SPEECH_RATE = 0.96;
