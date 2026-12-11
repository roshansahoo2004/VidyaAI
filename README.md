# AI-Powered Vernacular Pedagogy and Real-Time Translation Tool for Mother Tongue-Based Primary Education (VidyaAI)

VidyaAI is a full-stack educational web application designed to help primary school students (**Class 1 to Class 5**) understand foundational concepts in **Mathematics, Science, English, and EVS** in their mother tongue (**English, Hindi, Punjabi, Odia, Bengali, Tamil, Telugu, and Marathi**), grounded in **official NCERT Classes 1–5 English & Mathematics and Classes 3–5 EVS (*Our Wondrous World — The World Around Us*) textbooks** via a local Retrieval-Augmented Generation (RAG) pipeline.

---

## Features

1. **NCERT Knowledge Base & Incremental Local RAG Pipeline**
   - **Document Ingestion**: Extracts the **13** pre-downloaded English-medium NCERT archives under `backend/src/data/knowledgeBase/` (**168 PDFs**: 13 prelims + 155 chapters across **13 textbooks** — Classes 1–5 English & Mathematics plus Classes 3–5 EVS *Our Wondrous World — The World Around Us*), preserves PDF page numbers, cleans print artifacts, maps book titles and chapter names from Contents pages, and stores **2,026** overlapping educational chunks (`1,457` Math/English + `569` incrementally appended EVS chunks).
   - **Local Embeddings & Vector Store**: Uses `@huggingface/transformers` (`Xenova/all-MiniLM-L6-v2`, 384-dimensional L2-normalized vectors, quantized `q8`, cached locally in `backend/.cache/huggingface`) with **zero extra paid API keys**, persisted to `backend/src/data/vectorStore/index.json` + `vectors.f32`.
   - **Scoped Retrieval, Science/EVS Mapping & Zero Fabrication**: Filters strictly by `classLevel` (`1–5`), `subject`, and optional active `chapter`; maps Classes 3–5 `Science` transparently to the integrated EVS textbook (*The World Around Us*) with scientific passage filtering, keeps Classes 1–2 `Science`/`EVS` in General AI mode (`ragUsed: false`, `sources: []`), distinguishes `rag_grounded` vs `general_ai`, bridges non-English queries via **Sarvam AI**, domain glossary hints, and Groq fallback, and never fabricates citations.
   - **NCERT Chapter Explorer (`ChapterExplorer.jsx`)**: Browse, filter, and search indexed chapters by class, subject, and language (`8` localized UIs); inspect page ranges; generate cached on-demand **Chapter Summaries** and **Key Concepts**; listen via `mathTextToSpeech` + Sarvam TTS/Web Speech fallback; launch **Chapter-Scoped AI Tutor** sessions; or jump directly into **NCERT Practice Quizzes**.

2. **Localized Student Dashboard & Knowledge Base Card (8 Languages)**
   - Warm, child-friendly dashboard localized across all **8 supported Indian languages** while keeping **VidyaAI** branding consistently in English.
   - Class (1–5), Subject (`Mathematics`, `Science`, `English`, `EVS`), and Language selectors, dynamic curriculum topic cards, quick-ask AI teacher card, live service badges (**Groq LLM** + **Sarvam AI Speech & Translation**), and a **Knowledge Base** status card displaying live indexed books, chapter PDFs, vector chunks, supported classes, and available subjects.

3. **AI Tutor with Grounded Citations, Math Rendering & Quota Resilience**
   - Powered by **Groq** (`https://api.groq.com/openai/v1`, `openai/gpt-oss-120b` primary with `llama-3.3-70b-versatile` / `llama-3.1-8b-instant` fallback, `Retry-After` / reset-header awareness, daily TPD quota exhaustion cooldown, and friendly localized retry errors).
   - Workflow stages: `Student Question → Intent Detection → Query Processing → Embedding → Vector Search → Context Retrieval → Prompt Augmentation → Groq LLM → Multilingual Answer`.
   - Renders clean Markdown and LaTeX mathematical expressions (`react-markdown`, `remark-math`, `rehype-katex`, `katex`) with XSS-safe `skipHtml={true}` and spoken math conversion (`mathTextToSpeech`) across all 8 Indian scripts.
   - Displays a **`RAG Grounded · NCERT`** vs **`General AI`** indicator and an expandable **`Knowledge Sources`** panel showing book title, chapter, class, subject, page number, source PDF, similarity score, and textbook excerpt.
   - Preserves multi-turn session memory (`sessionId`), isolates class/subject topic context switches, and supports **Chapter-Scoped Tutor Focus** launched from Chapter Explorer.

