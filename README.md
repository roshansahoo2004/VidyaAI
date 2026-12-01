# AI-Powered Vernacular Pedagogy and Real-Time Translation Tool for Mother Tongue-Based Primary Education (VidyaAI)

VidyaAI is a full-stack educational web application designed to help primary school students (**Class 1 to Class 5**) understand foundational concepts in **Mathematics, Science, English, and EVS** in their mother tongue (**English, Hindi, Punjabi, Odia, Bengali, Tamil, Telugu, and Marathi**).

---

## Features

1. **Student Dashboard**
   - Warm, child-friendly dashboard with Class (1–5), Subject (`Mathematics`, `Science`, `English`, `EVS`), and Language (`English`, `Hindi`, `Punjabi`, `Odia`, `Bengali`, `Tamil`, `Telugu`, `Marathi`) selectors.
   - Dynamic curriculum topic cards per class & subject that launch straight into the AI Tutor.
   - Friendly AI Teacher quick-ask card and live service badges (**Groq LLM** + **Sarvam AI Speech & Translation**).

2. **AI Teaching Assistant & Adaptive Pedagogy (Groq LLM)**
   - Powered by **Groq** (`https://api.groq.com/openai/v1`, model `openai/gpt-oss-120b` by default with `llama-3.3-70b-versatile` / `llama-3.1-8b-instant` fallback).
   - Class-adapted explanations tailored for ages 6–11 without complex jargon, featuring everyday Indian analogies.
   - **"I don't understand"** adaptive simplification: re-explains the previous concept even more simply using a new everyday analogy or short story.
   - Interactive follow-up conversation memory per session (`sessionId`).

3. **Agentic AI Teaching Workflow**
   - **Intent Detection**: Classifies student prompts into `greeting`, `teach`, `simplify`, `example`, `story`, `translate`, or `assessment` (supports English, Hindi, and regional keywords).
   - **Task Selection & Orchestration**: Runs the appropriate pipeline (`teaching_task`, `simplification_task`, `example_task`, `storytelling_task`, `translation_task`, `assessment_task`).
   - **Structured JSON Responses**: Backend returns structured JSON containing `response`, `intent`, `tasksExecuted`, `structured` pedagogy fields, `quiz`, `isDemo`, and `sessionId`.

4. **Sarvam AI Indian Speech & Translation (with Web Speech Fallback)**
   - **Translation (`POST /api/translate`)**: Uses Sarvam `POST https://api.sarvam.ai/translate` (`mayura:v1`) with automatic chunking across all 8 languages (`en-IN`, `hi-IN`, `pa-IN`, `od-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`).
   - **Text-to-Speech (`POST /api/tts`)**: Uses Sarvam `POST https://api.sarvam.ai/text-to-speech` (`bulbul:v3`, WAV audio playback in browser) on AI answers and quiz questions when connected, with automatic fallback to browser `speechSynthesis`.
   - **Speech-to-Text (`POST /api/stt`)**: Records microphone audio via `MediaRecorder` and transcribes via Sarvam `POST https://api.sarvam.ai/speech-to-text` (`saaras:v4`), landing in an editable textarea before submission, with automatic fallback to browser `SpeechRecognition`.

5. **Practice Quizzes & Learning History**
   - Generates 3 age-appropriate multiple-choice questions on any topic or from within AI Tutor chat.
   - Evaluates answers with localized encouragement and explanations.
   - Persists preferences and learning/quiz history in `localStorage`.

6. **Transparent Service Status & Demo Mode**
   - **Settings & Service Status** (`GET /api/status`, `GET /api/sarvam/status`) reports **Connected** only after a real API request succeeds, or **Not Configured** / **Error** accurately.
   - Built-in **Demo Mode** when `GROQ_API_KEY` is absent — clearly labeled in both API JSON (`isDemo: true`) and UI badges.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS, Axios, Lucide React, `MediaRecorder` + Browser Web Speech API fallback
- **Backend**: Node.js, Express.js, Helmet, CORS, `express-rate-limit`, `dotenv`
- **Primary LLM**: Groq OpenAI-compatible API (`https://api.groq.com/openai/v1`, `openai/gpt-oss-120b`)
- **Indian Speech & Translation**: Sarvam AI (`https://api.sarvam.ai`: `mayura:v1`, `bulbul:v3`, `saaras:v4`)

---

## Project Architecture

