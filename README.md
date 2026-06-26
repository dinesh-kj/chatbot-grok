# Local AI Coding Assistant (Ollama + Qwen2.5-Coder)

A full-stack, local-first AI Coding Assistant. This application coordinates a React frontend with a FastAPI backend to offer code generation, optimization, bug discovery, error stack trace analysis, interactive learning roadmap building, and interview preparations—completely private and running locally on your hardware.

---

## Key Features

1. **AI Chat Console**: 16 dedicated developer modes (General Chat, Code Gen, Optimizer, DSA Solver, Regex Builder, Git Assistant, etc.).
2. **Streaming Interface**: Dynamic streaming responses using Server-Sent Events (SSE).
3. **Speech to Text**: Client-side audio transcription via browser-native **Web Speech API** displaying responsive wave animations.
4. **Code Execution Sandbox**: Run python scripts locally inside secure subprocess limits with full input/output controls and 5s watchdog timeouts.
5. **RAG Knowledge Base**: Upload PDFs, markdown, text, or source scripts. Documents are chunked, embedded via Ollama's `nomic-embed-text` model, stored in SQLite, and searched in real-time via cosine similarity.
6. **Project Workspace Analyzer**: Input local directory absolute paths to build recursive directory trees, review layout folders, and scan workspace files for AI summaries and bug assessments.
7. **Memory System**: Persistent user preference records (e.g. favorite languages or frameworks) automatically injected into system prompts.
8. **History Management**: Dynamic history sidebar supporting session searching, editing/renaming conversation titles, and session purging.
9. **Premium Dark/Light Aesthetic**: Glassmorphism grids, Outfit and JetBrains Mono type designs, customized scrollbars, and fluid layout animations.

---

## Project Structure

```
d:\ollama chatbot/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── __init__.py
│   │   │   ├── chat.py          # Handles Ollama streaming, 16 mode prompts & RAG/Memory
│   │   │   ├── history.py       # Conversation history CRUD
│   │   │   ├── files.py         # Handles file uploads
│   │   │   ├── project.py       # Codebase directory structural tree scanner
│   │   │   ├── rag.py           # Document parser, nomic-embeddings, cosine search
│   │   │   ├── sandbox.py       # Python code local executor
│   │   │   └── settings.py      # Config parameters & Memory settings
│   │   ├── __init__.py
│   │   ├── database.py          # SQLite database schema, defaults & helper methods
│   │   └── main.py              # FastAPI app routing entrypoint
│   ├── requirements.txt         # Backend Python packages
│   └── test_app.py              # Backend database, RAG & chunking unit tests
├── src/
│   ├── assets/                  # Icons/logo assets
│   ├── components/
│   │   ├── ChatWindow.jsx       # Stream renderer, markdown highlight, download tools
│   │   ├── Sidebar.jsx          # History lists, searches, nav controls
│   │   └── VoiceRecorder.jsx    # Real-time SpeechRecognition browser transcription
│   ├── pages/
│   │   ├── KnowledgeBase.jsx    # RAG drag-and-drop indexer
│   │   ├── ProjectAnalysis.jsx  # Codebase structure scanner & chat
│   │   ├── Sandbox.jsx          # Python code console
│   │   └── Settings.jsx         # Settings manager & Memory CRUD list
│   ├── App.css                  # Cleared styling
│   ├── App.jsx                  # Main workspace router
│   ├── index.css                # CSS Variables, glassmorphic layouts & animations
│   └── main.jsx                 # Vite entrypoint
├── index.html                   # HTML header and fonts integrations
├── package.json                 # Frontend Node requirements
└── vite.config.js               # Vite configurations
```

---

## Prerequisites

1. **Ollama Installed & Running**: Ensure Ollama is active on your machine.
2. **Qwen2.5-Coder model**: Pull the default 7B parameters model:
   ```bash
   ollama pull qwen2.5-coder:7b
   ```
3. **Nomic Embeddings model**: Used to index RAG knowledge files. The backend will automatically try to pull this if not found on your machine. If you prefer to download it manually:
   ```bash
   ollama pull nomic-embed-text
   ```

---

## Installation & Setup

### 1. Python Backend setup
From the `backend` folder, install required packages:
```bash
pip install -r backend/requirements.txt
```

### 2. Node Frontend setup
From the project root folder, install Javascript dependencies:
```bash
npm install
```

---

## How to Run

### Start the Python Backend
Run uvicorn in the backend folder pointing to our main FastAPI entrypoint:
```bash
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```
The FastAPI swagger docs will be viewable at: [http://localhost:8000/docs](http://localhost:8000/docs).

### Start the React Frontend
Run Vite dev server in the project root:
```bash
npm run dev
```
Open your browser and navigate to the local address returned (typically [http://localhost:5173](http://localhost:5173)).

---

## Development Verification
We have bundled core unit tests for database initializations, markdown text segmentation, and embedding similarity logic. Run tests with:
```bash
python backend/test_app.py
```
