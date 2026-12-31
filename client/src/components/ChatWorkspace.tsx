import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Square,
  Sparkles,
  User,
  X,
} from "lucide-react";
import {
  ASPECT_RATIOS,
  IMAGE_EDITING_MODELS,
  TEXT_TO_IMAGE_MODELS,
} from "../constants/models";
import type { AgentAnswer, Conversation } from "../types/agent";
import { validateImageFile } from "../utils/uploadValidation";
import { ImageCard } from "./ImageCard";
import { PendingInputCard } from "./PendingInputCard";

interface ChatWorkspaceProps {
  conversation: Conversation;
  isStreaming: boolean;
  onSendMessage: (params: {
    prompt: string;
    model: string;
    aspectRatio: string;
    imageFile: File | null;
  }) => Promise<void>;
  onAnswerPendingInput: (
    responseId: string,
    inputRequestId: string,
    answer: AgentAnswer
  ) => Promise<void>;
  onCancelStreaming: () => void;
}

export function ChatWorkspace({
  conversation,
  isStreaming,
  onSendMessage,
  onAnswerPendingInput,
  onCancelStreaming,
}: ChatWorkspaceProps) {
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("auto");
  const [aspectRatio, setAspectRatio] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const availableModels = imageFile ? IMAGE_EDITING_MODELS : TEXT_TO_IMAGE_MODELS;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.messages]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setUploadError(validation.message);
      return;
    }

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }

    setUploadError(null);
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    if (model !== "auto" && !IMAGE_EDITING_MODELS.some((m) => m.id === model)) {
      setModel("auto");
    }
  };

  const clearAttachment = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageFile(null);
    setImagePreviewUrl(null);
    setUploadError(null);
    if (model !== "auto" && !TEXT_TO_IMAGE_MODELS.some((m) => m.id === model)) {
      setModel("auto");
    }
  };

  const submitFollowUp = async () => {
    if (!prompt.trim() || isStreaming) return;
    const currentPrompt = prompt.trim();
    const currentFile = imageFile;
    const currentModel = model;
    const currentRatio = aspectRatio;

    setPrompt("");
    setImageFile(null);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
    }
    setUploadError(null);

    await onSendMessage({
      prompt: currentPrompt,
      model: currentModel,
      aspectRatio: currentRatio,
      imageFile: currentFile,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitFollowUp();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitFollowUp();
    }
  };

  return (
    <div className="chat-workspace">
      <div className="chat-messages">
        {conversation.messages.map((msg) => {
          const isUser = msg.role === "user";
          const isActiveRun =
            !isUser &&
            (msg.status === "queued" || msg.status === "in_progress") &&
            !msg.error;

          return (
            <div
              key={msg.id}
              className={`message-row ${isUser ? "is-user" : "is-assistant"}`}
            >
              <div className="message-avatar" aria-hidden="true">
                {isUser ? <User size={16} /> : <Sparkles size={16} />}
              </div>

              <div className="message-body">
                <div className="message-meta">
                  <span className="message-author">
                    {isUser ? "You" : "AI Creative Agent"}
                  </span>
                  {msg.requestedModel && msg.requestedModel !== "auto" && (
                    <span className="message-model-tag">{msg.requestedModel}</span>
                  )}
                </div>

                {msg.uploadedImagePreviewUrl && (
                  <div className="user-attachment-box">
                    <img
                      src={msg.uploadedImagePreviewUrl}
                      alt={msg.uploadedImageName || "Uploaded reference"}
                      className="user-attachment-img"
                    />
                    {msg.uploadedImageName && (
                      <span className="user-attachment-name">{msg.uploadedImageName}</span>
                    )}
                  </div>
                )}

                {msg.text && <div className="message-text">{msg.text}</div>}

                {isActiveRun && (
                  <div className="agent-status-panel" role="status" aria-live="polite">
                    <div className="agent-status-top">
                      <Loader2 size={15} className="spin" />
                      <span>
                        {msg.phase === "queued"
                          ? "Queued with fal Agent..."
                          : msg.phase === "waiting_for_input"
                          ? "Waiting for your input..."
                          : "Agent executing workflow..."}
                      </span>
                      {isStreaming && (
                        <button
                          type="button"
                          className="cancel-run-btn"
                          onClick={onCancelStreaming}
                        >
                          <Square size={12} />
                          <span>Stop</span>
                        </button>
                      )}
                    </div>

                    {msg.activities && msg.activities.length > 0 && (
                      <ul className="activity-list">
                        {msg.activities.map((act) => (
                          <li key={act.id} className={`activity-item is-${act.status}`}>
                            {act.status === "completed" ? (
                              <CheckCircle2 size={13} />
                            ) : (
                              <Loader2 size={13} className="spin" />
                            )}
                            <span>{act.label}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {msg.error && (
                  <div className="message-error" role="alert">
                    <AlertCircle size={16} />
                    <span>{msg.error}</span>
                  </div>
                )}

                {msg.pendingInputs &&
                  msg.pendingInputs.length > 0 &&
                  msg.responseId &&
                  msg.pendingInputs.map((req) => (
                    <PendingInputCard
                      key={req.id}
                      request={req}
                      disabled={isStreaming}
                      onSubmitAnswer={(inputRequestId, answer) =>
                        onAnswerPendingInput(msg.responseId!, inputRequestId, answer)
                      }
                    />
                  ))}

                {msg.images && msg.images.length > 0 && (
                  <div className="image-grid">
                    {msg.images.map((img, idx) => (
                      <ImageCard key={img.id} image={img} index={idx} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-composer-wrapper">
        <form className="prompt-composer chat-composer" onSubmit={handleSubmit}>
          {imagePreviewUrl && imageFile && (
            <div className="attachment-preview-row">
              <div className="attachment-chip">
                <img src={imagePreviewUrl} alt="Upload preview" className="attachment-thumb" />
                <div className="attachment-info">
                  <span className="attachment-name">{imageFile.name}</span>
                  <span className="attachment-mode">Image editing mode</span>
                </div>
                <button
                  type="button"
                  className="attachment-remove"
                  onClick={clearAttachment}
                  aria-label="Remove uploaded image"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          {uploadError && (
            <div className="inline-error" role="alert">
              <AlertCircle size={14} />
              <span>{uploadError}</span>
            </div>
          )}

          <textarea
            className="prompt-textarea"
            rows={2}
            placeholder={
              imageFile
                ? "Describe the edits for your uploaded image..."
                : "Ask a follow-up or describe a new image..."
            }
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Follow-up prompt"
            disabled={isStreaming}
          />

          <div className="composer-toolbar">
            <div className="composer-controls">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={handleFileChange}
                aria-label="Upload image for editing"
              />
              <button
                type="button"
                className="toolbar-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming}
              >
                <ImagePlus size={16} />
                <span>{imageFile ? "Replace image" : "Upload image"}</span>
              </button>

              <select
                className="toolbar-select"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                aria-label="Select model"
                disabled={isStreaming}
              >
                <option value="auto">
                  Auto ({imageFile ? "Edit" : "Generate"})
                </option>
                {availableModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              <select
                className="toolbar-select"
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                aria-label="Aspect ratio"
                disabled={isStreaming}
              >
                <option value="">Ratio: Auto</option>
                {ASPECT_RATIOS.map((ratio) => (
                  <option key={ratio} value={ratio}>
                    {ratio}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="submit-btn"
              disabled={!prompt.trim() || isStreaming}
              aria-label="Send message"
            >
              <ArrowUp size={17} />
              <span>{isStreaming ? "Working..." : "Send"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
