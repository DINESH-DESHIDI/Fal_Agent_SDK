<<<<<<< HEAD
# AI Creative Agent

A full-stack conversational AI creative studio web application built with the official **fal Agent SDK** (`@fal-ai/client@1.11.0-alpha.4`), React, TypeScript, and Express. Users can describe image generation or image editing tasks in natural language, upload reference images for studio restyling, view real-time agent execution progress, download generated assets, and continue multi-turn creative conversations.

## Features

- **Conversational Creative Agent**: Natural-language creative requests powered by `createFalClient().agent` (`run`, `stream`, `responses.answer`, `responses.cancel`).
- **Real-Time Streaming Progress**: Server-Sent Events (SSE) stream live `AgentResponseView` snapshots and tool/reasoning activities from the fal Agent SDK.
- **Strict Authorized Model Allowlist**: Enforces only the 6 approved image models (4 text-to-image, 2 image-editing) with mode validation.
- **Image Upload & Editing**: Secure multipart image upload (`PNG`, `JPEG`, `WebP`, up to 10 MB) uploaded to fal storage (`fal.storage.upload`) and passed as `input_image` to the agent.
- **Interactive Clarifications & Approvals**: Supports `pending_inputs` from the SDK when the agent asks clarifying questions or requests approval.
- **Conversation Persistence**: Saves conversation history and fal `conversation_id`s in browser `localStorage` for multi-turn follow-ups and session restoration.
- **Image Preview & Download**: Large image cards with loading skeletons, lightbox expansion, model badges, and one-click download.

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript, Normal CSS, Lucide React
- **Backend**: Node.js, Express 5, TypeScript, Multer, Zod, `@fal-ai/client` (`1.11.0-alpha.4`)
- **Testing**: Vitest, Supertest, React Testing Library, jsdom

## Architecture

```text
fal_Agent_SDK/
├── client/                  # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── api/             # SSE & REST client for backend /api/agent/*
│   │   ├── components/      # Sidebar, WelcomeScreen, ChatWorkspace, ImageCard, PendingInputCard
│   │   ├── constants/       # Authorized models & example prompts
│   │   ├── styles/          # Plain CSS design system
│   │   ├── tests/           # Vitest + React Testing Library tests
│   │   ├── types/           # Frontend TypeScript interfaces
│   │   └── utils/           # localStorage persistence & upload validation
│   └── vite.config.ts       # Proxies /api to http://localhost:3001
├── server/                  # Node.js + Express + TypeScript backend
│   ├── src/
│   │   ├── config/          # Environment loading & strict 6-model allowlist
│   │   ├── middleware/      # Multer image upload validation
│   │   ├── routes/          # /api/health, /api/models, /api/agent/{chat,stream,answer,cancel}
│   │   ├── services/        # falClient & AgentService wrapping fal.agent
│   │   └── utils/           # Sanitized error mapping (no secret leakage)
│   └── tests/
│       ├── unit/            # Mocked SDK & route validation tests
│       └── integration/     # Separate real FAL_KEY integration test
├── .env.example
├── .gitignore
├── README.md
└── PROJECT_WRITEUP.md
```

## Prerequisites

- **Node.js** v22+ (verified on v22.15.0)
- **npm** v10+
- A **fal.ai API key** with the `AGENT` permission preset

## Installation

Install dependencies for both `server/` and `client/`:

```bash
npm install --prefix server
npm install --prefix client
```

## Environment Variable Configuration

1. Copy `server/.env.example` to `server/.env`:
   ```bash
   cp server/.env.example server/.env
   ```
2. Set your personal fal API key in `server/.env`:
   ```env
   FAL_KEY=your_fal_key_id:your_fal_key_secret
   PORT=3001
   CLIENT_ORIGIN=http://localhost:5173
   ```

> **Security Note**: Never commit `.env` files, never place `FAL_KEY` in `client/`, and never expose it in frontend code or logs.

## Startup

Start the backend and frontend in separate terminals:

**Backend (`http://localhost:3001`):**
```bash
npm run dev --prefix server
```

**Frontend (`http://localhost:5173`):**
```bash
npm run dev --prefix client
```

## Testing Commands

**Backend unit tests (mocked SDK):**
```bash
npm test --prefix server
```

**Frontend unit/component tests:**
```bash
npm test --prefix client
```

**TypeScript & build checks:**
```bash
npm run typecheck --prefix server
npm run build --prefix server
npm run build --prefix client
```

**Real API integration test (requires `FAL_KEY` in `server/.env`, consumes fal credits):**
```bash
npm run test:integration --prefix server
```

## Supported Models

### Text-to-Image
- `fal-ai/flux/schnell`
- `fal-ai/flux/dev`
- `google/nano-banana-2.1`
- `openai/gpt-image-2`

### Image Editing
- `google/nano-banana-2.1/edit`
- `openai/gpt-image-2/edit`

## Known Limitations

- **Image-only V1**: Video, audio, and 3D generation are intentionally disabled because the assignment API key does not have video-model access.
- **Edit Model Pinning in SDK**: `@fal-ai/client@1.11.0-alpha.4` exposes `AgentGenerationTask` with `"text-to-image"` in `generation_settings_overrides.preferredModels`, without a separate `"image-editing"` key. When an edit model is chosen, the backend validates it against the 2 authorized edit models and passes an explicit system constraint in the prompt alongside the uploaded `input_image`.
- **Browser Storage**: Conversations are persisted in `localStorage` without a backend database; clearing browser storage removes local history.
- **Playwright E2E**: Automated unit/component tests use mocked SDK responses; live end-to-end generation requires a valid `FAL_KEY` with available credits.
=======
# Fal_Agent_SDK
>>>>>>> 7c96eec86b30d5bf82a1504c46694ccb3cd273d2
