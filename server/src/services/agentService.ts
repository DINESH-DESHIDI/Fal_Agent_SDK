import type {
  AgentActivity,
  AgentAnswer,
  AgentArtifact,
  AgentInputRequest,
  AgentRequest,
  AgentResponseView,
  AgentStatus,
  FalClient,
} from "@fal-ai/client";
import { AppError, getServerConfig } from "../config/env.js";
import {
  AUTHORIZED_MODELS,
  isAuthorizedEditModel,
  isAuthorizedTextToImageModel,
  validateModelSelection,
} from "../config/models.js";
import { getFalClient } from "./falClient.js";

export interface GeneratedImageResult {
  id: string;
  url: string;
  mimeType: string;
  model?: string;
  role: string;
}

export interface AgentActivitySummary {
  id: string;
  label: string;
  status: "running" | "completed";
  kind: "tool" | "reasoning";
  name?: string;
}

export interface AgentTurnResult {
  responseId: string;
  conversationId: string;
  status: AgentStatus;
  phase: "queued" | "running" | "waiting_for_input" | "cancelling" | "finished";
  outputText: string;
  images: GeneratedImageResult[];
  pendingInputs: AgentInputRequest[];
  activities: AgentActivitySummary[];
  error: { code: string; message: string } | null;
  uploadedImageUrl?: string;
}

export interface RunAgentTurnInput {
  prompt: string;
  conversationId?: string;
  model?: string;
  aspectRatio?: "1:1" | "16:9" | "9:16" | "4:3" | "3:4" | "3:2" | "2:3";
  imageFile?: {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
  };
  signal?: AbortSignal;
}

const AUTHORIZED_ID_LIST = AUTHORIZED_MODELS.map((m) => m.id).join(", ");

function extractModelFromMetadataOrActivities(
  artifact: AgentArtifact,
  activities?: AgentActivity[]
): string | undefined {
  const meta = artifact.metadata;
  if (meta) {
    for (const key of ["endpoint_id", "model", "model_id", "endpointId"]) {
      const val = meta[key];
      if (typeof val === "string" && val.trim()) {
        return val;
      }
    }
  }

  if (activities) {
    for (const act of activities) {
      if (act.kind === "tool" && act.arguments && typeof act.arguments === "object" && !Array.isArray(act.arguments)) {
        const args = act.arguments as Record<string, unknown>;
        for (const key of ["endpoint_id", "model", "model_id"]) {
          if (typeof args[key] === "string" && args[key].trim()) {
            return args[key] as string;
          }
        }
      }
    }
  }

  return undefined;
}

export function normalizeAgentResponse(
  response: AgentResponseView,
  uploadedImageUrl?: string,
  requestedModel?: string
): AgentTurnResult {
  const activities = response.fal.activities ?? [];
  const images: GeneratedImageResult[] = [];

  for (const artifact of response.artifacts ?? []) {
    const files = artifact.files ?? [];
    const isImageArtifact =
      artifact.media_type === "image" ||
      files.some((f) => (f.mime_type ?? "").startsWith("image/"));

    if (!isImageArtifact) continue;

    const detectedModel =
      extractModelFromMetadataOrActivities(artifact, activities) ?? requestedModel;

    for (const file of files) {
      const mime = file.mime_type ?? "image/png";
      if (file.url && (mime.startsWith("image/") || artifact.media_type === "image")) {
        images.push({
          id: `${artifact.id}:${file.role || images.length}`,
          url: file.url,
          mimeType: mime,
          model: detectedModel,
          role: file.role || "output",
        });
      }
    }
  }

  const activitySummaries: AgentActivitySummary[] = activities.map((act) => ({
    id: act.id,
    label: act.label,
    status: act.status,
    kind: act.kind,
    name: act.kind === "tool" ? act.name : undefined,
  }));

  return {
    responseId: response.id,
    conversationId: response.fal.conversation_id,
    status: response.status,
    phase: response.fal.phase,
    outputText: response.output_text ?? "",
    images,
    pendingInputs: response.pending_inputs ?? [],
    activities: activitySummaries,
    error: response.error ? { code: response.error.code, message: response.error.message } : null,
    uploadedImageUrl,
  };
}

