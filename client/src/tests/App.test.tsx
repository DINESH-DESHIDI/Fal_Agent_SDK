import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import * as agentApi from "../api/agentApi";
import type { AgentTurnResult, Conversation } from "../types/agent";

function buildTurnResult(overrides: Partial<AgentTurnResult> = {}): AgentTurnResult {
  return {
    responseId: "resp_1",
    conversationId: "fal_conv_1",
    status: "completed",
    phase: "finished",
    outputText: "Here is your generated image.",
    images: [
      {
        id: "art_1:output",
        url: "https://fal.media/files/mock-image.png",
        mimeType: "image/png",
        model: "fal-ai/flux/schnell",
        role: "output",
      },
    ],
    pendingInputs: [],
    activities: [],
    error: null,
    ...overrides,
  };
}

describe("AI Creative Agent Frontend", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("ai_creative_agent_token_v1", "mock-session-token");
    vi.spyOn(agentApi, "verifySession").mockResolvedValue({ id: "FALAGENT1" });
    vi.spyOn(agentApi, "fetchHealth").mockResolvedValue({
      ok: true,
      configured: true,
      modelsCount: 6,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders Login screen when unauthenticated and signs in with credentials", async () => {
    localStorage.removeItem("ai_creative_agent_token_v1");
    const user = userEvent.setup();
    const loginSpy = vi
      .spyOn(agentApi, "loginUser")
      .mockResolvedValue({ id: "FALAGENT1" });

    render(<App />);

    expect(screen.getByText("Sign in to access the creative workspace")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Login ID"), "FALAGENT1");
    await user.type(screen.getByLabelText("Password"), "Fal_Agent1");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Creative prompt")).toBeInTheDocument();
    });
    expect(loginSpy).toHaveBeenCalledWith("FALAGENT1", "Fal_Agent1");
  });

  it("renders Welcome screen with title, prompt input, and example prompts", async () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "AI Creative Agent" })).toBeInTheDocument();
    expect(screen.getByLabelText("Creative prompt")).toBeInTheDocument();
    expect(screen.getByText("Cinematic Landscape")).toBeInTheDocument();
    expect(screen.getByText("Luxury Perfume Ad")).toBeInTheDocument();
    expect(screen.getByText("Coffee Shop Poster")).toBeInTheDocument();
    expect(screen.getByText("Studio Product Edit")).toBeInTheDocument();
  });

  it("populates prompt on example click, submits, streams result, and renders ImageCard with download", async () => {
    const user = userEvent.setup();
    const streamSpy = vi
      .spyOn(agentApi, "streamAgentTurn")
      .mockImplementation(async ({ onUpdate }) => {
        onUpdate(
          buildTurnResult({
            status: "in_progress",
            phase: "running",
            outputText: "",
            images: [],
            activities: [
              {
                id: "act_1",
                label: "Generating image...",
                status: "running",
                kind: "tool",
              },
            ],
          })
        );
        const done = buildTurnResult();
        onUpdate(done);
        return done;
      });

    render(<App />);

    await user.click(screen.getByText("Cinematic Landscape"));
    const input = screen.getByLabelText("Creative prompt") as HTMLTextAreaElement;
    expect(input.value).toBe("Create a cinematic landscape with mountains and dramatic lighting.");

    await user.click(screen.getByRole("button", { name: "Submit creative request" }));

    await waitFor(() => {
      expect(screen.getByText("Here is your generated image.")).toBeInTheDocument();
    });

    expect(streamSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByAltText("Generated creative output 1")).toHaveAttribute(
      "src",
      "https://fal.media/files/mock-image.png"
    );
    expect(screen.getByText("fal-ai/flux/schnell")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download generated image 1" })
    ).toBeInTheDocument();
  });

  it("preserves conversationId on follow-up prompt", async () => {
    const user = userEvent.setup();
    const streamSpy = vi
      .spyOn(agentApi, "streamAgentTurn")
      .mockImplementation(async ({ onUpdate }) => {
        const done = buildTurnResult();
        onUpdate(done);
        return done;
      });

    render(<App />);

    await user.type(screen.getByLabelText("Creative prompt"), "A blue ceramic mug");
    await user.click(screen.getByRole("button", { name: "Submit creative request" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Follow-up prompt")).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText("Follow-up prompt"), "Make lighting warmer");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => {
      expect(streamSpy).toHaveBeenCalledTimes(2);
    });

    expect(streamSpy.mock.calls[1][0].conversationId).toBe("fal_conv_1");
  });

  it("restores saved conversations from localStorage", () => {
    const saved: Conversation[] = [
      {
        id: "conv_saved_1",
        title: "Saved Perfume Ad",
        falConversationId: "fal_saved_1",
        createdAt: "2027-01-01T00:00:00.000Z",
        updatedAt: "2027-01-01T00:00:00.000Z",
        messages: [
          {
            id: "m1",
            role: "user",
            text: "Create a perfume ad",
            createdAt: "2027-01-01T00:00:00.000Z",
          },
          {
            id: "m2",
            role: "assistant",
            text: "Done!",
            createdAt: "2027-01-01T00:00:01.000Z",
            status: "completed",
            images: [],
          },
        ],
      },
    ];
    localStorage.setItem("ai_creative_agent_conversations_v1", JSON.stringify(saved));

    render(<App />);

    expect(screen.getByText("Create a perfume ad")).toBeInTheDocument();
    expect(screen.getByText("Done!")).toBeInTheDocument();
  });

  it("validates unsupported uploaded image formats", async () => {
    render(<App />);

    const fileInput = screen.getByLabelText("Upload image for editing") as HTMLInputElement;
    const badFile = new File(["hello"], "document.txt", { type: "text/plain" });

    fireEvent.change(fileInput, { target: { files: [badFile] } });

    expect(await screen.findByRole("alert")).toHaveTextContent(/Unsupported image format/i);
  });

  it("displays clear error message when generation fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(agentApi, "streamAgentTurn").mockRejectedValue(
      new Error("Insufficient credits on fal.ai account.")
    );

    render(<App />);

    await user.type(screen.getByLabelText("Creative prompt"), "Generate a poster");
    await user.click(screen.getByRole("button", { name: "Submit creative request" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Insufficient credits on fal.ai account."
    );
  });

  it("supports image upload for editing mode and switches available models", async () => {
    const user = userEvent.setup();
    const streamSpy = vi
      .spyOn(agentApi, "streamAgentTurn")
      .mockImplementation(async ({ onUpdate }) => {
        const done = buildTurnResult({
          outputText: "Edited your product photo.",
          images: [
            {
              id: "art_edit:output",
              url: "https://fal.media/files/edited-product.png",
              mimeType: "image/png",
              model: "google/nano-banana-2.1/edit",
              role: "output",
            },
          ],
        });
        onUpdate(done);
        return done;
      });

    render(<App />);

    const fileInput = screen.getByLabelText("Upload image for editing") as HTMLInputElement;
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], "product.png", {
      type: "image/png",
    });

    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    expect(await screen.findByText("Image editing mode")).toBeInTheDocument();
    expect(screen.getByText("product.png")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText("Select model"),
      "google/nano-banana-2.1/edit"
    );
    await user.type(
      screen.getByLabelText("Creative prompt"),
      "Turn my uploaded product image into a clean studio advertisement."
    );
    await user.click(screen.getByRole("button", { name: "Submit creative request" }));

    await waitFor(() => {
      expect(screen.getByText("Edited your product photo.")).toBeInTheDocument();
    });

    expect(streamSpy.mock.calls[0][0].imageFile).toBe(pngFile);
    expect(streamSpy.mock.calls[0][0].model).toBe("google/nano-banana-2.1/edit");
  });

  it("handles agent clarification pendingInputs and submits user answer", async () => {
    const user = userEvent.setup();
    vi.spyOn(agentApi, "streamAgentTurn").mockImplementation(async ({ onUpdate }) => {
      const waiting = buildTurnResult({
        status: "in_progress",
        phase: "waiting_for_input",
        outputText: "Please clarify your preferred style.",
        images: [],
        pendingInputs: [
          {
            id: "req_clarify_1",
            type: "fal.input_request",
            kind: "clarification",
            status: "pending",
            prompt: "Choose a visual style",
            questions: [
              {
                id: "q_style",
                text: "Which aesthetic do you prefer?",
                multiple: false,
                allow_text: true,
                options: [
                  { id: "opt_minimal", label: "Minimalist Studio" },
                  { id: "opt_neon", label: "Cyberpunk Neon" },
                ],
              },
            ],
          },
        ],
      });
      onUpdate(waiting);
      return waiting;
    });

    const answerSpy = vi
      .spyOn(agentApi, "answerPendingInput")
      .mockResolvedValue(
        buildTurnResult({
          outputText: "Generated in Minimalist Studio style.",
        })
      );

    render(<App />);

    await user.type(screen.getByLabelText("Creative prompt"), "Design a coffee shop poster");
    await user.click(screen.getByRole("button", { name: "Submit creative request" }));

    expect(await screen.findByText("Agent Clarification")).toBeInTheDocument();
    await user.click(screen.getByText("Minimalist Studio"));
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => {
      expect(screen.getByText("Generated in Minimalist Studio style.")).toBeInTheDocument();
    });
    expect(answerSpy).toHaveBeenCalledTimes(1);
  });

  it("allows creating, switching, and deleting conversations in sidebar", async () => {
    const user = userEvent.setup();
    const saved: Conversation[] = [
      {
        id: "c1",
        title: "First Session",
        createdAt: "2027-01-01T00:00:00.000Z",
        updatedAt: "2027-01-01T00:00:00.000Z",
        messages: [
          { id: "m1", role: "user", text: "First prompt", createdAt: "2027-01-01T00:00:00.000Z" },
        ],
      },
      {
        id: "c2",
        title: "Second Session",
        createdAt: "2027-01-01T00:00:00.000Z",
        updatedAt: "2027-01-01T00:00:00.000Z",
        messages: [
          { id: "m2", role: "user", text: "Second prompt", createdAt: "2027-01-01T00:00:00.000Z" },
        ],
      },
    ];
    localStorage.setItem("ai_creative_agent_conversations_v1", JSON.stringify(saved));

    render(<App />);

    expect(screen.getByText("First prompt")).toBeInTheDocument();
    await user.click(screen.getByText("Second Session"));
    expect(screen.getByText("Second prompt")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New conversation" }));
    expect(screen.getByRole("heading", { name: "AI Creative Agent" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete conversation First Session" }));
    expect(screen.queryByText("First Session")).not.toBeInTheDocument();
  });
});
