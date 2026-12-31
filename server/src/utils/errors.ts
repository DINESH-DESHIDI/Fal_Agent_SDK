import { AgentProtocolError, AgentRequestError, ApiError, ValidationError } from "@fal-ai/client";
import { AppError } from "../config/env.js";

export interface SanitizedErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

function redactSecrets(text: string): string {
  // Never echo potential API key patterns (key_id:key_secret or Bearer tokens)
  return text
    .replace(/Bearer\s+[A-Za-z0-9._:-]+/gi, "Bearer [REDACTED]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[A-Za-z0-9_-]+/gi, "[REDACTED_KEY]");
}

export function mapErrorToHttp(err: unknown): { statusCode: number; payload: SanitizedErrorPayload } {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      payload: {
        error: {
          code: err.code,
          message: redactSecrets(err.message),
        },
      },
    };
  }

  if (err instanceof ValidationError) {
    return {
      statusCode: 400,
      payload: {
        error: {
          code: "VALIDATION_ERROR",
          message: redactSecrets(err.message || "Invalid request parameters."),
        },
      },
    };
  }

  if (err instanceof AgentRequestError || err instanceof ApiError) {
    const status = err.status ?? 502;
    const rawMsg = redactSecrets(err.message || "Agent request failed.");
    const lower = rawMsg.toLowerCase();

    if (status === 401 || lower.includes("unauthorized") || lower.includes("invalid api key") || lower.includes("authentication")) {
      return {
        statusCode: 401,
        payload: {
          error: {
            code: "INVALID_API_KEY",
            message: "Authentication with fal.ai failed. Please verify your FAL_KEY in server/.env (and ensure it has the AGENT permission preset and has not expired).",
          },
        },
      };
    }

    if (status === 402 || status === 403 || lower.includes("credit") || lower.includes("balance") || lower.includes("quota") || lower.includes("exhausted")) {
      return {
        statusCode: 402,
        payload: {
          error: {
            code: "INSUFFICIENT_CREDITS",
            message: "Your fal.ai account has insufficient credits or exhausted quota. Please check your fal.ai billing before retrying.",
          },
        },
      };
    }

    if (status === 408 || status === 504 || lower.includes("timeout") || lower.includes("timed out")) {
      return {
        statusCode: 504,
        payload: {
          error: {
            code: "GENERATION_TIMEOUT",
            message: "The creative agent request timed out. Please try again with a simpler prompt or faster model.",
          },
        },
      };
    }

    return {
      statusCode: status >= 400 && status < 600 ? status : 502,
      payload: {
        error: {
          code: "AGENT_REQUEST_FAILED",
          message: rawMsg,
        },
      },
    };
  }

  if (err instanceof AgentProtocolError) {
    return {
      statusCode: 502,
      payload: {
        error: {
          code: "AGENT_PROTOCOL_ERROR",
          message: "Received an unexpected response from the fal Agent service.",
        },
      },
    };
  }

  if (err instanceof Error) {
    const lower = err.message.toLowerCase();
    if (err.name === "AbortError" || lower.includes("timeout") || lower.includes("aborted")) {
      return {
        statusCode: 504,
        payload: {
          error: {
            code: "GENERATION_TIMEOUT",
            message: "The generation request timed out before completion.",
          },
        },
      };
    }
    if (lower.includes("fetch failed") || lower.includes("econnrefused") || lower.includes("enotfound") || lower.includes("network")) {
      return {
        statusCode: 503,
        payload: {
          error: {
            code: "NETWORK_ERROR",
            message: "Unable to reach fal.ai services. Please check your internet connection and try again.",
          },
        },
      };
    }
    return {
      statusCode: 500,
      payload: {
        error: {
          code: "INTERNAL_ERROR",
          message: redactSecrets(err.message || "An unexpected server error occurred."),
        },
      },
    };
  }

  return {
    statusCode: 500,
    payload: {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    },
  };
}
