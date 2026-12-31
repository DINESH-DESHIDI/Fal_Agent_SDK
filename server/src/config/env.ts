import crypto from "node:crypto";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

// Load server/.env first, then workspace root .env as fallback
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export interface ServerConfig {
  port: number;
  clientOrigin: string;
  falKey: string | undefined;
  requestTimeoutMs: number;
  loginId: string | undefined;
  loginPassword: string | undefined;
  authSecret: string;
}

export function getServerConfig(): ServerConfig {
  const port = Number(process.env.PORT ?? 3001);
  const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  const falKey = process.env.FAL_KEY?.trim() || undefined;
  const requestTimeoutMs = Number(process.env.AGENT_TIMEOUT_MS ?? 120_000);
  const loginId = process.env.APP_LOGIN_ID?.trim() || undefined;
  const loginPassword = process.env.APP_LOGIN_PASSWORD?.trim() || undefined;
  const authSecret = process.env.AUTH_SECRET?.trim() || falKey || EPHEMERAL_SECRET;

  return {
    port: Number.isFinite(port) && port > 0 ? port : 3001,
    clientOrigin,
    falKey,
    requestTimeoutMs: Number.isFinite(requestTimeoutMs) && requestTimeoutMs > 0 ? requestTimeoutMs : 120_000,
    loginId,
    loginPassword,
    authSecret,
  };
}

export function assertFalKeyConfigured(config: ServerConfig = getServerConfig()): string {
  if (!config.falKey) {
    throw new AppError(
      "FAL_KEY is not configured. Please add your fal.ai API key to server/.env.",
      503,
      "MISSING_API_KEY"
    );
  }
  return config.falKey;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 500, code = "INTERNAL_ERROR") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}