4. **Real-Time Translation Workspace, Auto Language Detection & Sarvam AI Speech**
   - Dedicated **Translation** workspace with **Auto Detect** default (`600ms` debounce via `POST /api/detect-language`: Unicode fast path + Sarvam AI `/text-lid` + Devanagari Hindi/Marathi lexical disambiguation) and **Live Translation** (`800ms` debounce via `POST /api/translate`, `AbortController` request cancellation, retry recovery, and LaTeX math preservation).
   - **Translation (`POST /api/translate`)**: Sarvam AI `mayura:v1` across all 8 languages (`en-IN`, `hi-IN`, `pa-IN`, `od-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`).
   - **Text-to-Speech (`POST /api/tts`)**: Sarvam AI `bulbul:v3` WAV playback with automatic browser `speechSynthesis` fallback.
   - **Speech-to-Text (`POST /api/stt`)**: Microphone recording (`MediaRecorder`) transcribed by Sarvam AI `saaras:v4` with automatic browser `SpeechRecognition` fallback.

5. **Adaptive NCERT Practice Quizzes, Learning History & Demo Mode**
   - Adaptive quiz generator supporting **3, 5, 10, or 15 questions**, **Easy / Medium / Hard**, **MCQ / True/False / Fill in the Blanks / Mixed**, and **NCERT / AI Generated / Mixed** modes with SSE incremental progress (`POST /api/quiz/generate-stream`), partial-quiz recovery on rate limits, arithmetic verification, and verified source badges (`Verified NCERT Exercise`, `NCERT Grounded`, `AI Generated`, `Demo Question`).
   - Evaluates answers with fraction/numeric equivalence (`POST /api/quiz/evaluate`), computes weak topics and adaptive difficulty recommendations, and stores learning/quiz history in `localStorage`.
   - Preserves clearly labeled **Demo Mode** when `GROQ_API_KEY` is absent.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS, Axios, Lucide React, `react-markdown`, `remark-math`, `rehype-katex`, `katex`, `MediaRecorder` + Browser Web Speech API fallback
- **Backend**: Node.js, Express.js, Helmet, CORS, `express-rate-limit`, `dotenv`, `uuid`
- **Primary LLM**: Groq OpenAI-compatible API (`https://api.groq.com/openai/v1`, `openai/gpt-oss-120b`)
- **Indian Speech & Translation**: Sarvam AI (`https://api.sarvam.ai`: `mayura:v1`, `bulbul:v3`, `saaras:v4`, `/text-lid`)
- **RAG & Embeddings**: `adm-zip`, `pdfjs-dist` (`legacy/build/pdf.mjs`), `@huggingface/transformers` (`Xenova/all-MiniLM-L6-v2`, 384d), local disk vector store (`index.json` + `vectors.f32`)

---

## Project Architecture

