import { useState } from "react";
import { AlertCircle, Download, Expand, Sparkles, X } from "lucide-react";
import type { GeneratedImageResult } from "../types/agent";

interface ImageCardProps {
  image: GeneratedImageResult;
  index: number;
}

export function ImageCard({ image, index }: ImageCardProps) {
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await fetch(image.url);
      if (!response.ok) throw new Error("Fetch failed");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const ext = image.mimeType.includes("jpeg")
        ? "jpg"
        : image.mimeType.includes("webp")
        ? "webp"
        : "png";
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `ai-creative-agent-${index + 1}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      // Fallback: open direct URL in new tab if CORS blocks blob download
      window.open(image.url, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="image-card">
        <div className="image-card-preview">
          {!loaded && !loadFailed && (
            <div className="image-card-skeleton" aria-label="Loading generated image">
              <div className="spinner-ring" />
              <span>Loading image...</span>
            </div>
          )}

          {loadFailed ? (
            <div className="image-card-error" role="alert">
              <AlertCircle size={20} />
              <span>Unable to load generated image preview.</span>
              <a href={image.url} target="_blank" rel="noopener noreferrer" className="text-link">
                Open image URL
              </a>
            </div>
          ) : (
            <img
              src={image.url}
              alt={`Generated creative output ${index + 1}`}
              className={`image-card-img ${loaded ? "is-loaded" : "is-loading"}`}
              onLoad={() => setLoaded(true)}
              onError={() => setLoadFailed(true)}
              onClick={() => setLightboxOpen(true)}
            />
          )}
        </div>

        <div className="image-card-footer">
          <div className="image-card-meta">
            {image.model ? (
              <span className="model-badge" title={`Generated with ${image.model}`}>
                <Sparkles size={12} />
                {image.model}
              </span>
            ) : (
              <span className="model-badge">
                <Sparkles size={12} />
                fal Agent
              </span>
            )}
          </div>

          <div className="image-card-actions">
            {loaded && !loadFailed && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => setLightboxOpen(true)}
                aria-label="Expand image preview"
                title="Expand preview"
              >
                <Expand size={15} />
              </button>
            )}
            <button
              type="button"
              className="download-btn"
              onClick={handleDownload}
              disabled={downloading}
              aria-label={`Download generated image ${index + 1}`}
            >
              <Download size={15} />
              <span>{downloading ? "Saving..." : "Download"}</span>
            </button>
          </div>
        </div>
      </div>

      {lightboxOpen && (
        <div
          className="lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded image preview"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            className="lightbox-close"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close preview"
          >
            <X size={20} />
          </button>
          <img
            src={image.url}
            alt={`Expanded creative output ${index + 1}`}
            className="lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
