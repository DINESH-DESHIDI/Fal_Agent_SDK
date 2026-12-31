import multer from "multer";
import type { Request, Response, NextFunction } from "express";
import { AppError } from "../config/env.js";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(
        new AppError(
          `Unsupported image format "${file.mimetype}". Supported formats: PNG, JPEG, WebP.`,
          400,
          "UNSUPPORTED_IMAGE_FORMAT"
        )
      );
      return;
    }
    cb(null, true);
  },
});

export function handleOptionalImageUpload(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const contentType = req.headers["content-type"] ?? "";
  if (!contentType.includes("multipart/form-data")) {
    next();
    return;
  }

  upload.single("image")(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        next(
          new AppError(
            "Uploaded image exceeds the 10 MB size limit.",
            400,
            "IMAGE_TOO_LARGE"
          )
        );
        return;
      }
      next(new AppError(`Invalid file upload: ${err.message}`, 400, "INVALID_UPLOAD"));
      return;
    }

    next(err);
  });
}