```text
CSE473 project/
├── backend/
│   ├── server.js                      # Express entry point, security middleware, startup checks
│   ├── .env.example                   # Environment variable template (placeholders only)
│   ├── package.json                   # Includes "ingest": "node src/rag/ingest.js"
│   └── src/
│       ├── config/
│       │   └── cors.js                # Env-driven CORS policy & local dev preservation
│       ├── routes/api.js              # All /api/* endpoints (chat, quiz, explorer, Sarvam, status)
│       ├── controllers/teachingController.js
│       ├── middleware/validation.js   # Request validation across teaching, chapter insights, quiz, translation, TTS
│       ├── data/
│       │   ├── glossary.json          # Bilingual primary-school vocabulary grounding
│       │   └── knowledgeBase/         # 13 NCERT Class 1-5 English, Maths & Class 3-5 EVS ZIPs (gitignored)
│       ├── rag/
│       │   ├── extractArchives.js     # Safe ZIP extraction with path-traversal protection
│       │   ├── pdfExtractor.js        # Page-preserving pdfjs-dist extraction & text cleaning
│       │   ├── textProcessor.js       # Book/chapter TOC parser, incremental chunker & report
│       │   ├── embeddingService.js    # Local Transformers.js Xenova/all-MiniLM-L6-v2 embedder
│       │   ├── vectorStore.js         # Persisted Float32 vector store, incremental append & cosine search
│       │   └── ingest.js              # Incremental/full NCERT ingestion CLI (`npm run ingest`)
│       └── services/
│           ├── agenticWorkflow.js     # Intent detection, chapter-scoped RAG & Demo Mode
│           ├── chapterInsightsService.js # Cached on-demand Chapter Summaries & Key Concepts
│           ├── languageDetectionService.js # Unicode + Devanagari lexical + Sarvam /text-lid detection
│           ├── quizService.js         # Adaptive NCERT + AI quiz generation, verification & recovery
│           ├── ragService.js          # Runtime RAG retrieval, Science-EVS mapping & chapter context
│           ├── glossaryService.js     # Bilingual vocabulary lookup for prompts
│           ├── groqService.js         # Primary Groq LLM integration, structured JSON & 429 handling
│           └── sarvamService.js       # Sarvam AI REST integration for STT, TTS, Translation & LID
├── frontend/
│   ├── index.html
│   ├── vite.config.js                 # Dev proxy (/api -> http://localhost:5000)
│   ├── tailwind.config.js
│   ├── package.json
│   └── src/
│       ├── App.jsx                    # Page routing & responsive layout
│       ├── contexts/AppContext.jsx    # Shared state, chapter scoping & localStorage persistence
│       ├── services/api.js            # Axios & SSE streaming backend client
│       ├── utils/
│       │   ├── speechUtils.js         # Base64 WAV playback + browser Web Speech API helpers
│       │   ├── uiLocalization.js      # Full 8-language Dashboard & Sidebar UI strings
│       │   ├── explorerLocalization.js# Full 8-language Chapter Explorer UI strings
│       │   ├── translationLocalization.js # Full 8-language Auto-Detect & Live Translation UI strings
│       │   ├── tutorLocalization.js   # Localized AI Tutor & quota error strings
│       │   ├── quizLocalization.js    # Localized Practice Quiz & source badge strings
│       │   ├── quizUtils.js           # Client scoring, blank equivalence & adaptive difficulty
│       │   ├── mathTextUtils.js       # LaTeX math normalization & spoken TTS conversion
│       │   └── topicLocalization.js   # Localized topic labels
│       ├── components/
│       │   ├── Sidebar.jsx
│       │   ├── Dashboard.jsx          # Localized NCERT Knowledge Base card & Explorer shortcut
│       │   ├── ChatMessage.jsx        # Markdown + KaTeX rendering & expandable Knowledge Sources
│       │   ├── SpeechInput.jsx
│       │   ├── QuizRunner.jsx         # Question navigator, hints, progress & LaTeX options
│       │   ├── QuizResults.jsx        # Topic breakdown, citations & Explain with Tutor launch
│       │   └── QuizCard.jsx           # Inline AI Tutor chat quiz card
│       └── pages/
│           ├── AITutor.jsx            # Chapter-scoped mode + AI Tutor chat
│           ├── ChapterExplorer.jsx    # NCERT Chapter Explorer, Summaries, Key Concepts & TTS
│           ├── Translation.jsx
│           ├── PracticeQuiz.jsx       # Adaptive NCERT + AI Practice Quiz module
│           ├── LearningHistory.jsx
│           └── Settings.jsx
├── render.yaml                        # Render free-tier backend Blueprint
├── DEPLOYMENT.md                      # Step-by-step Vercel + Render free deployment guide
├── PROJECT_REPORT.md
└── README.md
```

---

## Installation & Setup

### Prerequisites
- Node.js >=22.13.0 (tested on Node v24.13.0; `22.14.0` pinned for Render Linux builds)
- npm

### 1. Install Backend Dependencies
```bash
cd backend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` inside `backend/`:
```bash
cp .env.example .env
```
Edit `backend/.env` (excluded from Git via `.gitignore`):

| Variable | Required | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | For live AI Tutor | Groq API key (stored backend-only; Demo Mode runs if omitted) |
| `GROQ_MODEL` | Optional | Defaults to `openai/gpt-oss-120b` (fallback `llama-3.3-70b-versatile`) |
| `SARVAM_API_KEY` | For Sarvam STT/TTS/Translation | Sarvam AI subscription key (stored backend-only; falls back to browser Web Speech if omitted) |
| `SARVAM_TTS_SPEAKER` | Optional | Defaults to `shubh` (`bulbul:v3` speaker) |
| `SARVAM_TTS_MODEL` | Optional | Defaults to `bulbul:v3` |
| `SARVAM_STT_MODEL` | Optional | Defaults to `saaras:v4` |
| `SARVAM_TRANSLATE_MODEL` | Optional | Defaults to `mayura:v1` |
| `PORT` | Optional | Backend server port (defaults to `5000`) |
| `MODE` | Optional | Set to `demo` when running without API credentials |

