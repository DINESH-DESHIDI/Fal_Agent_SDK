# AI Creative Agent

A full-stack conversational AI creative studio web application built with the official **fal Agent SDK** (`@fal-ai/client@1.11.0-alpha.4`), React, TypeScript, and Express. Users sign in, describe image generation or image editing tasks in natural language, upload reference images for studio restyling, observe real-time agent execution progress, download generated assets, and continue multi-turn creative conversations.

## Features

- **Protected Access (Login Gate)**: Environment-configured login credentials (`APP_LOGIN_ID` / `APP_LOGIN_PASSWORD`) with HMAC-SHA256 signed session tokens protecting all `/api/agent/*` endpoints so hosted API credits stay safe.
- **Conversational Creative Agent**: Natural-language creative requests powered by `createFalClient().agent` (`run`, `stream`, `responses.answer`, `responses.cancel`).
- **Real-Time Unbuffered Streaming**: Server-Sent Events (SSE) stream live `AgentResponseView` snapshots and tool/reasoning activities from the fal Agent SDK.
- **Strict 6-Model Allowlist**: Enforces only the 6 authorized image models (4 text-to-image, 2 image-editing) with mode validation.
- **Image Upload & Editing**: Secure multipart image upload (`PNG`, `JPEG`, `WebP`, up to 10 MB) uploaded to fal storage (`fal.storage.upload`) and passed as `input_image` to the agent.
- **Interactive Clarifications & Approvals**: Renders interactive options/text inputs or approve/reject controls when the SDK returns `pending_inputs`.
- **Conversation Persistence**: Saves conversation history and fal `conversation_id`s in browser `localStorage` for multi-turn follow-ups and session restoration.
- **Image Preview & Download**: Large image cards with loading skeletons, lightbox zoom, model badges, and one-click download.

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript, Normal CSS, Lucide React
- **Backend**: Node.js, Express 5, TypeScript, Multer, Zod, `@fal-ai/client` (`1.11.0-alpha.4`)
- **Testing**: Vitest, Supertest, React Testing Library, jsdom

## Architecture

```text
fal_Agent_SDK/
├── client/                  # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── api/             # Auth, SSE & REST client (supports VITE_API_URL)
│   │   ├── components/      # LoginScreen, Sidebar, WelcomeScreen, ChatWorkspace,
│   │   │                    # PromptComposer, ImageCard, PendingInputCard
│   │   ├── constants/       # Authorized models & example prompts
│   │   ├── styles/          # Plain CSS design system
│   │   ├── tests/           # Vitest + React Testing Library tests (10 tests)
│   │   ├── types/           # Frontend TypeScript interfaces
│   │   └── utils/           # localStorage persistence & upload validation
│   └── vite.config.ts       # Proxies /api to http://localhost:3001 in dev
├── server/                  # Node.js + Express + TypeScript backend
│   ├── src/
│   │   ├── config/          # Environment loading & strict 6-model allowlist
│   │   ├── middleware/      # Multer image upload validation
│   │   ├── routes/          # /api/health, /api/auth/*, /api/models, /api/agent/*
│   │   ├── services/        # falClient & AgentService wrapping fal.agent
│   │   └── utils/           # HMAC session auth & sanitized error mapping
│   └── tests/
│       ├── unit/            # Mocked SDK, auth, model & route tests (17 tests)
│       └── integration/     # Separate real FAL_KEY integration test
├── .gitignore
├── PROJECT_WRITEUP.md
└── README.md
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

Create `server/.env` (ignored by `.gitignore` and never committed to GitHub):

```env
FAL_KEY=your_fal_key_id:your_fal_key_secret
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
APP_LOGIN_ID=your_login_id
APP_LOGIN_PASSWORD=your_login_password
AUTH_SECRET=optional_random_session_secret
```

> **Security Note**: Never commit `.env` files, never place `FAL_KEY` or login credentials in `client/` or source code, and never expose them in browser responses or logs.

## Local Startup

Start the backend and frontend in separate terminals:

**Backend (`http://localhost:3001`):**
```bash
npm run dev --prefix server
```

**Frontend (`http://localhost:5173`):**
```bash
npm run dev --prefix client
```

## Testing & Verification Commands

**Backend unit tests (17 tests, mocked SDK — 0 credits):**
```bash
npm test --prefix server
```

**Frontend component & UX tests (10 tests, mocked API — 0 credits):**
```bash
npm test --prefix client
```

**TypeScript & production build checks:**
```bash
npm run typecheck --prefix server
npm run build --prefix server
npm run build --prefix client
```

**Real API integration test (1 test with `fal-ai/flux/schnell`, requires `FAL_KEY` in `server/.env`):**
```bash
npm run test:integration --prefix server
```

## Deployment Guide

### 1. Backend (`server/` on Render, Railway, or Fly.io)
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Environment Variables**:
  - `FAL_KEY`: your fal.ai API key
  - `APP_LOGIN_ID`: login ID for the evaluator
  - `APP_LOGIN_PASSWORD`: login password for the evaluator
  - `CLIENT_ORIGIN`: your deployed Vercel frontend URL (e.g. `https://your-app.vercel.app`)
  - `AUTH_SECRET`: random secret string for persistent session tokens

### 2. Frontend (`client/` on Vercel)
- **Root Directory**: `client`
- **Framework Preset**: `Vite`
- **Environment Variable**:
  - `VITE_API_URL`: your deployed backend URL (e.g. `https://your-backend.onrender.com`, no trailing slash)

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
- **Edit Model Selection**: `@fal-ai/client@1.11.0-alpha.4` exposes `AgentGenerationTask` with `"text-to-image"` in `generation_settings_overrides.preferredModels` without a separate `"image-editing"` key. When an edit model is chosen, the backend validates it against the 2 authorized edit models and forwards it naturally alongside the uploaded `input_image`.
- **Browser Storage**: Conversations are persisted in `localStorage` without a backend database; clearing browser storage removes local history.
