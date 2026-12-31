import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { AppError, getServerConfig } from "../config/env.js";
import { AUTHORIZED_MODELS, validateModelSelection } from "../config/models.js";
import { handleOptionalImageUpload } from "../middleware/upload.js";
import { AgentService } from "../services/agentService.js";
import {
  createAuthToken,
  extractBearerToken,
  requireAuth,
  verifyAuthToken,
} from "../utils/auth.js";
import { mapErrorToHttp } from "../utils/errors.js";

const loginBodySchema = z.object({
  id: z.string().trim().min(1, "Login ID is required."),
  password: z.string().min(1, "Password is required."),
});

const chatBodySchema = z.object({
  prompt: z.string().trim().min(1, "Prompt is required.").max(4000, "Prompt must be 4000 characters or fewer."),
  conversationId: z.string().trim().min(1).optional(),
  model: z.string().trim().min(1).optional(),
  aspectRatio: z.enum(["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"]).optional(),
});

const answerBodySchema = z.object({
  responseId: z.string().trim().min(1, "responseId is required."),
  inputRequestId: z.string().trim().min(1, "inputRequestId is required."),
  answer: z.union([
    z.object({
      kind: z.literal("answers"),
      answers: z.array(
        z.object({
          question_id: z.string().min(1),
          selected_option_ids: z.array(z.string()),
          text: z.string().optional(),
        })
      ),
    }),
    z.object({
      kind: z.literal("approval"),
      decision: z.enum(["approve", "reject"]),
    }),
  ]),
});

const cancelBodySchema = z.object({
  responseId: z.string().trim().min(1, "responseId is required."),
});

function parseTurnRequest(req: Request) {
  const parsed = chatBodySchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new AppError(firstIssue?.message ?? "Invalid request body.", 400, "VALIDATION_ERROR");
  }

  const hasImage = Boolean(req.file);
  const modelCheck = validateModelSelection(parsed.data.model, hasImage);
  if (!modelCheck.valid) {
    throw new AppError(modelCheck.message, 400, "UNAUTHORIZED_MODEL");
  }

  if (req.file && req.file.size === 0) {
    throw new AppError("Uploaded image file is empty.", 400, "INVALID_UPLOAD");
  }

  return {
    prompt: parsed.data.prompt,
    conversationId: parsed.data.conversationId,
    model: parsed.data.model,
    aspectRatio: parsed.data.aspectRatio,
    imageFile: req.file
      ? {
          buffer: req.file.buffer,
          mimetype: req.file.mimetype,
          originalname: req.file.originalname,
        }
      : undefined,
  };
}

export function createAgentRouter(agentService: AgentService = new AgentService()): Router {
  const router = Router();

  router.get("/health", (_req: Request, res: Response) => {
    const config = getServerConfig();
    res.json({
      ok: true,
      configured: Boolean(config.falKey),
      modelsCount: AUTHORIZED_MODELS.length,
    });
  });

  router.post("/auth/login", (req: Request, res: Response, next: NextFunction) => {
    const parsed = loginBodySchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      next(new AppError(firstIssue?.message ?? "Invalid credentials.", 400, "VALIDATION_ERROR"));
      return;
    }

    const config = getServerConfig();
    if (!config.loginId || !config.loginPassword) {
      next(
        new AppError(
          "Login credentials are not configured on the server.",
          503,
          "AUTH_NOT_CONFIGURED"
        )
      );
      return;
    }

    if (
      parsed.data.id !== config.loginId ||
      parsed.data.password !== config.loginPassword
    ) {
      next(new AppError("Invalid login ID or password.", 401, "INVALID_CREDENTIALS"));
      return;
    }

    const token = createAuthToken(parsed.data.id, config.authSecret);
    res.json({
      token,
      user: { id: parsed.data.id },
    });
  });

  router.get("/auth/session", (req: Request, res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);
    const config = getServerConfig();
    const payload = token ? verifyAuthToken(token, config.authSecret) : null;
    if (!payload) {
      next(new AppError("Not authenticated.", 401, "AUTH_REQUIRED"));
      return;
    }

    res.json({
      authenticated: true,
      user: { id: payload.sub },
    });
  });

  router.get("/models", (_req: Request, res: Response) => {
    res.json({
      models: AUTHORIZED_MODELS,
    });
  });

  router.use("/agent", requireAuth);

  router.post(
    "/agent/chat",
    handleOptionalImageUpload,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = parseTurnRequest(req);
        const controller = new AbortController();
        res.on("close", () => {
          if (!res.writableEnded) controller.abort();
        });

        const result = await agentService.runTurn({
          ...input,
          signal: controller.signal,
        });

        if (result.status === "failed" && result.error && result.images.length === 0) {
          res.status(502).json({
            error: {
              code: result.error.code || "GENERATION_FAILED",
              message: result.error.message || "Image generation failed.",
            },
            result,
          });
          return;
        }

        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/agent/stream",
    handleOptionalImageUpload,
    async (req: Request, res: Response) => {
      let input;
      try {
        input = parseTurnRequest(req);
      } catch (err) {
        const mapped = mapErrorToHttp(err);
        res.status(mapped.statusCode).json(mapped.payload);
        return;
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const controller = new AbortController();
      res.on("close", () => {
        if (!res.writableEnded) {
          controller.abort();
        }
      });

      const sendEvent = (event: string, data: unknown) => {
        if (res.writableEnded) return;
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      try {
        let lastSnapshot = null;
        for await (const snapshot of agentService.streamTurn({
          ...input,
          signal: controller.signal,
        })) {
          lastSnapshot = snapshot;
          sendEvent("update", snapshot);
        }
        sendEvent("done", lastSnapshot);
        res.end();
      } catch (err) {
        const mapped = mapErrorToHttp(err);
        sendEvent("error", mapped.payload.error);
        res.end();
      }
    }
  );

  router.post("/agent/answer", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = answerBodySchema.safeParse(req.body);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        throw new AppError(firstIssue?.message ?? "Invalid answer payload.", 400, "VALIDATION_ERROR");
      }

      const result = await agentService.answerPendingInput({
        responseId: parsed.data.responseId,
        inputRequestId: parsed.data.inputRequestId,
        answer: parsed.data.answer,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post("/agent/cancel", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = cancelBodySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError("responseId is required.", 400, "VALIDATION_ERROR");
      }

      const result = await agentService.cancelResponse(parsed.data.responseId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
