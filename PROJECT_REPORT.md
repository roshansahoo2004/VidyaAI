# Project Report: VidyaAI — AI-Powered Vernacular Pedagogy and Real-Time Translation Tool for Mother Tongue-Based Primary Education

## 1. Executive Summary

**VidyaAI** is a full-stack multilingual educational platform designed to help Indian primary school learners (**Classes 1 to 5**) understand school concepts in **Mathematics, Science, English, and Environmental Studies (EVS)** in eight Indian languages (**English, Hindi, Punjabi, Odia, Bengali, Tamil, Telugu, and Marathi**).

Aligning with India's National Education Policy (NEP 2020) goals for foundational literacy, numeracy, and mother-tongue instruction, VidyaAI integrates:
- A complete incremental **NCERT Retrieval-Augmented Generation (RAG)** pipeline indexing **13 official textbooks** across Classes 1–5 English & Mathematics and Classes 3–5 EVS (*Our Wondrous World — The World Around Us*) (`168` total PDFs: `13` prelims + `155` chapters, `2,026` chunks and 384d embeddings),
- An **NCERT Chapter Explorer** (`ChapterExplorer.jsx` + `chapterInsightsService.js`) supporting chapter browsing, search, cached summaries & key concepts across 8 languages, spoken `Listen` audio (`mathTextToSpeech` + Sarvam TTS), and one-click launches into Chapter-Scoped AI Tutor and NCERT Practice Quizzes,
- An **Agentic AI Pedagogy Workflow** built on Express/Node.js that classifies intent, retrieves scoped textbook context, grounds prompts cleanly, and maintains multi-turn session memory,
- Ultra-low-latency multilingual LLM reasoning via **Groq** (`https://api.groq.com/openai/v1`, `openai/gpt-oss-120b`),
- Indian language **Speech-to-Text (STT)**, **Text-to-Speech (TTS)**, and **Translation** via **Sarvam AI** (`https://api.sarvam.ai`), with automatic browser Web Speech API fallback,
- A localized, responsive **React + Tailwind CSS** interface displaying verified **`RAG Grounded · NCERT`** badges, expandable **`Knowledge Sources`**, and a Dashboard **`Knowledge Base`** card across all 8 UI languages (keeping the **VidyaAI** brand name consistently in English).

---

## 2. System Architecture

### 2.1 High-Level Flow
1. **Frontend (`React 18 + Vite 6 + Tailwind CSS + KaTeX`)**:
   - Fully localized UI across all **8 supported Indian languages** (`uiLocalization.js`, `explorerLocalization.js`, `translationLocalization.js`, `tutorLocalization.js`, `quizLocalization.js`, `topicLocalization.js`).
   - **AI Tutor (`AITutor.jsx`, `ChatMessage.jsx`)**: Renders Markdown and KaTeX mathematics (`react-markdown`, `remark-math`, `rehype-katex` with `skipHtml={true}`), shows `RAG Grounded · NCERT` vs `General AI` badges, supports active **Chapter Focus** scoping, handles HTTP `429` quota errors with Retry, and displays expandable `Knowledge Sources` cards.
   - **Real-Time Translation (`Translation.jsx`)**: Auto-detects input script/language (`600ms` debounce via `POST /api/detect-language`), translates automatically as the user types (`800ms` debounce via `POST /api/translate`) with `AbortController` cancellation, preserves LaTeX math, and shows retry/rate-limit banners cleanly.
   - **NCERT Chapter Explorer (`ChapterExplorer.jsx`)**: Browse, filter, and search indexed chapters (`GET /api/knowledge-base/explorer`), view cached on-demand **Chapter Summaries** and **Key Concepts** (`POST /api/knowledge-base/chapter-insights`), listen via Sarvam TTS/browser SpeechSynthesis (`mathTextToSpeech`), and launch Chapter-Scoped AI Tutor or NCERT Practice Quizzes.
   - **Adaptive Practice Quiz (`PracticeQuiz.jsx`, `QuizRunner.jsx`, `QuizResults.jsx`, `QuizCard.jsx`)**: Generates `3`, `5`, `10`, or `15` questions across `Easy/Medium/Hard`, `MCQ/True-False/Fill in the Blanks/Mixed`, and `NCERT/AI/Mixed` modes via SSE streaming (`/api/quiz/generate-stream`), enforces arithmetic and visual-dependency verification, attaches verified NCERT badges (`Verified NCERT Exercise`, `NCERT Grounded`, `AI Generated`), and tracks weak topics.
   - **Dashboard (`Dashboard.jsx`)**: Shows real-time Groq/Sarvam status, a localized **Knowledge Base** status card sourced from `GET /api/knowledge-base/status`, and one-click shortcuts into Chapter Explorer.
   - **Voice & Accessibility (`SpeechInput.jsx`, `speechUtils.js`)**: Records audio via `MediaRecorder` for Sarvam STT when connected, plays WAV audio returned by Sarvam TTS, and falls back to browser Web Speech APIs when offline or unconfigured.