```text
CSE473 project/
├── backend/
│   ├── server.js                      # Express entry point, security middleware, startup checks
│   ├── .env.example                   # Environment variable template (placeholders only)
│   ├── package.json
│   └── src/
│       ├── routes/api.js              # /api/chat, /api/quiz/*, /api/translate, /api/tts, /api/stt, /api/status, /api/sarvam/status
│       ├── controllers/teachingController.js
│       ├── middleware/validation.js   # Request validation across teaching, quiz, translation, TTS
│       └── services/
│           ├── agenticWorkflow.js     # Intent detection, task planning, context & demo mode
│           ├── groqService.js         # Primary Groq LLM integration & structured JSON output
│           └── sarvamService.js       # Sarvam AI REST integration for STT, TTS & Translation
├── frontend/
│   ├── index.html
│   ├── vite.config.js                 # Dev proxy (/api -> http://localhost:5000)
│   ├── tailwind.config.js
│   ├── package.json
│   └── src/
│       ├── App.jsx                    # Page routing & responsive layout
│       ├── contexts/AppContext.jsx    # Shared state, system status & localStorage persistence
│       ├── services/api.js            # Axios backend client
│       ├── utils/speechUtils.js       # Base64 WAV playback + browser Web Speech API helpers
│       ├── components/
│       │   ├── Sidebar.jsx
│       │   ├── Dashboard.jsx
│       │   ├── ChatMessage.jsx
│       │   ├── SpeechInput.jsx
│       │   └── QuizCard.jsx
│       └── pages/
│           ├── AITutor.jsx
│           ├── PracticeQuiz.jsx
│           ├── LearningHistory.jsx
│           └── Settings.jsx
├── PROJECT_REPORT.md
└── README.md
```

---

## Installation & Setup

### Prerequisites
- Node.js 18+ (tested on Node v24.13.0)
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
| `GROQ_MODEL` | Optional | Defaults to `openai/gpt-oss-120b` (fallback `llama-3.3-70b-versatile` / `llama-3.1-8b-instant`) |
| `SARVAM_API_KEY` | For Sarvam STT/TTS/Translation | Sarvam AI subscription key (stored backend-only; falls back to browser Web Speech if omitted) |
| `SARVAM_TTS_SPEAKER` | Optional | Defaults to `shubh` (`bulbul:v3` speaker) |
| `SARVAM_TTS_MODEL` | Optional | Defaults to `bulbul:v3` |
| `SARVAM_STT_MODEL` | Optional | Defaults to `saaras:v4` |
| `SARVAM_TRANSLATE_MODEL` | Optional | Defaults to `mayura:v1` |
| `PORT` | Optional | Backend server port (defaults to `5000`) |
| `MODE` | Optional | Set to `demo` when running without API credentials |

### 3. Install Frontend Dependencies
```bash
cd ../frontend
npm install
```

### 4. Run Backend and Frontend
Start the backend in one terminal:
```bash
cd backend
npm start
```
Start the frontend in a second terminal:
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173` in Chrome or Microsoft Edge.

---

## Sample Questions to Try

- **Mathematics (Class 2, Hindi / English)**: `"What is addition? Explain with fruits"`
- **Adaptive Simplification**: `"I don't understand"` (after any explanation)
- **Everyday Example (EVS, Class 3)**: `"Give me an everyday example of saving water"`
- **Storytelling (Science, Class 3)**: `"Tell me a short story about how plants grow"`
- **Assessment / Quiz (Mathematics, Class 4)**: `"Give me a quiz on fractions"`
- **Translation Helper**: `"How to say good morning in Tamil?"`

---

## Limitations & Future Improvements

### Current Limitations
- **API Credentials & Quotas**: Live Groq LLM and live Sarvam STT/TTS/Translation depend on valid keys in `backend/.env` and active account quota; when unconfigured or unreachable, Demo Mode / browser Web Speech fallbacks apply cleanly.
- **Sarvam Length Limits**: `mayura:v1` supports 1,000 characters per call (handled via automatic text chunking in `sarvamService.js`) and `bulbul:v3` REST TTS supports up to 2,500 characters per clip.
- **Browser Mic & Voice Availability**: Sarvam STT requires browser microphone access (`MediaRecorder`), while browser fallback `SpeechRecognition` works primarily in Chromium browsers and `speechSynthesis` regional voices depend on OS language packs.
- **In-memory Sessions**: Conversation sessions (`sessionId`) are stored in backend memory and reset on server restart (frontend learning history persists in `localStorage`).

### Future Improvements
- Stream Sarvam TTS audio over WebSockets for instant first-byte voice playback on longer lessons.
- Expand regional/tribal Indian language support (e.g., Santali, Bodo, Manipuri, Maithili) using Sarvam `sarvam-translate:v1` + `saaras:v4`.
- Add persistent database storage (SQLite/PostgreSQL) for multi-device student progress and teacher analytics.
- Add visual flashcards and illustrated diagrams tailored to primary school learners.
