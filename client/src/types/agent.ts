export type ModelCategory = "text-to-image" | "image-editing";

export interface AuthorizedModel {
  id: string;
  label: string;
  category: ModelCategory;
  description: string;
}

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

export interface AgentQuestion {
  id: string;
  text: string;
  multiple: boolean;
  options: Array<{
    id: string;
    label: string;
    description?: string;
  }>;
  allow_text: boolean;
}

export type AgentInputRequest = {
  id: string;
  type: "fal.input_request";
  status: "pending" | "answered" | "rejected" | "expired" | "cancelled";
  prompt: string;
  expires_at?: string;
} & (
  | {
      kind: "clarification";
      questions: AgentQuestion[];
    }
  | {
      kind: "approval";
      target: {
        item_id: string;
        revision: number;
      };
      accepted_answers: Array<"approve" | "reject">;
    }
);

export type AgentAnswer =
  | {
      kind: "answers";
      answers: Array<{
        question_id: string;
        selected_option_ids: string[];
        text?: string;
      }>;
    }
  | {
      kind: "approval";
      decision: "approve" | "reject";
    };

export interface AgentTurnResult {
  responseId: string;
  conversationId: string;
  status: "queued" | "in_progress" | "completed" | "incomplete" | "failed" | "cancelled";
  phase: "queued" | "running" | "waiting_for_input" | "cancelling" | "finished";
  outputText: string;
  images: GeneratedImageResult[];
  pendingInputs: AgentInputRequest[];
  activities: AgentActivitySummary[];
  error: { code: string; message: string } | null;
  uploadedImageUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  uploadedImagePreviewUrl?: string;
  uploadedImageName?: string;
  requestedModel?: string;
  status?: AgentTurnResult["status"];
  phase?: AgentTurnResult["phase"];
  responseId?: string;
  images?: GeneratedImageResult[];
  activities?: AgentActivitySummary[];
  pendingInputs?: AgentInputRequest[];
  error?: string | null;
}

export interface Conversation {
  id: string;
  title: string;
  falConversationId?: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}