2. **Backend (`Node.js + Express.js`)**:
   - Protected with `helmet`, `cors`, `express-rate-limit`, request validation (`validation.js`), error message key redaction, and `.gitignore` exclusions for secrets, downloaded NCERT archives, extracted PDFs, vector indexes, and local model caches.
   - Loads the persisted vector store from disk at startup without re-computing embeddings (`ragService.js` + `vectorStore.js`).

3. **Groq Primary LLM Layer (`GroqService`)**:
   - Connects to `https://api.groq.com/openai/v1` with `openai/gpt-oss-120b` (`FALLBACK_GROQ_MODELS`: `openai/gpt-oss-120b`, `llama-3.3-70b-versatile`, `llama-3.1-8b-instant`).
   - Enforces grounded system instructions when RAG context is supplied so only verified textbook facts and real retrieved citations are referenced.
   - Automatically caches missing/inaccessible fallback models, retries transient HTTP `429` rate limits (parsing both millisecond and second backoff hints), and recovers from occasional Indic UTF-8 `json_validate_failed` (`400`) errors by retrying gracefully.
   - Preserves transparent **Demo Mode** when `GROQ_API_KEY` is omitted.

4. **Sarvam AI Speech & Translation Layer (`SarvamService`)**:
   - **Translation (`POST /translate`)**: `mayura:v1` with 900-char chunking across `en-IN`, `hi-IN`, `pa-IN`, `od-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`.
   - **Text-to-Speech (`POST /text-to-speech`)**: `bulbul:v3` (`wav` output).
   - **Speech-to-Text (`POST /speech-to-text`)**: `saaras:v4`.
   - Reports `connected` only after real API verification succeeds, or accurately reports `not_configured` / `error`.

---

## 3. NCERT RAG Architecture & Implementation

### 3.1 Phase 1: Document Ingestion (`src/rag/`)
- **`extractArchives.js`**: Safely extracts the 10 NCERT `.zip` files from `backend/src/data/knowledgeBase/` into `backend/src/data/extracted/class{N}/{subject}/` with path-traversal protection while leaving all source ZIPs intact.
- **`pdfExtractor.js`**: Uses `pdfjs-dist` (`legacy/build/pdf.mjs`) to extract page-by-page text with exact page numbers, cleans NCERT print headers/footers (`Reprint ...`, `Rationalised ...`, `.indd` tags, standalone page footers), and logs sparse (`<15` chars) or image-only pages as `unreadablePages`.
- **`textProcessor.js`**: Reads prelims (`*ps.pdf`) to identify official book titles (*Mridang*, *Joyful Mathematics*, *Santoor*, *Maths Mela*) and Table of Contents chapter names (supporting both numbered chapters and Class 1–2 unit-based page-ordered chapters), splits chapter content along sentence/paragraph boundaries (~700 target chars, ~120 chars overlap) safely within transformer token limits, attaches metadata (`id`, `contentHash`, `classLevel`, `subject`, `book`, `chapter`, `chapterNumber`, `page`, `pageStart`, `pageEnd`, `sourceFile`, `sourceArchive`, `text`), and writes `chunks.json` + `ingestionReport.json`.

