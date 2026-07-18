# Nexora — AI Mock Interview Platform

> **Practice interviews with an AI interviewer that listens, responds in real-time, and grades your performance.**

Nexora is a full-stack AI application that simulates live technical job interviews. Pick a target role, hop on camera, and have a real voice conversation with an AI interviewer powered by Google Gemini. When you're done, the AI auto-grades your session with detailed scores and actionable feedback.

---

## ✨ Features

- **Live AI Interviewer** — Dynamic conversation powered by Gemini 3.5 Flash. No scripted questions — the AI asks follow-ups based on your actual answers.
- **Voice-Powered Loop** — Speech-to-Text (Web Speech API) captures your answers → Gemini generates a response → ElevenLabs TTS speaks it back as audio. Full duplex voice conversation.
- **Real-Time Streaming** — AI responses stream word-by-word over WebSocket. Text chunks are rendered live on screen while audio is synthesized sentence-by-sentence.
- **Webcam Video Stage** — Live camera feed with mute/unmute controls, recording indicators, and state overlays (setup → recording → grading → completed).
- **Telemetry Dashboard** — Side panel with live transcript feed, confidence score gauge, and speech pace (WPM) meter with optimal/slow/fast indicators.
- **Automated Grading** — When the interview ends, the full transcript is sent to Gemini for evaluation. Returns an overall score (0–100), strengths, areas for improvement, and a written summary.
- **Feedback Modal** — Overlay displaying grade, technical accuracy bar, filler word breakdown, strengths, and improvement opportunities.
- **JWT Authentication** — Secure register/login with bcrypt password hashing and HTTP-only cookie tokens.
- **Interview History** — All sessions are persisted in PostgreSQL with full message transcripts, scores, and feedback.
- **Code Executor** — Built-in Vite dev server plugin that can compile and run C++, Java, Python, and JavaScript code snippets via a local API endpoint.

---

## 🛠️ Tech Stack

### Frontend (`/client`)

| Category | Technology |
|----------|-----------|
| Framework | React 19 |
| Build Tool | Vite 8 |
| Language | TypeScript 6 |
| Styling | Tailwind CSS 4 |
| UI Components | shadcn/ui + Radix UI |
| State Management | Zustand 5 |
| Routing | React Router DOM 7 |
| Forms & Validation | React Hook Form + Zod |
| Animations | Framer Motion 12 |
| Code Editor | Monaco Editor |
| HTTP Client | Axios |
| Real-Time | Socket.IO Client |
| Icons | Lucide React |
| Font | Geist (via Fontsource) |

### Backend (`/backend`)

| Category | Technology |
|----------|-----------|
| Runtime | Node.js (ES Modules) |
| Framework | Express 5 |
| Database | PostgreSQL |
| ORM | Drizzle ORM (with `node-postgres`) |
| Real-Time | Native WebSocket (`ws`) |
| AI Engine | Google Gemini 3.5 Flash (`@google/generative-ai`) |
| Text-to-Speech | ElevenLabs API (Flash v2.5 model) |
| Auth | JWT + bcryptjs |
| Validation | Zod |
| Security | Helmet + CORS |
| Dev Server | Nodemon |

### Workspace

| Tool | Purpose |
|------|---------|
| npm Workspaces | Monorepo managing `client` + `backend` |
| Concurrently | Runs frontend & backend dev servers in parallel |

---

## 📂 Project Structure

```
nexora/
├── client/                     # React Frontend (Vite + TypeScript)
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/             # shadcn/ui base components (Button, etc.)
│   │   │   ├── auth-flow.tsx         # Login & Register forms
│   │   │   ├── interview-dashboard.tsx # Main dashboard with video + telemetry
│   │   │   ├── video-stage.tsx       # Webcam feed + recording controls
│   │   │   ├── telemetry-panel.tsx   # Live transcript + confidence/pace gauges
│   │   │   ├── feedback-modal.tsx    # Post-interview grading overlay
│   │   │   └── protected-route.tsx   # Auth guard for protected pages
│   │   ├── services/
│   │   │   └── api.ts          # Axios client + auth API calls
│   │   ├── store/
│   │   │   └── authStore.ts    # Zustand auth state (persisted to localStorage)
│   │   ├── App.tsx             # Router setup (/ → Auth, /interview → Dashboard)
│   │   ├── main.tsx            # React entry point
│   │   └── index.css           # Tailwind base + custom styles
│   ├── @/                      # shadcn/ui path alias (components + utils)
│   ├── vite.config.ts          # Vite config + Code Executor plugin
│   ├── components.json         # shadcn/ui configuration
│   └── package.json
│
├── backend/                    # Node.js Backend (Express + WebSocket)
│   ├── controllers/
│   │   ├── auth.js             # Register & Login handlers (bcrypt + JWT)
│   │   └── interviews.js      # Interview history & detail endpoints
│   ├── services/
│   │   ├── interviewSocket.js  # WebSocket server — Gemini streaming + ElevenLabs TTS
│   │   └── evaluationService.js # Post-interview AI grading pipeline
│   ├── routes/
│   │   ├── auth.js             # POST /api/auth/login, /api/auth/register
│   │   └── interviews.js      # GET /api/interviews, /api/interviews/:id
│   ├── middleware/
│   │   └── authMiddleware.js   # JWT verification middleware
│   ├── schema.js                # Drizzle schema (User, MockInterview, InterviewMessage)
│   ├── drizzle.config.js       # Drizzle Kit configuration for migrations
│   ├── db.js                   # Drizzle client with PostgreSQL pool
│   ├── index.js                # Express server + WebSocket bootstrap
│   └── package.json
│
├── package.json                # Workspace root (npm workspaces)
├── package-lock.json
└── .gitignore
```

