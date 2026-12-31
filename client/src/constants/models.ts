import type { AuthorizedModel } from "../types/agent";

export const TEXT_TO_IMAGE_MODELS: readonly AuthorizedModel[] = [
  {
    id: "fal-ai/flux/schnell",
    label: "FLUX.1 Schnell (Fastest)",
    category: "text-to-image",
    description: "Fast, lightweight image generation",
  },
  {
    id: "fal-ai/flux/dev",
    label: "FLUX.1 Dev",
    category: "text-to-image",
    description: "High-quality detailed generation",
  },
  {
    id: "google/nano-banana-2.1",
    label: "Nano Banana 2.1",
    category: "text-to-image",
    description: "Photorealistic & creative generation",
  },
  {
    id: "openai/gpt-image-2",
    label: "GPT Image 2",
    category: "text-to-image",
    description: "Strong typography & instruction following",
  },
] as const;

export const IMAGE_EDITING_MODELS: readonly AuthorizedModel[] = [
  {
    id: "google/nano-banana-2.1/edit",
    label: "Nano Banana 2.1 Edit",
    category: "image-editing",
    description: "Natural-language studio restyling & edits",
  },
  {
    id: "openai/gpt-image-2/edit",
    label: "GPT Image 2 Edit",
    category: "image-editing",
    description: "Instruction-guided image editing",
  },
] as const;

export const AUTHORIZED_MODELS: readonly AuthorizedModel[] = [
  ...TEXT_TO_IMAGE_MODELS,
  ...IMAGE_EDITING_MODELS,
];

export interface ExamplePrompt {
  title: string;
  prompt: string;
  mode: "generate" | "edit";
}

export const EXAMPLE_PROMPTS: readonly ExamplePrompt[] = [
  {
    title: "Cinematic Landscape",
    prompt: "Create a cinematic landscape with mountains and dramatic lighting.",
    mode: "generate",
  },
  {
    title: "Luxury Perfume Ad",
    prompt: "Generate a premium product advertisement for a perfume brand.",
    mode: "generate",
  },
  {
    title: "Coffee Shop Poster",
    prompt: "Create a professional social media poster for a coffee shop.",
    mode: "generate",
  },
  {
    title: "Studio Product Edit",
    prompt: "Turn my uploaded product image into a clean studio advertisement.",
    mode: "edit",
  },
] as const;

export const ASPECT_RATIOS = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"] as const;
export type AspectRatioOption = (typeof ASPECT_RATIOS)[number];
