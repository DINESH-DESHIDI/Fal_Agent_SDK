import { describe, expect, it } from "vitest";
import { getServerConfig } from "../../src/config/env.js";
import { AgentService } from "../../src/services/agentService.js";

describe("Real fal Agent SDK Integration (fal-ai/flux/schnell)", () => {
  it("generates a real image using the official fal Agent SDK", async () => {
    const config = getServerConfig();
    if (!config.falKey) {
      throw new Error(
        "FAL_KEY is required to run the real integration test. Set FAL_KEY in server/.env and re-run."
      );
    }

    const service = new AgentService();
    const result = await service.runTurn({
      prompt: "Generate a clean minimalist illustration of a red apple on a white background.",
      model: "fal-ai/flux/schnell",
    });

    if (result.images.length === 0) {
      console.error("Integration diagnostic:", {
        status: result.status,
        phase: result.phase,
        outputText: result.outputText,
        activities: result.activities,
        pendingInputs: result.pendingInputs,
        error: result.error,
      });
    }

    expect(result.status).toBe("completed");
    expect(result.conversationId).toBeTruthy();
    expect(result.images.length).toBeGreaterThan(0);
    expect(result.images[0].url).toMatch(/^https?:\/\//);
  }, 120_000);
});
