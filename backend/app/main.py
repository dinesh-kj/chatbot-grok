import os

# Custom lightweight .env loader
def load_dotenv():
    backend_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    env_path = os.path.join(backend_root, ".env")
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#"):
                    parts = line.split("=", 1)
                    if len(parts) == 2:
                        key = parts[0].strip()
                        val = parts[1].strip()
                        if (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'")):
                            val = val[1:-1]
                        os.environ[key] = val

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import init_db
from .routes import chat, history, settings, rag, sandbox, project

app = FastAPI(
    title="Ollama AI Coding Assistant",
    description="Local full-stack Coding Assistant using FastAPI, React, and Qwen2.5-Coder.",
    version="1.0.0"
)

# Set up CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In local development, allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize database on startup
@app.on_event("startup")
def startup_event():
    init_db()

# Include routes
app.include_router(chat.router)
app.include_router(history.router)
app.include_router(settings.router)
app.include_router(rag.router)
app.include_router(sandbox.router)
app.include_router(project.router)

@app.get("/")
async def root():
    return {
        "status": "online",
        "message": "AI Coding Assistant Backend is running.",
        "docs": "/docs"
    }