export function buildAgentRequest(
  input: RunAgentTurnInput,
  uploadedImageUrl?: string
): AgentRequest {
  const hasImage = Boolean(uploadedImageUrl);
  const modelValidation = validateModelSelection(input.model, hasImage);
  if (!modelValidation.valid) {
    throw new AppError(modelValidation.message, 400, "UNAUTHORIZED_MODEL");
  }

  const selectedModel = modelValidation.modelId;
  const trimmedPrompt = input.prompt.trim();

  // Pass the clean user prompt; use SDK generation_settings_overrides for model selection
  // and avoid bracketed system-style text that triggers fal's prompt-injection screen.
  const promptText =
    selectedModel && isAuthorizedEditModel(selectedModel)
      ? `Edit the attached image using ${selectedModel}: ${trimmedPrompt}`
      : trimmedPrompt;

  const requestInput: AgentRequest["input"] = uploadedImageUrl
    ? [
        {
          role: "user",
          content: [
            { type: "input_image", image_url: uploadedImageUrl },
            { type: "input_text", text: promptText },
          ],
        },
      ]
    : promptText;

  const falOptions: NonNullable<AgentRequest["fal"]> = {
    on_ambiguity: "ask",
  };

  if (selectedModel && isAuthorizedTextToImageModel(selectedModel)) {
    falOptions.generation_settings_overrides = {
      preferredModels: {
        "text-to-image": selectedModel,
      },
      ...(input.aspectRatio
        ? { preferences: { aspect_ratio: input.aspectRatio } }
        : {}),
    };
  } else if (input.aspectRatio) {
    falOptions.generation_settings_overrides = {
      preferences: { aspect_ratio: input.aspectRatio },
    };
  }

  if (input.conversationId) {
    return {
      conversation: input.conversationId,
      input: requestInput,
      fal: falOptions,
    };
  }

  return {
    input: requestInput,
    fal: falOptions,
  };
}

export class AgentService {
  private readonly getClient: () => FalClient;

  constructor(clientFactory: () => FalClient = getFalClient) {
    this.getClient = clientFactory;
  }

  async uploadImage(
    client: FalClient,
    imageFile: NonNullable<RunAgentTurnInput["imageFile"]>
  ): Promise<string> {
    const blob = new Blob([new Uint8Array(imageFile.buffer)], {
      type: imageFile.mimetype,
    });
    const url = await client.storage.upload(blob);
    if (!url || typeof url !== "string") {
      throw new AppError("Failed to upload image to fal storage.", 502, "UPLOAD_FAILED");
    }
    return url;
  }

  async runTurn(input: RunAgentTurnInput): Promise<AgentTurnResult> {
    const client = this.getClient();
    const { requestTimeoutMs } = getServerConfig();

    let uploadedImageUrl: string | undefined;
    if (input.imageFile) {
      uploadedImageUrl = await this.uploadImage(client, input.imageFile);
    }

    const request = buildAgentRequest(input, uploadedImageUrl);
    const response = await client.agent.run(request, {
      signal: input.signal,
      timeoutMs: requestTimeoutMs,
    });

    if (response.status === "failed" && response.error) {
      return normalizeAgentResponse(response, uploadedImageUrl, input.model);
    }

    return normalizeAgentResponse(response, uploadedImageUrl, input.model);
  }

  async *streamTurn(input: RunAgentTurnInput): AsyncGenerator<AgentTurnResult, void, unknown> {
    const client = this.getClient();
    const { requestTimeoutMs } = getServerConfig();

    let uploadedImageUrl: string | undefined;
    if (input.imageFile) {
      uploadedImageUrl = await this.uploadImage(client, input.imageFile);
    }

    const request = buildAgentRequest(input, uploadedImageUrl);
    for await (const snapshot of client.agent.stream(request, {
      signal: input.signal,
      timeoutMs: requestTimeoutMs,
    })) {
      yield normalizeAgentResponse(snapshot, uploadedImageUrl, input.model);
    }
  }

  async answerPendingInput(params: {
    responseId: string;
    inputRequestId: string;
    answer: AgentAnswer;
    signal?: AbortSignal;
  }): Promise<AgentTurnResult> {
    const client = this.getClient();
    const { requestTimeoutMs } = getServerConfig();

    const answered = await client.agent.responses.answer(
      params.responseId,
      {
        input_request_id: params.inputRequestId,
        answer: params.answer,
      },
      {
        signal: params.signal,
        timeoutMs: requestTimeoutMs,
      }
    );

    // Wait for completion if still running after answering
    const finalResponse =
      answered.fal.phase === "finished" || answered.fal.phase === "waiting_for_input"
        ? answered
        : await client.agent.responses.wait(answered.id, {
            signal: params.signal,
            timeoutMs: requestTimeoutMs,
          });

    return normalizeAgentResponse(finalResponse);
  }

  async cancelResponse(responseId: string): Promise<AgentTurnResult> {
    const client = this.getClient();
    const response = await client.agent.responses.cancel(responseId);
    return normalizeAgentResponse(response);
  }
}
