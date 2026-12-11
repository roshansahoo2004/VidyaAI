# VidyaAI Free Cloud Deployment Guide (Vercel + Render)

This guide configures **VidyaAI** (`https://github.com/roshansahoo2004/VidyaAI`) for zero-cost cloud hosting while keeping API keys, copyrighted NCERT archives, and private vector indexes out of the public GitHub repository.

- **Live Frontend (Vercel)**: [https://vidya-ai-six.vercel.app](https://vidya-ai-six.vercel.app)
- **Live Backend (Render)**: [https://vidyaai-backend-xyx7.onrender.com](https://vidyaai-backend-xyx7.onrender.com) (`/health`, `/api/knowledge-base/status`)

---

## 1. Architecture Overview

- **Frontend (Vercel Free Hobby Plan)**: Serves the React 18 + Vite 6 static SPA from `frontend/`, calling the backend via `VITE_API_BASE_URL` (including SSE quiz streaming at `/api/quiz/generate-stream`).
- **Backend (Render Free Web Service, 512 MB RAM)**: Serves the Express API from `backend/`, binds to `0.0.0.0:$PORT`, enforces `CORS_ORIGIN`, trusts proxy headers for rate limiting, and keeps `GROQ_API_KEY` + `SARVAM_API_KEY` strictly server-side.

---

## 2. Backend Compatibility & Memory Feasibility (Render 512 MB Free Tier)

### Linux & Node.js Compatibility
- `pdfjs-dist@6.5.438` specifies `"node": ">=22.13.0 || >=24"`.
- `@huggingface/transformers@4.3.2` bundles `onnxruntime-node@1.30.0` with native `linux/x64` N-API v6 binaries (`libonnxruntime.so.1`, `onnxruntime_binding.node`).
- [backend/package.json](backend/package.json) (`"engines": { "node": ">=22.13.0" }`), [backend/.node-version](backend/.node-version) (`22.14.0`), and [render.yaml](render.yaml) pin a compatible Linux Node runtime.

### Measured Memory Profile (`Xenova/all-MiniLM-L6-v2` quantized `q8` + `2,026` Vectors)
Measured locally in Node.js:
- **Node + Express baseline**: `47.5 MB` RSS (`8.6 MB` heapUsed)
- **After loading `2,026`-vector RAG index (`index.json` `2.14 MB` + `vectors.f32` `2.97 MB`)**: `60.8 MB` RSS (`15.8 MB` heapUsed)
- **After initializing & running `Xenova/all-MiniLM-L6-v2` (`q8`, `22.59 MB` on disk)**: **`144.0–144.1 MB` RSS** (`29.1–29.3 MB` heapUsed)

**Verdict**: Runtime embedding inference + in-memory cosine search (`~144 MB` RSS) **fits comfortably within Render's 512 MB free RAM limit** (~`368 MB` headroom). Note: do **not** run full PDF ingestion (`npm run ingest`) on Render Free tier—always run ingestion locally and supply only the compact `5.11 MB` index privately if permitted.

---

## 3. Secure Deployment Strategy for the 2,026-Vector NCERT RAG Index

Because `.gitignore` excludes `backend/src/data/knowledgeBase/`, PDFs, and `backend/src/data/vectorStore/`, **textbooks and vector indexes are never pushed to GitHub**. Choose one of three compliant deployment options on Render:

### Option A: Render Secret Files (Private Dashboard Upload — Recommended if Permitted)
Subject to NCERT textbook usage permissions for your academic project:
1. In the Render Web Service dashboard → **Environment** → **Secret Files**, upload your locally generated `index.json` (`2.14 MB`) and `vectors.f32` (`2.97 MB`) from `backend/src/data/vectorStore/`.
2. Mount them (e.g., `/etc/secrets/index.json` and `/etc/secrets/vectors.f32`) and set:
   - `RAG_INDEX_PATH=/etc/secrets/index.json`
   - `RAG_VECTORS_PATH=/etc/secrets/vectors.f32`

### Option B: Supabase Private Storage or Authenticated Private URL (`RAG_INDEX_URL` / `RAG_VECTORS_URL`)
If hosting the two private artifacts in a private Supabase Storage bucket (e.g., `vidyaai-rag`) or another private authenticated store:
1. Upload `index.json` and `vectors.f32` to your private Supabase Storage bucket (`vidyaai-rag` with public access disabled).
2. Set these Render Environment Variables:
   - `SUPABASE_URL` = `https://<project-ref>.supabase.co` *(or `RAG_TRUSTED_HOST=<project-ref>.supabase.co`)*
   - `RAG_INDEX_URL` = `https://<project-ref>.supabase.co/storage/v1/object/authenticated/vidyaai-rag/index.json` *(or relative path `/storage/v1/object/authenticated/vidyaai-rag/index.json` when `SUPABASE_URL` is set)*
   - `RAG_VECTORS_URL` = `https://<project-ref>.supabase.co/storage/v1/object/authenticated/vidyaai-rag/vectors.f32`
   - `RAG_FETCH_TOKEN` = `sb_secret_...` *(Supabase secret keys are sent automatically via the `apikey` HTTP header, not `Authorization: Bearer`; generic non-`sb_secret_` Bearer tokens remain supported via `Authorization: Bearer`)*
3. Security controls enforced by `hydrateRemoteIndexIfNeeded()` in [backend/src/services/ragService.js](backend/src/services/ragService.js):
   - Secret-bearing requests require `https://` and reject untrusted hostnames outside the configured trusted Supabase HTTPS host.
   - Fetches use `redirect: 'manual'` and reject unsafe/unexpected `3xx` redirects so secret headers are never leaked across redirects.
   - Binary vector buffer lengths are verified against `chunks.length * dimensions * 4` bytes before writing to disk, and `sb_secret_` tokens are redacted from all logs/errors.

### Option C: Public General AI Mode (Zero Textbook Index Hosted)
If you want the public cloud demo to avoid redistributing or hosting textbook excerpts at all:
- Leave `RAG_INDEX_URL` / `RAG_INDEX_PATH` unset (or set `RAG_ENABLED=false`).
- VidyaAI detects `ragAvailable: false` gracefully and serves **General AI Tutor**, **Real-Time Translation**, **Language Detection**, **Speech Services**, **Learning History**, and **AI-Generated Practice Quizzes** without broken routes or crashes.

---

## 4. Step-by-Step Deployment

### Step 1: Deploy Backend on Render (Free Tier)
1. Push your audited code manually to `https://github.com/roshansahoo2004/VidyaAI`.
2. In **Render** → **New +** → **Web Service** (or **Blueprint** using [render.yaml](render.yaml)):
   - **Repository**: `roshansahoo2004/VidyaAI`
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install` (optional pre-cache: `npm install && (npm run warmup:model || true)`)
   - **Start Command**: `npm start`
   - **Plan**: `Free`
   - **Health Check Path**: `/health`
3. Add Backend **Environment Variables** in Render:
   - `NODE_VERSION` = `22.14.0`
   - `HOST` = `0.0.0.0`
   - `RENDER` = `true`
   - `ORT_NUM_THREADS` = `1`
   - `GROQ_API_KEY` = *(your secret Groq key)*
   - `GROQ_MODEL` = `openai/gpt-oss-120b`
   - `SARVAM_API_KEY` = *(your secret Sarvam key)*
   - `SARVAM_TTS_SPEAKER` = `shubh`
   - `SARVAM_TTS_MODEL` = `bulbul:v3`
   - `SARVAM_STT_MODEL` = `saaras:v4`
   - `SARVAM_TRANSLATE_MODEL` = `mayura:v1`
   - `CORS_ORIGIN` = `http://localhost:5173,https://vidya-ai-six.vercel.app` *(exact deployed Vercel origin)*
   - Optional RAG vars: `RAG_ENABLED=true`, plus either Option A (`RAG_INDEX_PATH`, `RAG_VECTORS_PATH`) or Option B (`SUPABASE_URL`/`RAG_TRUSTED_HOST`, `RAG_INDEX_URL`, `RAG_VECTORS_URL`, `RAG_FETCH_TOKEN`).
4. Verify backend live URL health endpoint: `https://vidyaai-backend-xyx7.onrender.com/health`.

### Step 2: Deploy Frontend on Vercel (Hobby Free Tier)
1. In **Vercel** → **Add New Project** → import `roshansahoo2004/VidyaAI`:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite` (configured in [frontend/vercel.json](frontend/vercel.json))
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
2. Add Frontend **Environment Variables** in Vercel (**never add Groq or Sarvam keys here**):
   - `VITE_API_BASE_URL` = `https://vidyaai-backend-xyx7.onrender.com`
3. Deploy and verify `https://vidya-ai-six.vercel.app` loads cleanly.

---

## 5. Free Cloud Deployment Limitations

- **Render Cold Start & Sleep**: Free web services spin down after ~15 minutes of inactivity; the first request takes ~30–50 seconds to wake (`axios` client timeout is configured to `65000ms` to tolerate wakeups).
- **Ephemeral Filesystem & RAM State**: Render Free instances reset disk state on redeploy/restart; `backend/.cache/huggingface/` (`~22.6 MB` quantized MiniLM), in-memory `sessionId` conversations, and `chapterInsightsService` caches re-populate cleanly after restarts.
- **No Paid Billing Required**: All services (`Vercel Hobby`, `Render Free`, `Xenova/all-MiniLM-L6-v2` local CPU inference, `Groq` & `Sarvam` free/developer keys) run without paid add-ons.
