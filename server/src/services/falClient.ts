import { createFalClient, type FalClient } from "@fal-ai/client";
import { assertFalKeyConfigured, getServerConfig } from "../config/env.js";

let cachedClient: FalClient | null = null;
let cachedKey: string | undefined;

export function getFalClient(): FalClient {
  const config = getServerConfig();
  const falKey = assertFalKeyConfigured(config);

  if (!cachedClient || cachedKey !== falKey) {
    cachedClient = createFalClient({
      credentials: falKey,
      retry: {
        // Avoid automatic expensive retries on generation failures
        maxRetries: 1,
      },
    });
    cachedKey = falKey;
  }

  return cachedClient;
}

export function resetFalClientCache(): void {
  cachedClient = null;
  cachedKey = undefined;
}
