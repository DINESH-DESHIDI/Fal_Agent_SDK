import { describe, expect, it } from "vitest";
import {
  AUTHORIZED_MODELS,
  IMAGE_EDITING_MODELS,
  TEXT_TO_IMAGE_MODELS,
  isAuthorizedModel,
  validateModelSelection,
} from "../../src/config/models.js";

describe("Authorized Models Allowlist", () => {
  it("contains strictly the 6 authorized models (4 text-to-image, 2 image-editing)", () => {
    expect(AUTHORIZED_MODELS).toHaveLength(6);
    expect(TEXT_TO_IMAGE_MODELS.map((m) => m.id)).toEqual([
      "fal-ai/flux/schnell",
      "fal-ai/flux/dev",
      "google/nano-banana-2.1",
      "openai/gpt-image-2",
    ]);
    expect(IMAGE_EDITING_MODELS.map((m) => m.id)).toEqual([
      "google/nano-banana-2.1/edit",
      "openai/gpt-image-2/edit",
    ]);
  });

  it("rejects unauthorized or video models", () => {
    expect(isAuthorizedModel("fal-ai/kling-video/v1.6/pro/text-to-video")).toBe(false);
    expect(isAuthorizedModel("fal-ai/fast-sdxl")).toBe(false);

    const check = validateModelSelection("fal-ai/fast-sdxl", false);
    expect(check.valid).toBe(false);
  });

  it("enforces matching model mode for generation vs editing", () => {
    expect(validateModelSelection("fal-ai/flux/schnell", false)).toEqual({
      valid: true,
      modelId: "fal-ai/flux/schnell",
    });

    const t2iWithImage = validateModelSelection("fal-ai/flux/schnell", true);
    expect(t2iWithImage.valid).toBe(false);

    const editWithoutImage = validateModelSelection("google/nano-banana-2.1/edit", false);
    expect(editWithoutImage.valid).toBe(false);

    expect(validateModelSelection("google/nano-banana-2.1/edit", true)).toEqual({
      valid: true,
      modelId: "google/nano-banana-2.1/edit",
    });
  });
});
