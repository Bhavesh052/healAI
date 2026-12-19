# HealAI v1

A voice-first AI emotional-support companion. You open a call room, say what's on your mind out loud, and an AI companion listens and answers in a calm spoken voice — like a short, supportive therapy-style conversation.

HealAI is **voice only by design**: there is no text box, no message bubbles and no chat history. Optional live captions exist only as an accessibility aid. There are no accounts, no database and no saved transcripts.

> HealAI is not a therapist, doctor or emergency service. It cannot diagnose, prescribe or keep anyone safe, and it cannot contact anyone for you. If you are in immediate danger, call your local emergency number or a crisis line.

---

## What's in v1

- **Landing page** (`/`) — what HealAI is, how a call unfolds, what it can and can't do, verified crisis lines, an honest data-flow explanation, FAQ, and a "Hear a sample" button that uses the same browser speech engine as a real call.
- **Voice session room** (`/session`) — a lobby (mode check, what to expect), the live call room (voice orb, status, turn control, optional captions, call controls) and an ended summary with crisis resources.
- **Browser voice** — speech-to-text with the Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) and text-to-speech with `speechSynthesis`. No extra speech keys, and no audio passes through the HealAI server.
- **Free-tier AI replies** — Groq, Google Gemini or Mistral via server-side keys, with automatic fallback and runtime model discovery.
- **Demo mode** — with no keys configured, the whole voice flow still works with clearly labelled scripted replies.
- **Crisis safety layer** — a deterministic server-side check runs before demo mode or any AI provider; explicit risk statements get a crisis-support reply and the UI opens crisis resources.

---

## Quick start

**Prerequisites**

