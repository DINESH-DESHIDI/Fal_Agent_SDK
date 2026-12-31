import { useEffect, useRef } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Square,
  Sparkles,
  User,
} from "lucide-react";
import type { AgentAnswer, Conversation } from "../types/agent";
import { ImageCard } from "./ImageCard";
import { PendingInputCard } from "./PendingInputCard";
import { PromptComposer, type PromptSubmitPayload } from "./PromptComposer";

interface ChatWorkspaceProps {
  conversation: Conversation;
  isStreaming: boolean;
  onSendMessage: (params: PromptSubmitPayload) => Promise<void>;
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
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.messages]);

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
        <PromptComposer
          className="chat-composer"
          rows={2}
          promptLabel="Follow-up prompt"
          submitLabel="Send message"
          submitButtonText="Send"
          placeholder="Ask a follow-up or describe a new image..."
          editPlaceholder="Describe the edits for your uploaded image..."
          disabled={isStreaming}
          clearOnSubmit
          onSubmit={onSendMessage}
        />
      </div>
    </div>
  );
}
