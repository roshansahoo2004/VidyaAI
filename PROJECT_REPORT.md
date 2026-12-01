# Project Report: VidyaAI — AI-Powered Vernacular Pedagogy and Real-Time Translation Tool for Mother Tongue-Based Primary Education

## 1. Executive Summary

**VidyaAI** is a full-stack multilingual educational platform built to empower primary school students (**Classes 1 to 5**) across India to learn foundational concepts in **Mathematics, Science, English, and Environmental Studies (EVS)** in their mother tongue (**English, Hindi, Punjabi, Odia, Bengali, Tamil, Telugu, and Marathi**).

Aligning with India's National Education Policy (NEP 2020) emphasis on mother-tongue instruction in the foundational years, VidyaAI combines:
- An **Agentic AI Pedagogy Workflow** orchestrated on a secure Node.js/Express backend,
- Ultra-low-latency multilingual LLM reasoning powered by **Groq** (`https://api.groq.com/openai/v1`),
- Indian language **Speech-to-Text (STT)**, **Text-to-Speech (TTS)**, and **Translation** powered by **Sarvam AI** (`https://api.sarvam.ai`), with automatic browser Web Speech API fallback,
- A child-friendly, responsive **React + Tailwind CSS** dashboard.

---

## 2. System Architecture

### 2.1 High-Level Flow
1. **Frontend (`React 18 + Vite + Tailwind CSS`)**:
   - Captures student preferences (Class 1–5, Subject, Language) and questions via text or voice (`SpeechInput.jsx`).
   - Records microphone audio (`MediaRecorder`) for Sarvam STT when connected, falling back automatically to browser `SpeechRecognition`.
   - Plays synthesized WAV audio returned by Sarvam TTS (`ChatMessage.jsx`, `QuizCard.jsx`), falling back automatically to browser `speechSynthesis`.
   - Displays honest, real-time Service Status in **Settings** and **Dashboard** (`Connected`, `Not Configured`, or `Error`).
   - Stores preferences and learning/quiz history in browser `localStorage` (`AppContext.jsx`).

2. **Backend (`Node.js + Express.js`)**:
   - Secures all API calls with `helmet`, `cors`, `express-rate-limit`, and strict request validation (`middleware/validation.js`).
   - Keeps `GROQ_API_KEY` and `SARVAM_API_KEY` exclusively on the backend in `.env` — never exposed to frontend bundles or API error payloads.
   - Routes teaching and quiz requests through `AgenticWorkflow` (`backend/src/services/agenticWorkflow.js`) and `GroqService` (`backend/src/services/groqService.js`), and speech/translation requests through `SarvamService` (`backend/src/services/sarvamService.js`).

3. **Primary LLM Inference Layer (`GroqService`)**:
   - Connects to the official Groq OpenAI-compatible endpoint: `https://api.groq.com/openai/v1`.
   - Uses `openai/gpt-oss-120b` by default (with `llama-3.3-70b-versatile` and `llama-3.1-8b-instant` fallback) and `response_format: { type: 'json_object' }` to return structured JSON.
   - Verifies live availability via `GET /openai/v1/models` before reporting Live AI mode on `/api/status`.
   - Falls back cleanly to clearly labeled **Demo Mode** templates whenever `GROQ_API_KEY` is absent.

4. **Sarvam AI Speech & Translation Layer (`SarvamService`)**:
   - Connects to official Sarvam AI REST endpoints (`https://api.sarvam.ai`) authenticated via `api-subscription-key`:
     - **Translation (`POST /translate`)**: Uses `mayura:v1` with automatic 900-char chunking.
     - **Text-to-Speech (`POST /text-to-speech`)**: Uses `bulbul:v3` (`speaker: "shubh"`, `output_audio_codec: "wav"`), returning base64 WAV audio.
     - **Speech-to-Text (`POST /speech-to-text`)**: Uses `saaras:v4` (`mode: "transcribe"`, `multipart/form-data`).
   - Maps all 8 VidyaAI languages cleanly to Sarvam BCP-47 codes (`en-IN`, `hi-IN`, `pa-IN`, `od-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`).
   - Only marks status as `connected` after a real Sarvam API call succeeds.