#### Cumulative Indexed Corpus (`13` Textbooks: `1,457` Math/English + `569` Incremental EVS)
| Metric | Value |
| --- | --- |
| ZIP Archives Indexed | `13` (`10` Math/English + `3` Class 3–5 EVS; `0` errors) |
| Total PDFs Scanned | `168` (`13` prelims + `155` chapters) |
| Books Indexed | `13` (10 Math/English + 3 *Our Wondrous World — The World Around Us*) |
| Total PDF Pages Scanned | `2,248` (`1,688` Math/English + `560` EVS) |
| Readable Chapter Pages | `2,008` (`1,501` Math/English + `507` EVS) |
| Unreadable / Sparse Chapter Pages | `40` (`35` Math/English + `5` EVS `<15` chars/image-only) |
| Failed Documents | `0` |
| Total Chunks & 384d Vectors | `2,026` (`1,457` existing preserved + `569` EVS appended, `0` duplicates) |
| Supported Classes | `1, 2, 3, 4, 5` |
| Available Indexed Subjects | `EVS` (Classes 3–5; also serves Classes 3–5 `Science` via scientific filter), `English`, `Mathematics` |

### 3.2 Phase 2: Local Embeddings & Persistent Vector Store
- **Embedding Model**: `Xenova/all-MiniLM-L6-v2` via `@huggingface/transformers` (local CPU inference, quantized `q8`, `384`-dimensional L2-normalized vectors, cached under `backend/.cache/huggingface/` — requires no external embedding API key).
- **Persistent Vector Store (`vectorStore.js`)**:
  - Persists `backend/src/data/vectorStore/index.json` (metadata manifest & chunk texts) + `vectors.f32` (packed `Float32Array` binary buffer).
  - Enforces duplicate prevention using unique `id` and SHA-256 `contentHash` (`0` duplicates).
  - Performs strict metadata pre-filtering (`classLevel` and `subject`) followed by exact cosine similarity top-K ranking (`minScore = 0.27`).

### 3.3 Phase 3: Agentic RAG Orchestration (`agenticWorkflow.js`, `ragService.js`)
End-to-end execution flow for each student query:
`Student Question → Intent Detection (Rules + LLM fallback) → Subject/Coverage Gate → Multilingual Query Translation (Sarvam AI / Glossary / Groq) → Local MiniLM Embedding → Cosine Vector Search → Top-K Context Retrieval → Prompt Augmentation → Groq LLM → Multilingual Structured Response + Verified Sources`

- Non-content greetings (`intent === 'greeting'`) and unindexed class/subject scopes (`Classes 1–2 Science` & `Classes 1–2 EVS`) bypass vector search and cleanly return `ragUsed: false`, `answerType: 'general_ai'`, `sources: []`.
- Classes 3–5 `Science` queries map to the indexed Classes 3–5 `EVS` textbook (*Our Wondrous World — The World Around Us*) with scientific passage filtering (`isMappedScience: true`, `mappedFromSubject: 'EVS'`).
- Chapter-scoped AI Tutor requests (`chapter`, `chapterNumber`) lock `session.activeChapter` to retrieve chunks exclusively within the chosen chapter until class/subject changes or the scope is cleared.
- Non-English student queries against the English NCERT corpus are translated to clean English search queries via `sarvamService.translate`, bilingual `glossaryService`, or a lightweight Groq translation fallback before embedding; Groq then explains the grounded NCERT material entirely in the student's chosen language.

---

## 4. API Endpoints