---

## 🔄 How It Works

```
┌─────────────┐    WebSocket (ws://localhost:5001/ws/interview)    ┌─────────────┐
│             │ ──────── user_transcript (STT text) ──────────▶  │             │
│   React     │                                                   │   Express   │
│   Client    │ ◀─────── ai_response_chunk (streaming) ────────  │   Backend   │
│             │ ◀─────── audio binary (ElevenLabs TTS) ────────  │             │
└─────────────┘                                                   └──────┬──────┘
       │                                                                  │
       │  REST API (Axios)                                                │
       │  POST /api/auth/login                                   ┌───────▼───────┐
       │  POST /api/auth/register                                │  Gemini 3.5   │
       │  GET  /api/interviews                                   │  Flash API    │
       │  GET  /api/interviews/:id                               └───────┬───────┘
       │                                                                  │
       └──────────────────────┐                                  ┌───────▼───────┐
                              │                                  │  ElevenLabs   │
                       ┌──────▼──────┐                           │  TTS API      │
                       │ PostgreSQL  │                           └───────────────┘
                       │  (Drizzle)  │
                       └─────────────┘
```

**Interview Flow:**

1. User logs in → lands on the Interview Dashboard
2. Grants camera + mic permissions → clicks **Start Live Interview**
3. User speaks → Web Speech API converts to text → sent over WebSocket as `user_transcript`
4. Backend pipes text to Gemini 3.5 Flash (streaming mode) → chunks sent back as `ai_response_chunk`
5. Each completed sentence is sent to ElevenLabs TTS → raw audio binary sent back over the same WebSocket
6. Client renders text chunks live + plays audio buffers for the AI's voice
7. All messages (USER + AI) are persisted to PostgreSQL in real-time
8. User clicks **End Mock Interview** → session status set to `COMPLETED`
9. Background evaluation service sends the full transcript to Gemini for grading
10. Score (0–100), strengths, improvements, and summary are saved to the database
11. Feedback modal displays the complete assessment

---

## 🗄️ Database Schema

**Models:**

- **User** — `id`, `email`, `passwordHash`, `name`, `targetRole`
- **MockInterview** — `id`, `userId`, `role`, `status` (STARTED/COMPLETED/ABANDONED), `score`, `feedback`
- **InterviewMessage** — `id`, `interviewId`, `sender` (USER/AI), `text`, `questionScore`, `questionFeedback`

---

## ⚡ Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database
- Google Gemini API key
- ElevenLabs API key (optional — falls back gracefully without it)

### 1. Clone & Install

```bash
git clone https://github.com/SIDxSingh/Nexora.git
cd Nexora
npm install
```

### 2. Configure Environment

Create `backend/.env`:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/nexora"
JWT_SECRET="your-secret-key"
GEMINI_API_KEY="your-gemini-api-key"
ELEVENLABS_API_KEY="your-elevenlabs-api-key"        # Optional
ELEVENLABS_VOICE_ID="your-preferred-voice-id"       # Optional — defaults to Rachel
PORT=5001
```

### 3. Setup Database

```bash
cd backend
npx drizzle-kit push
```

### 4. Run

```bash
# From the root directory — starts both frontend + backend
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5001`
- **WebSocket:** `ws://localhost:5001/ws/interview`
- **Health Check:** `GET http://localhost:5001/api/health`

---

## 📡 API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `POST` | `/api/auth/register` | Create a new account | No |
| `POST` | `/api/auth/login` | Login & get JWT token | No |
| `GET` | `/api/interviews` | Fetch interview history | Yes |
| `GET` | `/api/interviews/:id` | Get full transcript + feedback | Yes |
| `GET` | `/api/health` | Server health check | No |

---

## 👤 Author

**Siddharth Singh**

- GitHub: [github.com/SIDxSingh](https://github.com/SIDxSingh)
- LinkedIn: [linkedin.com/in/sidd06](https://www.linkedin.com/in/sidd06/)
- Instagram: [instagram.com/sid_sez](https://www.instagram.com/sid_sez/)