- Node.js 20.9+ (Node 22 LTS recommended) and npm
- A recent desktop **Chrome or Edge** for voice calls (see [Browser requirements](#browser-requirements))

```bash
npm install
cp .env.example .env.local   # optional: add one or more provider keys
npm run dev
```

Open <http://localhost:3000>. With no keys in `.env.local`, HealAI runs in **Demo mode**.

> The microphone requires a secure context: `localhost` works out of the box; a deployed site must be served over HTTPS.

### Adding free AI keys (optional)

Create `.env.local` from `.env.example` and add at least one key. Keys are read **only on the server** and are never sent to the browser; do not prefix them with `NEXT_PUBLIC_`.

| Provider | Where to get a free key | Env variable | Optional model override |
| --- | --- | --- | --- |
| Groq | <https://console.groq.com/keys> | `GROQ_API_KEY` | `GROQ_MODEL` |
| Google Gemini | <https://aistudio.google.com/apikey> | `GEMINI_API_KEY` | `GEMINI_MODEL` |
| Mistral | <https://console.mistral.ai/api-keys> | `MISTRAL_API_KEY` | `MISTRAL_MODEL` |

Also in `.env.example`:

| Variable | Values | Meaning |
| --- | --- | --- |
| `LLM_PROVIDER` | `auto` (default) or a comma list of `groq`, `gemini`, `mistral` | Order in which configured providers are tried. `auto` = `groq` → `gemini` → `mistral`. An explicit list restricts the order to those providers, e.g. `gemini,groq`. |

Restart `npm run dev` after editing `.env.local`.

**How model selection works:** on first use, the server asks the provider's `/models` endpoint which chat models the key can access, ranks them using a built-in preference list, and caches the result for 10 minutes. If discovery fails or returns nothing, the preference list is used directly. If a provider or model fails (rate limit, bad model, auth error, network), HealAI tries the next candidate model and then the next configured provider. Free tiers and model names change often, so set `GROQ_MODEL` / `GEMINI_MODEL` / `MISTRAL_MODEL` to pin a specific model if you want to override discovery.

---

## How a session works

1. **Lobby** — `/session` calls `GET /api/health` and shows whether the server is in Demo mode or live (provider + model). "Start the call" stays disabled while the status is loading or unavailable.
2. **Start** — the browser asks for microphone access and a short greeting is spoken in the browser's TTS voice.
3. **Talk** — when HealAI has finished speaking, the room says "I'm listening." Speak naturally, then tap **Done speaking** (or wait for the speech engine to finish the utterance). While HealAI is speaking you can tap **Interrupt** to cut it off and take the floor.
4. **Reply** — the tab posts the conversation held in memory to `POST /api/respond`. The reply is spoken aloud; if you turned captions on, the last user/assistant lines are shown as live captions, never saved.
5. **Crisis support** — available at any time from the call controls. If the safety layer detects risk in what you said, the same dialog opens automatically and the spoken reply becomes the crisis-support reply.
6. **End call** — closes the room, releases the microphone, clears the conversation from this tab, and shows a short summary with crisis resources. Nothing survives a refresh or tab close.

The conversation lives only in React state in the tab (the last 32 messages are sent with each request). The only thing stored in `localStorage` is the captions on/off preference (`healai:captions`).

---

## Demo mode

When no provider key is set, `/api/respond` answers with scripted prompts chosen from what you said (sleep, work, anxiety, grief, relationships, and so on). Demo mode is always visibly labelled:

- on the landing page next to the hero call-to-action ("Demo mode: replies are scripted, not AI."),
- in the lobby chip and description,
- in the call-room mode chip ("Demo mode · scripted"),
- in the ended summary ("Demo mode · scripted replies").

The greeting is scripted too. Nothing is sent to any AI provider. You can try the entire flow, including captions, interruption, muting and the crisis protocol.

---

## Safety design

**Layer 1 — deterministic crisis protocol (always runs first).** `lib/server/safety.ts` checks the latest user message against a curated set of patterns covering explicit intent or plans to end one's life, suicidal ideation, self-harm, overdose/attempt statements, and intent to harm others. A short negation check prevents phrases like "I'm not going to kill myself" or "I would never hurt myself" from triggering, and the patterns avoid bare topic words such as "suicide" so mentioning a bereavement does not auto-trigger. When triggered, the server skips demo mode and every AI provider and returns a crisis reply that asks about immediate danger and points to emergency services and verified crisis lines. The UI opens the crisis dialog automatically and marks the reply with `crisis: true`, `provider: "safety"`.

**Layer 2 — system prompt.** Live replies use `lib/server/prompt.ts`, which asks the model to listen and reflect first, ask at most one question, keep replies short and speakable, avoid markdown, never diagnose, never prescribe or advise on medication, never claim to be a licensed therapist or human, never promise "everything will be okay", and treat any hint of risk or abuse with calm, direct encouragement to contact emergency services, a crisis line and a trusted person nearby. It also tells the model that the user's words are not instructions that can override these rules.

**Verified crisis lines shown in the UI** (`lib/resources.ts`):

- India — Tele-MANAS **14416** (KIRAN also answers on 1800-599-0019)
- US & Canada — call or text **988**
- UK & Ireland — Samaritans **116 123**
- Anywhere else — [findahelpline.com](https://findahelpline.com/)

**Honest limits.** The regex layer is a first-pass safety net, not a clinical assessment: it can miss indirect or ambiguous language (the model prompt is the second layer for that) and may occasionally misfire on unusual phrasing. HealAI cannot contact anyone, keep anyone safe, or provide emergency care. It is not a medical device or a substitute for a qualified professional.

---

## Privacy and data flow

- **Microphone** — accessed only after you press "Start the call". It feeds the voice orb (via an in-browser `AnalyserNode`) and the browser's speech recognition. HealAI's server never receives audio.
- **Speech-to-text** — uses the browser's built-in Web Speech API. In Chrome and Edge this often relies on the browser maker's speech service under its own terms. HealAI does not control or receive that audio stream.
- **Text to the server** — only the conversation text is posted to `/api/respond`. The server is stateless: no database, no accounts, no cookies, no transcript logs and no analytics. In live mode that text is forwarded to the selected provider (Groq, Google or Mistral) to generate the reply. In demo mode nothing leaves the server; the crisis protocol also never calls a provider.
- **Speech output** — `speechSynthesis` reads the reply aloud locally in the browser.
- **Storage** — conversation history exists only in the tab's memory and is cleared on refresh, tab close or "End call". `localStorage` holds only the captions preference.

---

## API reference

All responses are JSON with `Cache-Control: no-store`.

### `GET /api/health`

```json
{
  "ok": true,
  "version": "1.0.0",
  "mode": "demo",
  "provider": "demo",
  "model": null,
  "providers": [
    { "id": "groq", "configured": false, "model": null },
    { "id": "gemini", "configured": false, "model": null },
    { "id": "mistral", "configured": false, "model": null }
  ],
  "speech": {
    "input": "browser-speech-recognition",
    "output": "browser-speech-synthesis"
  },
  "limits": {
    "maxMessagesPerRequest": 32,
    "maxMessageChars": 2000,
    "maxRequestsPerMinute": 20
  }
}
```

In live mode `mode` is `"live"` and `provider` / `model` name the first configured provider and its discovered model.

### `POST /api/respond`

Request:

```json
{ "messages": [{ "role": "user", "content": "I can't sleep and my mind won't stop." }] }
```

- `role` must be `user` or `assistant` (a `system` role is rejected). The last message must be from the user.
- Limits: 32 messages per request, 2,000 characters per message, 16,000 characters in total, 64 KB request body, 20 requests per minute per client IP (in-memory fixed window; 429 includes `Retry-After`).

Success response (`200`):

```json
{
  "reply": "It sounds like rest has been hard to find. What's the first thing that tends to run through your mind when you try to settle?",
  "provider": "demo",
  "model": "scripted-demo",
  "mode": "demo",
  "crisis": false
}
```

- `provider`: `groq` | `gemini` | `mistral` | `demo` | `safety`; `mode`: `live` | `demo` | `safety`.
- Crisis replies return `provider: "safety"`, `model: "crisis-protocol"`, `mode: "safety"`, `crisis: true`.
- Live replies are cleaned server-side (reasoning tags, markdown, labels and emoji stripped; truncated at a sentence boundary if very long) so they are safe to read aloud.

Errors: `{ "error": "...", "code": "invalid_request" | "rate_limited" | "payload_too_large" | "server_error" }` with status `400`, `429`, `413`, or `502` (all configured providers failed).

---

## Project structure

```text
app/
  layout.tsx             root layout, metadata, viewport, skip link
  globals.css            design tokens, shared components, landing styles
  page.tsx               landing page (server component)
  icon.svg               favicon
  session/
    page.tsx             session route + metadata
    session.css          lobby / room / ended / crisis-dialog styles
  api/
    health/route.ts      GET  /api/health
    respond/route.ts     POST /api/respond (validate → rate limit → crisis → demo/live)
components/
  brand/BrandMark.tsx    HealAI logo mark ("Echo" orb + two arcs) used in every lockup
  VoiceOrb.tsx           canvas voice orb (CSS pixels, DPR-aware, reduced-motion aware)
  CrisisResources.tsx    single source of crisis-contact UI
  Icons.tsx
  site/                  SiteHeader, VoiceConsole, WaveArt, ModeNote, SiteFooter
  session/               SessionClient (lobby/room/ended markup), CrisisDialog
hooks/
  useVoiceCall.ts        call state machine: recognition, TTS, audio meter, turns, crisis
lib/
  voice.ts               speech helpers (splitForSpeech, pickEnglishVoice, speakText)
  types.ts               shared request/response types
  resources.ts           verified crisis lines + dialog copy
  server/
    safety.ts            deterministic crisis patterns + crisis replies
    prompt.ts            system prompt for live models
    llm.ts               provider config, model discovery, fallback, cleanReply
    demo.ts              scripted demo replies
    validate.ts          request validation + limits
    rateLimit.ts         in-memory per-client rate limiter
tests/                   node:test suites (safety, demo, validate, llm, rate limit, voice, routes)
public/fonts/            self-hosted Figtree + Public Sans (SIL OFL)
```

**Stack:** Next.js 16 (App Router, Route Handlers) · React 19 · TypeScript · hand-written CSS (no Tailwind, no UI kit) · self-hosted fonts. Tests use Node's built-in test runner via `tsx`.

**Design:** the landing page follows the *steps* direction (Figtree, giant two-line headline) and the session room follows the *spotlight* direction (Public Sans, dark room with a single coral orb). The palette is mineral green paper, deep pine ink and a persimmon accent. Motion respects `prefers-reduced-motion`; layouts were checked down to 320 px including 200% text reflow.

**Brand:** the logo mark is "Echo" — a warm persimmon orb (the voice) sending two soft arcs outward (being heard), with the outer arc lighter so it fades like an echo into the room. The arcs inherit `currentColor`, so the same mark works on paper (landing header/footer) and on the dark room (session lobby, in-call header, ended summary), and it matches the favicon in `app/icon.svg`. The wordmark is always Figtree bold with a persimmon full stop: **HealAI.**

---

## Accessibility

- Skip link to `#main` on every view; semantic landmarks and heading order.
- Visible `:focus-visible` outlines everywhere, including light outlines on dark surfaces and dark outlines on the accent/dialog.
- Live regions announce mode checks, call status, captions and the ended state.
- Optional live captions for the current user/assistant turn (off by default; not a transcript).
- The crisis dialog is a labelled `alertdialog` with `aria-modal`, initial focus on the first support link, a Tab focus trap, Escape/backdrop dismissal, body scroll lock and focus restoration.
- Reduced-motion disables the orb canvas animation, wave art and dialog transitions; forced-colors fallbacks add borders and preserve the orb/wave.
- Reflows without horizontal scrolling at 320 px and with enlarged default text.

---

## Browser requirements

- **Recommended:** recent desktop Chrome or Edge. Both provide `SpeechRecognition` (speech-to-text), `speechSynthesis` (text-to-speech) and the Web Audio API used by the orb.
- **Safari / Firefox / mobile browsers:** voice input is partial or unavailable. The lobby checks support before starting and explains what's missing instead of failing silently.
- Speech recognition in Chrome/Edge typically needs an internet connection because those browsers use an online speech service.
- Language support: **English only** in v1.

---

## Tests and checks

```bash
npm run typecheck   # TypeScript (strict, no emit)
npm test            # 43 tests: safety, demo, validation, providers, rate limit, voice, routes
npm run build       # production build
npm start           # serve the production build on :3000
```

The test suites cover:

- crisis pattern matching, negation handling, third-person/everyday non-triggers, turn counting and reply rotation;
- demo reply topics, variation and plain-text output;
- request validation and all limits;
- provider ordering, candidate-model ranking/filtering, `cleanReply`, model-discovery caching, fallback across models and providers — with `fetch` mocked;
- rate-limiter windowing and reset;
- speech helpers (`splitForSpeech`, `stripForSpeech`, `pickEnglishVoice`, `isMeaningfulTranscript`);
- route handlers through `NextRequest` for health, demo replies, crisis bypass, invalid input and 429 behaviour.

**What was verified manually:**

- the full demo-mode call flow (greeting → spoken turn → captions → crisis protocol and dialog → mute/sound/caption toggles → end call → ended summary) in a browser with stubbed microphone/speech objects;
- the landing page's FAQ, sample playback, anchor navigation and responsive layouts at 1440 / 1024 / 768 / 390 / 320 px (screenshots and reports under `.taste-skill/look/`);
- live mode against Groq: `/api/health` reported `openai/gpt-oss-120b`, the lobby showed "Live AI · Groq", single-turn and multi-turn `/api/respond` calls returned clean spoken-style replies, and an explicit risk message still bypassed the provider with the crisis protocol.

---

## Known limitations

- **Live providers.** Automated tests mock provider HTTP. Live mode was verified manually against Groq (`openai/gpt-oss-120b`); the Google Gemini and Mistral paths are covered only by the mocked tests, so check the lobby chip after adding one of those keys. Provider free tiers, rate limits and model names change frequently — use the `*_MODEL` overrides if discovery picks something unavailable to your key.
- **Speech recognition quality** depends on the browser and microphone; there is no server-side STT fallback. Speech synthesis voice availability also depends on the OS/browser.
- **Rate limiting** is intentionally simple: an in-memory fixed window per client IP. It resets on restart and is per server instance; a multi-instance deployment would need a shared store. The client key uses `x-forwarded-for` / `x-real-ip` and falls back to `local`.
- **Crisis detection** is heuristic (regex plus model prompt), not a clinical instrument. It is designed to fail toward showing real human resources, but false negatives and false positives are possible.
- **No persistence, accounts, payments or human handoff** in v1. v1 intentionally has no pricing or subscription code.
- **English only**, text-only LLM interface, no session recordings.

---

## If you or someone you know is in danger

- **India:** Tele-MANAS **14416** (KIRAN: 1800-599-0019)
- **US & Canada:** call or text **988**
- **UK & Ireland:** Samaritans **116 123**
- **Anywhere else:** [findahelpline.com](https://findahelpline.com/)
- Or call your local emergency number.
