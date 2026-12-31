# Project Write-Up: AI Creative Agent

## 1. User Problem Solved

Creating and iterating on visual assets with AI often forces users to learn model-specific parameters, switch between separate text-to-image and image-editing tools, and manually re-upload results for follow-up refinements. **AI Creative Agent** solves this by providing a unified, conversational creative studio where users describe what they want in plain English—whether generating an image from scratch or uploading a photo to restyle—and an AI agent handles model selection, execution, and multi-turn iteration.

## 2. Prioritized Features & Rationale

1. **Real fal Agent SDK Integration (`run`, `stream`, `responses.answer`, `storage.upload`)**: Prioritized using the official `@fal-ai/client` (`1.11.0-alpha.4`) `agent` namespace rather than direct model endpoints so the application delivers genuine agent orchestration, multi-turn `conversation_id` continuity, and clarification handling.
2. **Strict 6-Model Allowlist & Mode Validation**: Enforced server-side and client-side checks so only the 4 authorized text-to-image models and 2 authorized image-editing models can be selected, preventing accidental video or unauthorized model calls.
3. **Live Streaming Progress & Image Cards**: Implemented SSE streaming of `AgentResponseView` snapshots so users see real SDK activity updates (never fake spinners), alongside clean image preview cards with lightbox zoom and blob download.
4. **Secure Backend Proxy & Error Mapping**: Isolated `FAL_KEY` exclusively on the Express backend, added Multer upload validation (PNG/JPEG/WebP, 10 MB max), and mapped auth, credit, network, and timeout failures to clear user-facing messages.

## 3. How the fal Agent SDK Is Integrated

- **Client Initialization**: `server/src/services/falClient.ts` creates a server-side `FalClient` via `createFalClient({ credentials: env.FAL_KEY })` with `retry.maxRetries = 1` to avoid unintended credit consumption.
- **Image Uploads**: Uploaded files are validated in memory and uploaded via `fal.storage.upload(blob)` to obtain a `fal.media` URL, which is attached as `{ type: "input_image", image_url }` alongside `{ type: "input_text", text }`.
- **Execution & Streaming**: `POST /api/agent/stream` iterates `client.agent.stream(request)` and forwards normalized `AgentTurnResult` snapshots over SSE. Follow-up turns pass `conversation: conversationId` (`response.fal.conversation_id`) to preserve context.
- **Clarifications & Approvals**: When `pending_inputs` is returned, the UI renders `PendingInputCard` and submits answers via `POST /api/agent/answer` → `client.agent.responses.answer()`.

## 4. Technical Decisions & Trade-Offs

- **Pinning `@fal-ai/client@1.11.0-alpha.4`**: Inspection of `@fal-ai/client@1.11.0` and `1.11.0-alpha.6` showed that the `agent` namespace is present in `1.11.0-alpha.4`. Pinning this exact version ensures verified TypeScript types and runtime support.
- **`localStorage` vs. Database**: Using `localStorage` for Version 1 keeps deployment zero-dependency while preserving conversation titles, messages, and `falConversationId`s across reloads.
- **Single-Attempt Retry Policy**: Setting `maxRetries: 1` and disabling automatic client-side retries protects limited API credits from duplicate generation charges.

## 5. Future Improvements (Version 2)

- Add a lightweight database (e.g., PostgreSQL or SQLite) with user authentication so creative sessions and generated assets sync across devices.
- Fetch and display per-conversation generation cost summaries via `agent.conversations.generationSummary(id)`.
- Add Playwright browser end-to-end tests against a staging environment.

## 6. What I Learned

- Always verify installed SDK TypeScript definitions (`.d.ts`) directly rather than assuming package versions or method signatures from blog posts.
- Designing clean boundaries between the Express API, the SDK service layer, and the React UI makes it straightforward to unit-test every validation rule and error path with mocks while keeping a separate, credit-safe integration test for real API verification.