| Method & Path | Purpose |
| --- | --- |
| `GET /health` | Server health, active LLM provider (`groq` / `demo`), mode, and model |
| `GET /api/status` | Live Groq LLM + Sarvam AI status + NCERT `knowledgeBase` summary |
| `GET /api/knowledge-base/status` | Detailed NCERT RAG availability, model info, indexed book/chunk counts |
| `GET /api/knowledge-base/explorer` | Lists NCERT books, chapters, page ranges, chunk counts, and search matches by class & subject |
| `POST /api/knowledge-base/chapter-insights` | Generates cached on-demand NCERT **Chapter Summary** or **Key Concepts** in any of the 8 languages |
| `GET /api/sarvam/status` | Live Sarvam AI verification status (`connected`, `not_configured`, `error`) |
| `POST /api/translate` | Sarvam AI Indian language translation (`mayura:v1`) |
| `POST /api/tts` | Sarvam AI Text-to-Speech (`bulbul:v3`, base64 WAV audio) |
| `POST /api/stt` | Sarvam AI Speech-to-Text (`saaras:v4`, base64 or raw audio upload) |
| `GET /api/config` | Supported classes (`1`–`5`), subjects, and 8 languages |
| `GET /api/chapters` | Returns indexed NCERT chapters and coverage flags for a class and subject |
| `GET /api/topics` | Curriculum topics filtered by `classLevel`, `subject`, and optional `chapter` |
| `POST /api/detect-language` | Automatic source language detection (`Unicode + lexical + Sarvam /text-lid`) |
| `POST /api/chat` | Agentic + NCERT RAG (with optional `chapter` scope) teaching response with `ragUsed`, `answerType`, `activeChapter`, `sources`, `tasksExecuted`, and `sessionId` |
| `POST /api/quiz/generate` | Generates `3`, `5`, `10`, or `15` NCERT/AI/Mixed questions with metadata badges and adaptive difficulty |
| `POST /api/quiz/generate-stream` | SSE streaming quiz generator emitting progress events and preserving partial questions on `429` |
| `POST /api/quiz/evaluate` | Evaluates student quiz answer (MCQ index, True/False, or fill-in-the-blank equivalence) |

---

## 5. Verification & Test Results

All verification checks ran after final backend/frontend edits:

### 5.1 Frontend Production Build (`npm run build`)
- **Result**: **PASS** (`vite v6.4.6`, `1844` modules transformed, built in `7.64s` with 0 errors).

### 5.2 Offline RAG, EVS/Science Mapping & Chapter Explorer Suites (`24/24` + `15/15 PASSED`)
- Persisted store load & reload matching identically (`13` books, `155` chapter PDFs, `2,026` chunks, `2,026` 384d embeddings: `1,457` original Math/English + `569` new EVS): **PASS**
- Complete chunk metadata & zero duplicate IDs/content hashes (`2026/2026`): **PASS**
- Local offline `Xenova/all-MiniLM-L6-v2` retrieval accuracy across Classes 1–5 Maths, English & Classes 3–5 EVS: **PASS (9/9)**
- Class 3–5 `Science` mapping to integrated EVS index with scientific filtering, and Class 1–2 `Science`/`EVS` General AI mode isolation (`ragUsed=false`): **PASS**
- Chapter-wide retrieval spanning start-to-end pages, Chapter Insights LRU cache hit/miss isolation & mocked `429` handling, strict Chapter-Scoped AI Tutor locking & auto-reset on class/subject switch, Quiz RAG grounding for EVS/Science, and 8-language UI/Explorer localization: **PASS (15/15)**

### 5.3 Offline & Mocked Regression Suites (All Passing)
- Quota & Error Handling (`test_quota_mocked.mjs`): **PASS (11/11)**
- Math Rendering & Spoken Math (`test_math_render_offline.mjs`): **PASS (19/19)**
- Conversation Context & Intent (`test_context_unit.cjs`): **PASS (21/21)**
- Language Detection & Live Translation (`test_lang_detect_offline.mjs` + `test_live_translation_unit.mjs`): **PASS (20/20 + 4/4)**
- Adaptive Practice Quiz & Recovery (`test_quiz_offline_and_mocked.mjs` + `test_quiz_recovery_and_stream.mjs`): **PASS (7/7 + 4/4)**

### 5.4 Live End-to-End Integration Verification
- **EVS & Science Chapter Explorer Live Groq Checks (`3/3 PASSED`)**:
  - Class 5 EVS **Hindi** Chapter Summary (*Chapter 1: Water — The Essence of Life*): live grounded response (`len=2718`, `sources=9`): **PASS**
  - Cache reuse on repeated Hindi summary request (`cached=true`): **PASS**
  - Class 4 Science **Bengali** Chapter-Scoped Tutor (*Chapter 4: Growing up with Nature* via *The World Around Us*): live grounded response (`len=1631`, `sources=4`, `activeChapter` locked): **PASS**

