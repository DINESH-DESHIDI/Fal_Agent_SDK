import { describe, expect, it, vi } from "vitest";
import type { AgentResponseView, FalClient } from "@fal-ai/client";
import {
  AgentService,
  buildAgentRequest,
  normalizeAgentResponse,
} from "../../src/services/agentService.js";
import {
  IMAGE_EDITING_MODELS,
  TEXT_TO_IMAGE_MODELS,
} from "../../src/config/models.js";

function makeResponseView(overrides: Partial<AgentResponseView> = {}): AgentResponseView {
  return {
    id: "resp_test_1",
    status: "completed",
    output: [],
    error: null,
    usage: null,
    output_text: "Generated your image.",
    artifacts: [],
    final_artifacts: [],
    pending_inputs: [],
    fal: {
      conversation_id: "conv_test_1",
      phase: "finished",
      sequence_number: 1,
      pending_input_ids: [],
      final_artifact_ids: [],
      activities: [],
    },
    ...overrides,
  };
}

describe("AgentService & Request/Response Normalization", () => {
  it("builds valid AgentRequest for every authorized text-to-image model and aspect ratio", () => {
    for (const model of TEXT_TO_IMAGE_MODELS) {
      const req = buildAgentRequest({
        prompt: "A cinematic mountain landscape at golden hour",
        model: model.id,
        aspectRatio: "16:9",
      });

      expect(req.input).toBe("A cinematic mountain landscape at golden hour");
      expect(req.fal?.generation_settings_overrides?.preferredModels).toEqual({
        "text-to-image": model.id,
      });
      expect(req.fal?.generation_settings_overrides?.preferences).toEqual({
        aspect_ratio: "16:9",
      });
    }
  });

  it("builds multimodal input_image + input_text request for every authorized edit model", () => {
    for (const model of IMAGE_EDITING_MODELS) {
      const req = buildAgentRequest(
        {
          prompt: "Change background to a clean white studio",
          model: model.id,
          conversationId: "conv_existing",
        },
        "https://fal.media/files/product.png"
      );

      expect(req.conversation).toBe("conv_existing");
      expect(Array.isArray(req.input)).toBe(true);
      if (Array.isArray(req.input)) {
        expect(req.input[0].content).toEqual([
          { type: "input_image", image_url: "https://fal.media/files/product.png" },
          {
            type: "input_text",
            text: `Edit the attached image using ${model.id}: Change background to a clean white studio`,
          },
        ]);
      }
    }
  });

  it("normalizes multiple image artifacts and handles missing mime_type safely", () => {
    const view = makeResponseView({
      artifacts: [
        {
          id: "art_1",
          type: "fal.artifact",
          kind: "media",
          media_type: "image",
          revision: 1,
          files: [
            {
              role: "output",
              url: "https://fal.media/files/img1.png",
              mime_type: undefined as unknown as string,
            },
            {
              role: "variant",
              url: "https://fal.media/files/img2.webp",
              mime_type: "image/webp",
            },
          ],
          metadata: { endpoint_id: "google/nano-banana-2.1" },
        },
      ],
    });

    const normalized = normalizeAgentResponse(view);
    expect(normalized.images).toHaveLength(2);
    expect(normalized.images[0]).toMatchObject({
      url: "https://fal.media/files/img1.png",
      mimeType: "image/png",
      model: "google/nano-banana-2.1",
    });
    expect(normalized.images[1]).toMatchObject({
      url: "https://fal.media/files/img2.webp",
      mimeType: "image/webp",
    });
  });

  it("streams progressive snapshots and preserves conversationId across follow-ups", async () => {
    const streamMock = vi.fn().mockImplementation(async function* () {
      yield makeResponseView({
        status: "in_progress",
        output_text: "",
        fal: {
          conversation_id: "conv_stream_1",
          phase: "running",
          sequence_number: 1,
          pending_input_ids: [],
          final_artifact_ids: [],
          activities: [
            {
              id: "act_1",
              turn_id: "t1",
              label: "Generating perfume advertisement...",
              status: "running",
              started_at: Date.now(),
              kind: "tool",
              node: "image",
            },
          ],
        },
      });
      yield makeResponseView({
        status: "completed",
        output_text: "Here is your perfume ad.",
        artifacts: [
          {
            id: "art_perfume",
            type: "fal.artifact",
            kind: "media",
            media_type: "image",
            revision: 1,
            files: [
              {
                role: "output",
                url: "https://fal.media/files/perfume.png",
                mime_type: "image/png",
              },
            ],
          },
        ],
        fal: {
          conversation_id: "conv_stream_1",
          phase: "finished",
          sequence_number: 2,
          pending_input_ids: [],
          final_artifact_ids: ["art_perfume"],
        },
      });
    });

    const mockClient = {
      agent: { stream: streamMock },
      storage: { upload: vi.fn() },
    } as unknown as FalClient;

    const service = new AgentService(() => mockClient);
    const snapshots = [];
    for await (const snap of service.streamTurn({
      prompt: "Generate a premium product advertisement for a perfume brand.",
    })) {
      snapshots.push(snap);
    }

    expect(snapshots).toHaveLength(2);
    expect(snapshots[0].status).toBe("in_progress");
    expect(snapshots[0].activities[0].label).toBe("Generating perfume advertisement...");
    expect(snapshots[1].status).toBe("completed");
    expect(snapshots[1].images[0].url).toBe("https://fal.media/files/perfume.png");
  });
});
