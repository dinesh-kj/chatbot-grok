from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from groq import Groq
client = Groq()
from ..database import (
    get_settings, 
    update_setting, 
    get_memories, 
    add_memory, 
    delete_memory
)

router = APIRouter(prefix="/api/settings", tags=["Settings"])

class SettingsUpdateRequest(BaseModel):
    model: str | None = None
    temperature: float | None = None
    system_prompt: str | None = None
    theme: str | None = None

class MemoryCreateRequest(BaseModel):
    key: str
    value: str

@router.get("")
async def get_all_settings():
    try:
        return get_settings()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("")
async def update_settings(req: SettingsUpdateRequest):
    try:
        if req.model is not None:
            update_setting('model', req.model)
        if req.temperature is not None:
            update_setting('temperature', req.temperature)
        if req.system_prompt is not None:
            update_setting('system_prompt', req.system_prompt)
        if req.theme is not None:
            update_setting('theme', req.theme)
        return {"message": "Settings updated successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/models")
async def list_groq_models():
    try:
        models_data = client.models.list()
        allowed_models = [
            "llama-3.3-70b-versatile",
            "llama-3.1-8b-instant",
            "llama-3.1-70b-versatile",
            "llama3-8b-8192",
            "llama3-70b-8192",
            "mixtral-8x7b-32768",
            "gemma2-9b-it",
            "deepseek-r1-distill-llama-70b"
        ]
        models = [m.id for m in models_data.data if m.id in allowed_models]
        if not models:
            models = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "deepseek-r1-distill-llama-70b"]
        return {"models": models}
    except Exception as e:
        return {"models": ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "deepseek-r1-distill-llama-70b"], "warning": f"Groq connection error: {e}"}

@router.get("/memory")
async def list_memories():
    try:
        return get_memories()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/memory")
async def create_memory(req: MemoryCreateRequest):
    try:
        add_memory(req.key, req.value)
        return {"message": "Memory saved."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/memory/{memory_id}")
async def remove_memory(memory_id: int):
    try:
        delete_memory(memory_id)
        return {"message": "Memory deleted."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
