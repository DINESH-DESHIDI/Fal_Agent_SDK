export type ModelCategory = "text-to-image" | "image-editing";

export interface AuthorizedModel {
  id: string;
  label: string;
  category: ModelCategory;
  description: string;
}

export const TEXT_TO_IMAGE_MODELS: readonly AuthorizedModel[] = [
  {
    id: "fal-ai/flux/schnell",
    label: "FLUX.1 Schnell",
    category: "text-to-image",
    description: "Fast, lightweight image generation for quick iterations.",
  },
  {
    id: "fal-ai/flux/dev",
    label: "FLUX.1 Dev",
    category: "text-to-image",
    description: "High-quality detailed text-to-image generation.",
  },
  {
    id: "google/nano-banana-2.1",
    label: "Nano Banana 2.1",
    category: "text-to-image",
    description: "Photorealistic and creative text-to-image generation.",
  },
  {
    id: "openai/gpt-image-2",
    label: "GPT Image 2",
    category: "text-to-image",
    description: "Strong instruction following and typography rendering.",
  },
] as const;

export const IMAGE_EDITING_MODELS: readonly AuthorizedModel[] = [
  {
    id: "google/nano-banana-2.1/edit",
    label: "Nano Banana 2.1 Edit",
    category: "image-editing",
    description: "Natural-language image editing and studio restyling.",
  },
  {
    id: "openai/gpt-image-2/edit",
    label: "GPT Image 2 Edit",
    category: "image-editing",
    description: "Instruction-guided image editing and composition.",
  },
] as const;

export const AUTHORIZED_MODELS: readonly AuthorizedModel[] = [
  ...TEXT_TO_IMAGE_MODELS,
  ...IMAGE_EDITING_MODELS,
];

const TEXT_TO_IMAGE_IDS = new Set(TEXT_TO_IMAGE_MODELS.map((m) => m.id));
const IMAGE_EDITING_IDS = new Set(IMAGE_EDITING_MODELS.map((m) => m.id));
const ALL_AUTHORIZED_IDS = new Set(AUTHORIZED_MODELS.map((m) => m.id));

export function isAuthorizedModel(modelId: string): boolean {
  return ALL_AUTHORIZED_IDS.has(modelId);
}

export function isAuthorizedTextToImageModel(modelId: string): boolean {
  return TEXT_TO_IMAGE_IDS.has(modelId);
}

export function isAuthorizedEditModel(modelId: string): boolean {
  return IMAGE_EDITING_IDS.has(modelId);
}

export function validateModelSelection(
  modelId: string | undefined,
  hasImage: boolean
): { valid: true; modelId?: string } | { valid: false; message: string } {
  if (!modelId || modelId === "auto") {
    return { valid: true, modelId: undefined };
  }

  if (!isAuthorizedModel(modelId)) {
    return {
      valid: false,
      message: `Model "${modelId}" is not authorized. Only the 6 approved image models are permitted.`,
    };
  }

  if (hasImage && !isAuthorizedEditModel(modelId)) {
    return {
      valid: false,
      message: `Model "${modelId}" is a text-to-image model and cannot be used for image editing. Please select an authorized edit model or Auto.`,
    };
  }

  if (!hasImage && isAuthorizedEditModel(modelId)) {
    return {
      valid: false,
      message: `Model "${modelId}" requires an uploaded image for editing. Please upload an image or choose a text-to-image model.`,
    };
  }

  return { valid: true, modelId };
}
