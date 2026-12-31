import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { AgentResponseView, FalClient } from "@fal-ai/client";
import { createApp } from "../../src/app.js";
import { AgentService } from "../../src/services/agentService.js";
import { AppError, getServerConfig } from "../../src/config/env.js";
import { createAuthToken } from "../../src/utils/auth.js";

function createMockResponse(overrides: Partial<AgentResponseView> = {}): AgentResponseView {
  return {
    id: "resp_123",
    status: "completed",
    output: [],
    error: null,
    usage: null,
    output_text: "Here is your generated studio image.",
    artifacts: [
      {
        id: "art_1",
        type: "fal.artifact",
        kind: "media",
        media_type: "image",
        revision: 1,
        files: [
          {
            role: "output",
            url: "https://fal.media/files/test-output.png",
            mime_type: "image/png",
          },
        ],
        metadata: {
          endpoint_id: "fal-ai/flux/schnell",
        },
      },
    ],
    final_artifacts: [],
    pending_inputs: [],
    fal: {
      conversation_id: "conv_abc",
      phase: "finished",
      sequence_number: 1,
      pending_input_ids: [],
      final_artifact_ids: ["art_1"],
      activities: [
        {
          id: "act_1",
          turn_id: "turn_1",
          label: "Generated image with fal-ai/flux/schnell",
          status: "completed",
          started_at: Date.now(),
          kind: "tool",
          node: "generate",
          name: "generate_image",
        },
      ],
    },
    ...overrides,
  };
}

function createMockFalClient(custom?: {
  runImpl?: FalClient["agent"]["run"];
  streamImpl?: FalClient["agent"]["stream"];
  answerImpl?: FalClient["agent"]["responses"]["answer"];
  uploadImpl?: FalClient["storage"]["upload"];
}): FalClient {
  const defaultRun = vi.fn().mockResolvedValue(createMockResponse());
  const defaultStream = vi.fn().mockImplementation(async function* () {
    yield createMockResponse({
      status: "in_progress",
      output_text: "",
      artifacts: [],
      fal: {
        conversation_id: "conv_abc",
        phase: "running",
        sequence_number: 1,
        pending_input_ids: [],
        final_artifact_ids: [],
      },
    });
    yield createMockResponse();
  });
  const defaultAnswer = vi.fn().mockResolvedValue(createMockResponse());
  const defaultUpload = vi.fn().mockResolvedValue("https://fal.media/files/uploaded.png");

  return {
    agent: {
      run: custom?.runImpl ?? defaultRun,
      stream: custom?.streamImpl ?? defaultStream,
      responses: {
        answer: custom?.answerImpl ?? defaultAnswer,
        wait: vi.fn().mockResolvedValue(createMockResponse()),
        cancel: vi.fn().mockResolvedValue(createMockResponse({ status: "cancelled" })),
      },
    },
    storage: {
      upload: custom?.uploadImpl ?? defaultUpload,
    },
  } as unknown as FalClient;
}

