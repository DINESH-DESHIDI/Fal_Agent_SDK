import { useState } from "react";
import { AlertCircle, Sparkles, Wand2 } from "lucide-react";
import { EXAMPLE_PROMPTS } from "../constants/models";
import { PromptComposer, type PromptSubmitPayload } from "./PromptComposer";

interface WelcomeScreenProps {
  isSubmitting: boolean;
  serverConfigured: boolean | null;
  onSubmitPrompt: (params: PromptSubmitPayload) => Promise<void>;
}

export function WelcomeScreen({
  isSubmitting,
  serverConfigured,
  onSubmitPrompt,
}: WelcomeScreenProps) {
  const [selectedPrompt, setSelectedPrompt] = useState<string | undefined>(undefined);
  const [uploadTrigger, setUploadTrigger] = useState(0);

  return (
    <div className="welcome-container">
      <div className="welcome-inner">
        {serverConfigured === false && (
          <div className="config-banner" role="alert">
            <AlertCircle size={16} />
            <span>
              Backend <code>FAL_KEY</code> is not configured yet. Add your key to{" "}
              <code>server/.env</code> to run live generations.
            </span>
          </div>
        )}

        <div className="welcome-hero">
          <div className="welcome-badge">
            <Sparkles size={14} />
            <span>Creative Studio Workspace</span>
          </div>
          <h1 className="welcome-title">AI Creative Agent</h1>
          <p className="welcome-subtitle">
            Describe what you want to create or upload an image to edit. The agent
            selects an authorized model, executes the workflow, and iterates with you.
          </p>

          <div className="capability-pills">
            <span className="capability-pill">
              <Sparkles size={13} />
              Generate images from text
            </span>
            <span className="capability-pill">
              <Wand2 size={13} />
              Edit &amp; restyle uploaded images
            </span>
          </div>
        </div>

        <PromptComposer
          className="welcome-composer"
          rows={3}
          promptLabel="Creative prompt"
          submitLabel="Submit creative request"
          submitButtonText="Create"
          placeholder="Describe an image to generate, or upload an image to edit..."
          editPlaceholder="Describe how you want to edit this image..."
          disabled={isSubmitting}
          externalPrompt={selectedPrompt}
          triggerUploadToken={uploadTrigger}
          onSubmit={onSubmitPrompt}
        />

        <div className="examples-section">
          <p className="examples-label">Try an example prompt</p>
          <div className="examples-grid">
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example.title}
                type="button"
                className="example-card"
                onClick={() => {
                  setSelectedPrompt(example.prompt);
                  if (example.mode === "edit") {
                    setUploadTrigger((n) => n + 1);
                  }
                }}
              >
                <div className="example-card-top">
                  <span className="example-title">{example.title}</span>
                  <span className={`example-tag ${example.mode}`}>
                    {example.mode === "edit" ? "Edit" : "Generate"}
                  </span>
                </div>
                <p className="example-text">{example.prompt}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
