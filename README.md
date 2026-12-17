# AURELLE — AI Fashion Intelligence

A luxury fashion technology platform built with **React + Vite + Tailwind CSS** on the frontend and **Python FastAPI + WebSockets + SQLite + Scikit-learn** on the backend.

## Implemented Capabilities
- **Role-Based Authentication & Admin Portal (`/admin/login`, `/admin`)**:
  - Bcrypt password hashing, JWT tokens with session expiration, and `admin` / `user` role enforcement on both frontend and backend.
  - Seeded administrator account configured via environment variables (`backend/.env`), with a mandatory reminder and UI flow to rotate away from the development demo password before production.
- **Admin Dashboard (`/admin`)**:
  - Real-time SQLite database metrics (registered users, products, recommendations, chatbot conversations, active support tickets, likes & wishlist activity — no revenue).
  - Full product CRUD, category/color/style/occasion attribute management, user search & activation toggle, user preference inspection, product popularity, recommendation logs, chatbot monitoring & escalation, and real-time WebSocket support desk.
- **Domain-Restricted AI Style Assistant (`/assistant` & Floating Widget)**:
  - Strictly answers AURELLE fashion discovery, category/filter, preference, wishlist, capsule wardrobe, budget outfit, and app troubleshooting queries.
  - Grounded in live SQLite product & preference data with OpenAI-compatible LLM support (`LLM_API_KEY`) and deterministic keyword fallback.
  - Persistent conversation history, clear conversation controls, and one-click transfer to human support.
- **Real-Time Customer Support (`/support`)**:
  - Authenticated FastAPI WebSockets (`/api/ws/support`) with live admin online presence, typing indicators, timestamps, delivery/read receipts, automatic reconnection, and SQLite persistence.

---

## Installation & Execution

### 1. Backend Setup (FastAPI + SQLite + WebSockets)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python -m database.seed
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Run automated API & WebSocket tests:
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### 2. Frontend Setup (React + Vite + Tailwind CSS)
Requires **Node.js 18+ LTS** and **npm 9+**:
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Production build:
```powershell
cd frontend
npm run build
```

---

## Development Admin Credentials
Configured in `backend/.env` (never stored in frontend code; rotate before production deployment):
- **Portal**: `/admin/login`
- **Email**: `admin@aurelle.com`
- **Password**: `Aurelle@Admin2026!`