describe("Agent API Routes", () => {
  const originalFalKey = process.env.FAL_KEY;
  let authHeader: string;

  beforeEach(() => {
    process.env.FAL_KEY = "test-key-id:test-key-secret";
    process.env.APP_LOGIN_ID = "FALAGENT1";
    process.env.APP_LOGIN_PASSWORD = "Fal_Agent1";
    const { authSecret } = getServerConfig();
    authHeader = `Bearer ${createAuthToken("FALAGENT1", authSecret)}`;
  });

  afterAll(() => {
    if (originalFalKey === undefined) {
      delete process.env.FAL_KEY;
    } else {
      process.env.FAL_KEY = originalFalKey;
    }
  });

  it("GET /api/health returns status without exposing FAL_KEY", async () => {
    const app = createApp(new AgentService(() => createMockFalClient()));
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      configured: true,
      modelsCount: 6,
    });
    expect(JSON.stringify(res.body)).not.toContain("test-key-secret");
  });

  it("GET /api/models returns the 6 authorized models", async () => {
    const app = createApp(new AgentService(() => createMockFalClient()));
    const res = await request(app).get("/api/models");

    expect(res.status).toBe(200);
    expect(res.body.models).toHaveLength(6);
  });

  it("POST /api/auth/login validates credentials and rejects unauthenticated agent calls", async () => {
    const app = createApp(new AgentService(() => createMockFalClient()));

    const unauthRes = await request(app).post("/api/agent/chat").send({ prompt: "hi" });
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe("AUTH_REQUIRED");

    const badLogin = await request(app)
      .post("/api/auth/login")
      .send({ id: "FALAGENT1", password: "wrong" });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app)
      .post("/api/auth/login")
      .send({ id: "FALAGENT1", password: "Fal_Agent1" });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.token).toBeTruthy();
  });

  it("POST /api/agent/chat rejects missing prompt", async () => {
    const app = createApp(new AgentService(() => createMockFalClient()));
    const res = await request(app)
      .post("/api/agent/chat")
      .set("Authorization", authHeader)
      .send({ prompt: "   " });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("POST /api/agent/chat rejects unauthorized model", async () => {
    const app = createApp(new AgentService(() => createMockFalClient()));
    const res = await request(app)
      .post("/api/agent/chat")
      .set("Authorization", authHeader)
      .send({
        prompt: "A mountain sunset",
        model: "fal-ai/kling-video",
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("UNAUTHORIZED_MODEL");
  });

  it("POST /api/agent/chat returns 503 when FAL_KEY is missing", async () => {
    delete process.env.FAL_KEY;
    const { authSecret } = getServerConfig();
    const fallbackAuth = `Bearer ${createAuthToken("FALAGENT1", authSecret)}`;
    const app = createApp(
      new AgentService(() => {
        throw new AppError("FAL_KEY is not configured.", 503, "MISSING_API_KEY");
      })
    );
    const res = await request(app)
      .post("/api/agent/chat")
      .set("Authorization", fallbackAuth)
      .send({
        prompt: "A red apple",
      });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("MISSING_API_KEY");
  });

  it("POST /api/agent/chat executes mocked agent.run and returns normalized result", async () => {
    const mockClient = createMockFalClient();
    const app = createApp(new AgentService(() => mockClient));

    const res = await request(app)
      .post("/api/agent/chat")
      .set("Authorization", authHeader)
      .send({
        prompt: "A minimalist red apple",
        model: "fal-ai/flux/schnell",
      });

    expect(res.status).toBe(200);
    expect(res.body.conversationId).toBe("conv_abc");
    expect(res.body.images).toHaveLength(1);
    expect(res.body.images[0].url).toBe("https://fal.media/files/test-output.png");
    expect(res.body.images[0].model).toBe("fal-ai/flux/schnell");
  });

  it("POST /api/agent/chat handles multipart image upload and rejects unsupported formats", async () => {
    const mockClient = createMockFalClient();
    const app = createApp(new AgentService(() => mockClient));

    const badRes = await request(app)
      .post("/api/agent/chat")
      .set("Authorization", authHeader)
      .field("prompt", "Make studio lighting")
      .attach("image", Buffer.from("not an image"), {
        filename: "notes.txt",
        contentType: "text/plain",
      });

    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe("UNSUPPORTED_IMAGE_FORMAT");

    const goodRes = await request(app)
      .post("/api/agent/chat")
      .set("Authorization", authHeader)
      .field("prompt", "Turn into studio product photo")
      .field("model", "google/nano-banana-2.1/edit")
      .attach("image", Buffer.from([137, 80, 78, 71]), {
        filename: "mug.png",
        contentType: "image/png",
      });

    expect(goodRes.status).toBe(200);
    expect(goodRes.body.uploadedImageUrl).toBe("https://fal.media/files/uploaded.png");
    expect(mockClient.storage.upload).toHaveBeenCalledTimes(1);
  });

  it("POST /api/agent/stream emits SSE update and done events without premature abort", async () => {
    let signalAbortedDuringStream = false;
    const mockClient = createMockFalClient({
      streamImpl: vi.fn().mockImplementation(async function* (_req, opts) {
        signalAbortedDuringStream = Boolean(opts?.signal?.aborted);
        yield createMockResponse();
      }),
    });
    const app = createApp(new AgentService(() => mockClient));

    const res = await request(app)
      .post("/api/agent/stream")
      .set("Authorization", authHeader)
      .send({
        prompt: "A futuristic city",
      });

    expect(res.status).toBe(200);
    expect(signalAbortedDuringStream).toBe(false);
    expect(res.headers["content-type"]).toContain("text/event-stream");
    expect(res.text).toContain("event: update");
    expect(res.text).toContain("event: done");
    expect(res.text).toContain("https://fal.media/files/test-output.png");
  });

  it("POST /api/agent/answer forwards clarification answer to SDK", async () => {
    const mockClient = createMockFalClient();
    const app = createApp(new AgentService(() => mockClient));

    const res = await request(app)
      .post("/api/agent/answer")
      .set("Authorization", authHeader)
      .send({
        responseId: "resp_123",
        inputRequestId: "req_1",
        answer: {
          kind: "approval",
          decision: "approve",
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("completed");
    expect(mockClient.agent.responses.answer).toHaveBeenCalledTimes(1);
  });
});
