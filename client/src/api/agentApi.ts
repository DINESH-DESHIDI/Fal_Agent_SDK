import type { AgentAnswer, AgentTurnResult } from "../types/agent";

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
const AUTH_TOKEN_KEY = "ai_creative_agent_token_v1";

function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function loginUser(id: string, password: string): Promise<{ id: string }> {
  const res = await fetch(apiUrl("/api/auth/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, password }),
  });

  const data = await res.json();
  if (!res.ok) {
    const err = data as { error?: { code?: string; message?: string } };
    throw new ApiClientError(
      err.error?.message || "Invalid login ID or password.",
      err.error?.code || "INVALID_CREDENTIALS",
      res.status
    );
  }

  const body = data as { token: string; user: { id: string } };
  setAuthToken(body.token);
  return body.user;
}

export async function verifySession(): Promise<{ id: string } | null> {
  const token = getAuthToken();
  if (!token) return null;

  const res = await fetch(apiUrl("/api/auth/session"), {
    headers: authHeaders(),
  });

  if (!res.ok) {
    if (res.status === 401) {
      setAuthToken(null);
    }
    return null;
  }

  const data = (await res.json()) as { authenticated: boolean; user?: { id: string } };
  return data.authenticated && data.user ? data.user : null;
}

export function logoutUser(): void {
  setAuthToken(null);
}

export interface HealthStatus {
  ok: boolean;
  configured: boolean;
  modelsCount: number;
}

export class ApiClientError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(message: string, code = "REQUEST_FAILED", status?: number) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }
}

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch(apiUrl("/api/health"));
  if (!res.ok) {
    throw new ApiClientError("Backend server is unreachable.", "SERVER_UNREACHABLE", res.status);
  }
  return res.json() as Promise<HealthStatus>;
}

export interface StreamTurnParams {
  prompt: string;
  conversationId?: string;
  model?: string;
  aspectRatio?: string;
  imageFile?: File | null;
  signal?: AbortSignal;
  onUpdate: (snapshot: AgentTurnResult) => void;
}

function buildTurnRequestInit(params: Omit<StreamTurnParams, "onUpdate">): RequestInit {
  if (params.imageFile) {
    const formData = new FormData();
    formData.append("prompt", params.prompt);
    if (params.conversationId) formData.append("conversationId", params.conversationId);
    if (params.model && params.model !== "auto") formData.append("model", params.model);
    if (params.aspectRatio) formData.append("aspectRatio", params.aspectRatio);
    formData.append("image", params.imageFile);

    return {
      method: "POST",
      headers: authHeaders(),
      body: formData,
      signal: params.signal,
    };
  }

  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({
      prompt: params.prompt,
      conversationId: params.conversationId,
      model: params.model && params.model !== "auto" ? params.model : undefined,
      aspectRatio: params.aspectRatio || undefined,
    }),
    signal: params.signal,
  };
}

export async function streamAgentTurn(params: StreamTurnParams): Promise<AgentTurnResult> {
  const res = await fetch(apiUrl("/api/agent/stream"), buildTurnRequestInit(params));

  if (!res.ok) {
    let message = `Request failed with status ${res.status}.`;
    let code = "REQUEST_FAILED";
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      if (body.error?.message) message = body.error.message;
      if (body.error?.code) code = body.error.code;
    } catch {
      // Ignore JSON parse errors
    }
    throw new ApiClientError(message, code, res.status);
  }

  if (!res.body) {
    throw new ApiClientError("Streaming response body is unavailable.", "STREAM_UNAVAILABLE");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalResult: AgentTurnResult | null = null;

  const processBlock = (rawBlock: string) => {
    const lines = rawBlock.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join("\n");
    if (!rawData) return;

    const parsed = JSON.parse(rawData);

    if (eventName === "error") {
      const errObj = parsed as { code?: string; message?: string };
      throw new ApiClientError(
        errObj.message || "Agent execution failed.",
        errObj.code || "AGENT_ERROR"
      );
    }

    if (eventName === "update" || eventName === "done") {
      if (parsed) {
        const snapshot = parsed as AgentTurnResult;
        finalResult = snapshot;
        params.onUpdate(snapshot);
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed) processBlock(trimmed);
    }
  }

  if (buffer.trim()) {
    processBlock(buffer.trim());
  }

  if (!finalResult) {
    throw new ApiClientError("The agent completed without returning a response.", "EMPTY_RESPONSE");
  }

  return finalResult;
}

export async function answerPendingInput(params: {
  responseId: string;
  inputRequestId: string;
  answer: AgentAnswer;
}): Promise<AgentTurnResult> {
  const res = await fetch(apiUrl("/api/agent/answer"), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(params),
  });

  const data = await res.json();
  if (!res.ok) {
    const err = data as { error?: { code?: string; message?: string } };
    throw new ApiClientError(
      err.error?.message || "Failed to submit answer.",
      err.error?.code || "ANSWER_FAILED",
      res.status
    );
  }

  return data as AgentTurnResult;
}

export async function cancelAgentResponse(responseId: string): Promise<AgentTurnResult> {
  const res = await fetch(apiUrl("/api/agent/cancel"), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ responseId }),
  });

  const data = await res.json();
  if (!res.ok) {
    const err = data as { error?: { code?: string; message?: string } };
    throw new ApiClientError(
      err.error?.message || "Failed to cancel request.",
      err.error?.code || "CANCEL_FAILED",
      res.status
    );
  }

  return data as AgentTurnResult;
}