### 3. Build / Refresh the NCERT RAG Vector Index
Ensure the NCERT `.zip` archives are present under `backend/src/data/knowledgeBase/`, then run:
```bash
cd backend
npm run ingest
```
- When an existing vector index is present (`vectorStore/index.json` + `vectors.f32`), `npm run ingest` defaults to **incremental mode**, preserving existing embeddings verbatim and appending only newly added archives/chunks (use `npm run ingest -- --full` to force a full rebuild).
- The first run downloads and caches `Xenova/all-MiniLM-L6-v2` into `backend/.cache/huggingface/` (excluded from Git).
- Generated chunks, report, and vector store files (`backend/src/data/extracted/`, `processed/`, `vectorStore/`) are persisted locally and excluded from Git via `.gitignore`.
- Re-starting the backend server loads the persisted index directly from disk without re-embedding.

### 4. Install Frontend Dependencies & Run
```bash
cd ../frontend
npm install
```
Start backend and frontend in separate terminals:
```bash
# Terminal 1
cd backend
npm start

# Terminal 2
cd frontend
npm run dev
```
Open `http://localhost:5173` in Chrome or Microsoft Edge.

---

## Cloud Deployment (Vercel + Render Free Tier)

VidyaAI is ready for zero-cost cloud deployment targeting **Vercel** (frontend) and **Render** (backend), while keeping API keys, downloaded NCERT archives, and private vector indexes out of GitHub:

- **Deployment Files**: [render.yaml](render.yaml), [frontend/vercel.json](frontend/vercel.json), [backend/.node-version](backend/.node-version), [frontend/.env.example](frontend/.env.example), and complete instructions in [DEPLOYMENT.md](DEPLOYMENT.md).
- **Backend (Render Free)**: `rootDir: backend`, `buildCommand: npm install`, `startCommand: npm start`, binds `0.0.0.0:$PORT`, trusts reverse-proxy headers for rate limiting, enforces env-driven `CORS_ORIGIN`, and optionally hydrates private RAG index files (`RAG_INDEX_PATH`/`RAG_VECTORS_PATH` or `RAG_INDEX_URL`/`RAG_VECTORS_URL`) with graceful General AI fallback if unmounted.
- **Frontend (Vercel Free)**: `rootDir: frontend`, `buildCommand: npm run build`, `outputDirectory: dist`, routes all REST + SSE (`/api/quiz/generate-stream`) requests through `VITE_API_BASE_URL` (falling back to `/api` Vite proxy locally).

---

## API Endpoints

| Method & Path | Purpose |
| --- | --- |
| `GET /health` | Server health, active LLM provider (`groq` / `demo`), mode, and model |
| `GET /api/config` | Supported classes (`1–5`), subjects (`Mathematics`, `Science`, `English`, `EVS`), and 8 languages |
| `GET /api/status` | Live Groq LLM & quota state, Sarvam AI status, and NCERT `knowledgeBase` summary |
| `GET /api/knowledge-base/status` | Detailed NCERT RAG availability, model info, and indexed book/chunk counts |
| `GET /api/knowledge-base/explorer` | Chapter Explorer metadata, page ranges, previews, and Science-EVS mapping flags |
| `POST /api/knowledge-base/chapter-insights` | Cached on-demand NCERT **Chapter Summary** or **Key Concepts** across all 8 languages |
| `GET /api/chapters` | Indexed NCERT chapters for a given `classLevel` and `subject` |
| `GET /api/topics` | NCERT chapter-derived or curriculum fallback topics by class, subject, and chapter |
| `POST /api/chat` | Agentic + NCERT RAG (with optional `chapter` scope) teaching response and `sources` |
| `POST /api/quiz/generate` | Adaptive NCERT/AI/Mixed quiz generator (`3`, `5`, `10`, `15` questions) |
| `POST /api/quiz/generate-stream` | SSE streaming quiz generator emitting progress events and partial recovery payloads |
| `POST /api/quiz/evaluate` | Evaluates student quiz answers (including numeric/fraction blank equivalence) |
| `POST /api/detect-language` | Automatic script + lexical + Sarvam `/text-lid` source language detection |
| `POST /api/translate` | Sarvam AI Indian-language translation (`mayura:v1`) with math delimiter preservation |
| `POST /api/tts` | Sarvam AI Text-to-Speech (`bulbul:v3`, base64 WAV audio) |
| `POST /api/stt` | Sarvam AI Speech-to-Text (`saaras:v4`, base64 JSON or raw binary audio) |
| `GET /api/sarvam/status` | Live Sarvam AI verification status (`connected`, `not_configured`, `error`) |

---

## Indexed NCERT Textbooks & Metrics

