import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowUp, ImagePlus, X } from "lucide-react";
import {
  ASPECT_RATIOS,
  IMAGE_EDITING_MODELS,
  TEXT_TO_IMAGE_MODELS,
} from "../constants/models";
import { validateImageFile } from "../utils/uploadValidation";

export interface PromptSubmitPayload {
  prompt: string;
  model: string;
  aspectRatio: string;
  imageFile: File | null;
}

interface PromptComposerProps {
  className?: string;
  rows?: number;
  promptLabel: string;
  submitLabel: string;
  submitButtonText: string;
  placeholder: string;
  editPlaceholder: string;
  disabled?: boolean;
  clearOnSubmit?: boolean;
  externalPrompt?: string;
  triggerUploadToken?: number;
  onSubmit: (payload: PromptSubmitPayload) => Promise<void>;
}

export function PromptComposer({
  className = "",
  rows = 2,
  promptLabel,
  submitLabel,
  submitButtonText,
  placeholder,
  editPlaceholder,
  disabled = false,
  clearOnSubmit = false,
  externalPrompt,
  triggerUploadToken,
  onSubmit,
}: PromptComposerProps) {
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("auto");
  const [aspectRatio, setAspectRatio] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (externalPrompt !== undefined) {
      setPrompt(externalPrompt);
    }
  }, [externalPrompt]);

  useEffect(() => {
    if (triggerUploadToken && triggerUploadToken > 0 && !imageFile) {
      fileInputRef.current?.click();
    }
  }, [triggerUploadToken, imageFile]);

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

  const submit = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || disabled) return;

    const payload: PromptSubmitPayload = {
      prompt: trimmed,
      model,
      aspectRatio,
      imageFile,
    };

    if (clearOnSubmit) {
      setPrompt("");
      setImageFile(null);
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
        setImagePreviewUrl(null);
      }
      setUploadError(null);
    }

    await onSubmit(payload);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submit();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <form className={`prompt-composer ${className}`.trim()} onSubmit={handleFormSubmit}>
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
        rows={rows}
        placeholder={imageFile ? editPlaceholder : placeholder}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-label={promptLabel}
        disabled={disabled}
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
            disabled={disabled}
          >
            <ImagePlus size={16} />
            <span>{imageFile ? "Replace image" : "Upload image"}</span>
          </button>

          <select
            className="toolbar-select"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            aria-label="Select model"
            disabled={disabled}
          >
            <option value="auto">Auto ({imageFile ? "Edit" : "Generate"})</option>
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
            disabled={disabled}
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
          disabled={!prompt.trim() || disabled}
          aria-label={submitLabel}
        >
          <ArrowUp size={17} />
          <span>{disabled ? "Working..." : submitButtonText}</span>
        </button>
      </div>
    </form>
  );
}
