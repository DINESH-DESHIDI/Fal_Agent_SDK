import { useState } from "react";
import { Check, HelpCircle, X } from "lucide-react";
import type { AgentAnswer, AgentInputRequest } from "../types/agent";

interface PendingInputCardProps {
  request: AgentInputRequest;
  disabled?: boolean;
  onSubmitAnswer: (inputRequestId: string, answer: AgentAnswer) => Promise<void>;
}

export function PendingInputCard({
  request,
  disabled,
  onSubmitAnswer,
}: PendingInputCardProps) {
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (request.status !== "pending") return null;

  if (request.kind === "approval") {
    const handleApproval = async (decision: "approve" | "reject") => {
      setSubmitting(true);
      try {
        await onSubmitAnswer(request.id, { kind: "approval", decision });
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="pending-input-card">
        <div className="pending-input-header">
          <HelpCircle size={16} />
          <span>Agent Approval Required</span>
        </div>
        <p className="pending-input-prompt">{request.prompt}</p>
        <div className="pending-input-actions">
          <button
            type="button"
            className="primary-btn"
            disabled={disabled || submitting}
            onClick={() => handleApproval("approve")}
          >
            <Check size={15} />
            Approve
          </button>
          <button
            type="button"
            className="secondary-btn"
            disabled={disabled || submitting}
            onClick={() => handleApproval("reject")}
          >
            <X size={15} />
            Reject
          </button>
        </div>
      </div>
    );
  }

  const toggleOption = (questionId: string, optionId: string, multiple: boolean) => {
    setSelectedOptions((prev) => {
      const current = prev[questionId] ?? [];
      if (multiple) {
        const exists = current.includes(optionId);
        return {
          ...prev,
          [questionId]: exists ? current.filter((id) => id !== optionId) : [...current, optionId],
        };
      }
      return { ...prev, [questionId]: [optionId] };
    });
  };

  const handleSubmitClarification = async () => {
    setSubmitting(true);
    try {
      await onSubmitAnswer(request.id, {
        kind: "answers",
        answers: request.questions.map((q) => ({
          question_id: q.id,
          selected_option_ids: selectedOptions[q.id] ?? [],
          text: textAnswers[q.id]?.trim() || undefined,
        })),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pending-input-card">
      <div className="pending-input-header">
        <HelpCircle size={16} />
        <span>Agent Clarification</span>
      </div>
      {request.prompt && <p className="pending-input-prompt">{request.prompt}</p>}

      <div className="clarification-questions">
        {request.questions.map((q) => (
          <div key={q.id} className="clarification-question">
            <p className="clarification-question-text">{q.text}</p>
            {q.options.length > 0 && (
              <div className="clarification-options">
                {q.options.map((opt) => {
                  const isSelected = (selectedOptions[q.id] ?? []).includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`clarification-option ${isSelected ? "is-selected" : ""}`}
                      onClick={() => toggleOption(q.id, opt.id, q.multiple)}
                      disabled={disabled || submitting}
                    >
                      <span>{opt.label}</span>
                      {opt.description && <small>{opt.description}</small>}
                    </button>
                  );
                })}
              </div>
            )}
            {q.allow_text && (
              <input
                type="text"
                className="clarification-text-input"
                placeholder="Or type your answer..."
                value={textAnswers[q.id] ?? ""}
                onChange={(e) =>
                  setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                disabled={disabled || submitting}
              />
            )}
          </div>
        ))}
      </div>

      <div className="pending-input-actions">
        <button
          type="button"
          className="primary-btn"
          disabled={disabled || submitting}
          onClick={handleSubmitClarification}
        >
          {submitting ? "Submitting..." : "Continue"}
        </button>
      </div>
    </div>
  );
}