From the cumulative vector index & ingestion runs (`backend/src/data/vectorStore/index.json`):
- **Archives Indexed**: `13` (`10` Math/English + `3` Class 3–5 EVS, `0` archive errors)
- **PDFs Scanned**: `168` (`13` prelims TOC PDFs + `155` chapter PDFs indexed; `0` failed documents)
- **Pages Scanned**: `2,248` total (`2,008` readable chapter pages; `40` sparse/image-only pages with `<15` chars or no selectable text)
- **Indexed Books (`13`)**:
  - Class 1 English — *Mridang* (9 chapters, 64 chunks)
  - Class 1 Mathematics — *Joyful Mathematics* (13 chapters, 89 chunks)
  - Class 2 English — *Mridang* (13 chapters, 81 chunks)
  - Class 2 Mathematics — *Joyful Mathematics* (11 chapters, 112 chunks)
  - Class 3 English — *Santoor* (12 chapters, 109 chunks)
  - Class 3 Mathematics — *Maths Mela* (14 chapters, 208 chunks)
  - Class 3 EVS — *Our Wondrous World — The World Around Us (Class 3)* (12 chapters, 173 chunks)
  - Class 4 English — *Santoor* (12 chapters, 147 chunks)
  - Class 4 Mathematics — *Maths Mela* (14 chapters, 245 chunks)
  - Class 4 EVS — *Our Wondrous World — The World Around Us (Grade 4)* (10 chapters, 172 chunks)
  - Class 5 English — *Santoor* (10 chapters, 142 chunks)
  - Class 5 Mathematics — *Maths Mela* (15 chapters, 260 chunks)
  - Class 5 EVS — *Our Wondrous World — The World Around Us (Grade 5)* (10 chapters, 224 chunks)
- **Total Indexed Chunks & Embeddings**: `2,026` (384-dimensional vectors: `1,457` original Math/English + `569` incrementally added EVS chunks, `0` duplicates skipped)

---

## Sample Questions to Try

- **Class 5 Mathematics (English / Hindi, RAG Grounded)**: `"Explain Fractions using Tamanna and equal parts from Class 5 Maths"` or `"कक्षा 5 के अनुसार भिन्न (Fractions) क्या होते हैं? सरल शब्दों में समझाओ।"`
- **Class 4 Science / EVS (Bengali / English, RAG Grounded via *Our Wondrous World*)**: `"How do roots absorb water from soil?"` or `"এই অধ্যায়ের মূল বিজ্ঞান ধারণা সহজ করে বোঝাও।"` (scoped to a chapter from **Chapter Explorer**)
- **Class 4 English (Bengali / English, RAG Grounded)**: `"Who was Louis Braille and how does Braille work?"` or `"লুই ব্রেইল কে ছিলেন এবং ব্রেইল কীভাবে কাজ করে?"`
- **Adaptive Simplification Follow-up**: `"मुझे समझ नहीं आया, और आसान उदाहरण देकर समझाओ"` or `"I don't understand"`
- **Class 1–2 Science / EVS (General AI Mode)**: `"Why do plants need sunlight?"` (no fake textbook citations)
- **Practice Quiz**: Launch directly on any chapter from **Chapter Explorer** or open **Practice Quiz** and choose `3`, `5`, `10`, or `15` questions.

---

## Limitations & Future Improvements

### Current Limitations
- **Subject & Grade Scope of Knowledge Base**: Indexed NCERT archives cover **Classes 1–5 English & Mathematics** and **Classes 3–5 EVS (*Our Wondrous World — The World Around Us*)**, with Classes 3–5 `Science` grounded via scientific passage filtering on that integrated EVS book. `Classes 1–2 Science` and `Classes 1–2 EVS` operate intentionally in General AI mode without NCERT citations until official textbooks are added.
- **Image-Heavy Pages without OCR**: `40` picture-reading / illustration pages across chapter PDFs (`35` Math/English + `5` EVS) had minimal or no embedded selectable text and were excluded rather than OCR'd.
- **API Credentials & Free-Tier Quotas**: Live Groq synthesis and Sarvam STT/TTS/Translation depend on valid backend `.env` keys and active quota; burst free-tier Groq rate limits are mitigated with fallback models and automatic retry backoff, while missing keys fall back to Demo Mode / Web Speech API.
- **In-memory Chat Sessions & Caches**: Session histories (`sessionId`) and generated chapter summary caches reside in backend RAM and reset on server restart (whereas vector embeddings persist on disk and student history persists in browser `localStorage`).

### Future Improvements
- Add official Classes 1–2 EVS/language enrichment or supplementary activity sheets if introduced.
- Add optional OCR preprocessing for illustrated/picture-story textbook pages.
- Stream Sarvam TTS audio over WebSockets and persist student sessions in SQLite/PostgreSQL.
