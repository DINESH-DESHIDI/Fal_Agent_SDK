import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import { getServerConfig } from "./config/env.js";
import { createAgentRouter } from "./routes/agentRoutes.js";
import { AgentService } from "./services/agentService.js";
import { mapErrorToHttp } from "./utils/errors.js";

export function createApp(agentService: AgentService = new AgentService()) {
  const app = express();
  const config = getServerConfig();

  app.use(
    cors({
      origin: config.clientOrigin,
      methods: ["GET", "POST", "OPTIONS"],
    })
  );

  app.use(express.json({ limit: "2mb" }));

  app.use("/api", createAgentRouter(agentService));

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "API endpoint not found.",
      },
    });
  });

  // Global error handler — never expose stack traces or secret keys
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const mapped = mapErrorToHttp(err);
    res.status(mapped.statusCode).json(mapped.payload);
  });

  return app;
}