---

## 6. Security Measures

- `GROQ_API_KEY` and `SARVAM_API_KEY` are stored strictly in `backend/.env`, never exposed in frontend code, logs, or API error responses.
- `.gitignore` excludes `.env`, `backend/.env`, `frontend/.env`, `backend/src/data/knowledgeBase/`, `backend/src/data/extracted/`, `backend/src/data/processed/`, `backend/src/data/vectorStore/`, `*.zip`, PDFs under `backend/src/data/`, and `.cache/` / `backend/.cache/`.
- Downloaded NCERT `.zip` files remain safely intact on disk while remaining ignored from version control.

---

## 7. Limitations & Future Scope

- **Indexed Corpus Scope**: Covers NCERT Classes 1–5 English and Mathematics (`10` textbooks) plus Classes 3–5 EVS (*Our Wondrous World — The World Around Us*, `3` textbooks), with Classes 3–5 `Science` grounded via scientific filtering on the integrated EVS textbook. `Classes 1–2 Science` and `Classes 1–2 EVS` fallback explicitly to General AI mode.
- **Image-Only Pages**: `40` picture-reading/illustrated PDF pages with `<15` extractable characters (`35` Math/English + `5` EVS) were logged honestly as unreadable/sparse rather than guessed via OCR.
- **First-Time Model Download**: First execution of `npm run ingest` downloads `Xenova/all-MiniLM-L6-v2` into `backend/.cache/huggingface/`; subsequent startups and inference run offline locally.
- **Future Enhancements**: Add optional OCR support for image-heavy activity sheets, WebSocket streaming TTS, and SQLite/PostgreSQL persistence for chat sessions and chapter insight caches.

---

## 8. Free Cloud Deployment Architecture (Vercel + Render)

VidyaAI separates frontend static delivery from stateful/secret backend orchestration for zero-cost cloud hosting:

- **Frontend (`frontend/vercel.json`, `frontend/.env.example`)**: Deployed at **[https://vidya-ai-six.vercel.app](https://vidya-ai-six.vercel.app)** (`npm run build` → `dist/`, SPA rewrites to `/index.html`, `X-Frame-Options: DENY`). `frontend/src/services/api.js` resolves `VITE_API_BASE_URL` cleanly for both Axios REST requests and SSE streaming (`POST /api/quiz/generate-stream`), while defaulting to `/api` (Vite dev proxy) locally.
- **Backend (`render.yaml`, `backend/.node-version`, `backend/server.js`, `backend/src/config/cors.js`)**: Deployed at **[https://vidyaai-backend-xyx7.onrender.com](https://vidyaai-backend-xyx7.onrender.com)** (GitHub: **[roshansahoo2004/VidyaAI](https://github.com/roshansahoo2004/VidyaAI)**), pinned to Node `>=22.13.0` (`22.14.0` for `pdfjs-dist@6.5.438` and Linux `onnxruntime-node@1.30.0`), binds `0.0.0.0:$PORT`, enables `trust proxy` for `express-rate-limit`, and enforces dynamic `CORS_ORIGIN` (`Access-Control-Allow-Origin: https://vidya-ai-six.vercel.app`; blocks unlisted origins with HTTP `403`). `GROQ_API_KEY`, `SARVAM_API_KEY`, and `RAG_FETCH_TOKEN` (`sb_secret_...`) remain strictly backend-only.
- **Memory Feasibility & Private Supabase RAG Hydration**: Measured runtime footprint for `Express` + `2,026` 384d vectors + quantized `Xenova/all-MiniLM-L6-v2` (`q8`) is **`144.0–144.1 MB` RSS** (`29.1–29.3 MB` heapUsed), fitting within Render's `512 MB` free tier (~`368 MB` headroom). Copyrighted archives and `vectorStore/` stay excluded from Git; the production Render instance hydrates `index.json` and `vectors.f32` from private Supabase Storage (`vidyaai-rag`, verified live via `/health` and `/api/knowledge-base/status`: `13` books, `155` chapter PDFs, `2,026` chunks/embeddings, `aiMode: live`, `sarvam: connected`).
