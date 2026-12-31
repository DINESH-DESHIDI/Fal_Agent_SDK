export const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateImageFile(
  file: File
): { valid: true } | { valid: false; message: string } {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return {
      valid: false,
      message: `Unsupported image format "${file.type || "unknown"}". Please upload a PNG, JPEG, or WebP image.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      message: "The selected image file is empty.",
    };
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      message: "Image exceeds the 10 MB size limit. Please choose a smaller file.",
    };
  }

  return { valid: true };
}
