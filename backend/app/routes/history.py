from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from ..database import (
    get_conversations, 
    get_conversation_messages, 
    create_conversation, 
    update_conversation_title, 
    delete_conversation
)

router = APIRouter(prefix="/api/history", tags=["History"])

class ConversationCreateRequest(BaseModel):
    title: str = "New Chat"

class TitleUpdateRequest(BaseModel):
    title: str

@router.get("")
async def fetch_conversations(search: str = ""):
    try:
        return get_conversations(search)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("")
async def start_new_conversation(req: ConversationCreateRequest):
    try:
        convo_id = create_conversation(req.title)
        return {"id": convo_id, "title": req.title}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{conversation_id}")
async def fetch_conversation_messages(conversation_id: str):
    try:
        messages = get_conversation_messages(conversation_id)
        return messages
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/{conversation_id}/title")
async def edit_conversation_title(conversation_id: str, req: TitleUpdateRequest):
    try:
        update_conversation_title(conversation_id, req.title)
        return {"message": "Title updated successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/{conversation_id}")
async def remove_conversation(conversation_id: str):
    try:
        delete_conversation(conversation_id)
        return {"message": "Conversation deleted."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