---

## 3. Agentic AI Teaching Workflow

Each student message passes through an orchestrated multi-task pipeline in `AgenticWorkflow`:

1. **Intent Detection (`detectIntent`)**:
   Classifies user messages (across English, Hindi, and regional keywords) into `greeting`, `teach`, `simplify`, `example`, `story`, `translate`, or `assessment`.
2. **Task Planning (`planWorkflowTasks`)**:
   Selects the ordered list of tasks executed (e.g., `['intent_detection', 'simplification_task', 'example_task', 'translation_task']`).
3. **Context & Adaptive Prompting (`buildTaskPrompt`)**:
   Maintains multi-turn conversation context (`sessionId`) so follow-ups like *"I don't understand"* reference the prior explanation and re-explain using simpler vocabulary and a fresh analogy. When `intent === 'translate'` and Sarvam is configured, `sarvamService.translate` assists the translation task alongside Groq.
4. **Structured JSON Output**:
   Returns `{ response, intent, tasksExecuted, structured: { explanation, everydayExample, story, encouragement, adaptedClass, targetLanguage, sarvamTranslation, translationEngine }, quiz, isDemo, sessionId }`.

---

## 4. API Endpoints

| Method & Path | Purpose |
| --- | --- |
| `GET /health` | Server health, active LLM provider (`groq` / `demo`), mode, and model |
| `GET /api/status` | Combined Groq LLM + Sarvam AI live status and supported classes/subjects/languages |
| `GET /api/sarvam/status` | Live Sarvam AI verification status (`connected`, `not_configured`, `error`) |
| `POST /api/translate` | Sarvam AI Indian language translation (`mayura:v1`) |
| `POST /api/tts` | Sarvam AI Text-to-Speech (`bulbul:v3`, base64 WAV audio) |
| `POST /api/stt` | Sarvam AI Speech-to-Text (`saaras:v4`, base64 or raw audio upload) |
| `GET /api/config` | Supported classes (`1`–`5`), subjects, and 8 languages |
| `GET /api/topics` | Curriculum topics filtered by `classLevel` and `subject` |
| `POST /api/chat` | Orchestrated agentic teaching response + structured JSON + optional inline quiz |
| `POST /api/quiz/generate` | Generates 3 class- and language-appropriate MCQs on a topic |
| `POST /api/quiz/evaluate` | Evaluates student MCQ choice with localized feedback |

---

## 5. Security Measures

- API keys (`GROQ_API_KEY`, `SARVAM_API_KEY`) are read strictly from `backend/.env` via `dotenv` and excluded from Git via `.gitignore`.
- `.env.example` keeps empty/non-secret placeholders only.
- Frontend holds zero secrets and communicates strictly with Express `/api/*` routes.
- Both `GroqService` and `SarvamService` sanitize error strings to redact any key material before logging or responding.
- Helmet security headers, restricted CORS origins, rate limiting (`60 req/min`), request validation middleware, and XSS-safe JSX rendering protect the application.

---

## 6. Limitations & Future Scope

- **Credential & Quota Dependency**: Real Groq LLM responses require `GROQ_API_KEY`, and real Sarvam STT/TTS/Translation require `SARVAM_API_KEY` with active quota; otherwise Demo Mode and browser Web Speech fallbacks handle requests transparently.
- **Character & Duration Limits**: Sarvam `mayura:v1` accepts up to 1,000 characters per call (chunked in `sarvamService.js`), `bulbul:v3` REST accepts up to 2,500 characters, and synchronous `/speech-to-text` is suited for short voice queries (<30s).
- **Browser Microphone Requirements**: Recording audio for Sarvam STT requires `MediaRecorder` and microphone permission in the browser.
- **Future Enhancements**:
  - Streaming Sarvam TTS over WebSockets for near-instant audio playback.
  - Extended tribal & low-resource language support via Sarvam `sarvam-translate:v1` (22 Indic languages).
  - Persistent SQLite/PostgreSQL backend storage for multi-device student analytics.
