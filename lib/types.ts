export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export type ProviderId = "groq" | "gemini" | "mistral";

export interface ProviderInfo {
  id: ProviderId;
  configured: boolean;
  model: string | null;
}

export interface HealthResponse {
  ok: true;
  version: string;
  mode: "live" | "demo";
  provider: ProviderId | "demo";
  model: string | null;
  providers: ProviderInfo[];
  speech: {
    input: "browser-speech-recognition";
    output: "browser-speech-synthesis";
  };
  limits: {
    maxMessagesPerRequest: number;
    maxMessageChars: number;
    maxRequestsPerMinute: number;
  };
}

export interface RespondRequest {
  messages: ChatMessage[];
}

export interface RespondResponse {
  reply: string;
  provider: ProviderId | "demo" | "safety";
  model: string;
  mode: "live" | "demo" | "safety";
  crisis: boolean;
  /** True when the configured AI provider failed and a safe fallback was spoken. */
  fallback?: boolean;
}

export interface ApiError {
  error: string;
  code:
    | "invalid_request"
    | "rate_limited"
    | "payload_too_large"
    | "server_error";
}
