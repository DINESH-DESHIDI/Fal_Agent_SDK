import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  ImagePlus,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import {
  ASPECT_RATIOS,
  EXAMPLE_PROMPTS,
  IMAGE_EDITING_MODELS,
  TEXT_TO_IMAGE_MODELS,
} from "../constants/models";
import { validateImageFile } from "../utils/uploadValidation";

interface WelcomeScreenProps {
  isSubmitting: boolean;
  serverConfigured: boolean | null;
  onSubmitPrompt: (params: {
    prompt: string;
    model: string;
    aspectRatio: string;
    imageFile: File | null;
  }) => Promise<void>;
}

export function WelcomeScreen({
  isSubmitting,
  serverConfigured,
  onSubmitPrompt,
}: WelcomeScreenProps) {
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("auto");
  const [aspectRatio, setAspectRatio] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const availableModels = imageFile ? IMAGE_EDITING_MODELS : TEXT_TO_IMAGE_MODELS;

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
    // Reset model if current selection isn't an edit model
    if (model !== "auto" && !IMAGE_EDITING_MODELS.some((m) => m.id === model)) {
      setModel("auto");
    }
  };

  const handleRemoveImage = () => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isSubmitting) return;
    await onSubmitPrompt({
      prompt: prompt.trim(),
      model,
      aspectRatio,
      imageFile,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (prompt.trim() && !isSubmitting) {
        void onSubmitPrompt({
          prompt: prompt.trim(),
          model,
          aspectRatio,
          imageFile,
        });
      }
    }
  };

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

        <form className="prompt-composer welcome-composer" onSubmit={handleSubmit}>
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
                  onClick={handleRemoveImage}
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
            rows={3}
            placeholder={
              imageFile
                ? "Describe how you want to edit this image..."
                : "Describe an image to generate, or upload an image to edit..."
            }
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Creative prompt"
            disabled={isSubmitting}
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
                disabled={isSubmitting}
              >
                <ImagePlus size={16} />
                <span>{imageFile ? "Replace image" : "Upload image"}</span>
              </button>

              <select
                className="toolbar-select"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                aria-label="Select model"
                disabled={isSubmitting}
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
                disabled={isSubmitting}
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
              disabled={!prompt.trim() || isSubmitting}
              aria-label="Submit creative request"
            >
              <ArrowUp size={17} />
              <span>{isSubmitting ? "Working..." : "Create"}</span>
            </button>
          </div>
        </form>

        <div className="examples-section">
          <p className="examples-label">Try an example prompt</p>
          <div className="examples-grid">
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example.title}
                type="button"
                className="example-card"
                onClick={() => {
                  setPrompt(example.prompt);
                  if (example.mode === "edit" && !imageFile) {
                    fileInputRef.current?.click();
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
