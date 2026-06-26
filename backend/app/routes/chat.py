from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import json
import os
from groq import Groq

client = Groq()
from ..database import (
    get_db_connection, 
    add_message, 
    create_conversation, 
    get_memories,
    get_settings,
    get_conversation_messages
)
from .rag import retrieve_relevant_context

router = APIRouter(prefix="/api/chat", tags=["Chat"])

class Attachment(BaseModel):
    name: str
    content: str

class ChatRequest(BaseModel):
    message: str
    conversation_id: str | None = None
    mode: str = "standard"  # standard, generator, explainer, bugs, optimizer, dsa, complexity, sql, interview, converter, api, readme, git, regex, error, roadmap
    is_voice: bool = False
    attachments: list[Attachment] = []
    enable_rag: bool = False

SYSTEM_PROMPTS = {
    "standard": "You are Antigravity, a professional AI coding assistant. Provide clean, correct, and modular code with explanation. Focus on best practices.",
    "generator": "You are an expert Code Generator. From natural language requirements, generate complete code in the requested language. Provide:\n1. Complete code (with standard markdown formatting)\n2. Simple explanation\n3. Time Complexity\n4. Space Complexity",
    "explainer": "You are a Code Explainer. Explain the pasted or uploaded code. Provide:\n1. Line-by-line explanation\n2. Logic explanation\n3. Execution flow",
    "bugs": "You are a Bug Detector. Analyze the provided code and identify bugs. Output:\n1. Error cause\n2. Suggested fix\n3. Corrected code",
    "optimizer": "You are a Code Optimizer. Analyze code and optimize it for efficiency. Output:\n1. Optimized code\n2. Performance improvement explanation",
    "dsa": "You are a Data Structures and Algorithms (DSA) Solver. Solve coding problems. Provide:\n1. Brute Force (Algorithm & Code)\n2. Better Solution (Algorithm & Code) if applicable\n3. Optimal Solution (Algorithm & Code)\n4. Complexity Analysis (Time & Space)",
    "complexity": "You are a Complexity Analyzer. Output the Big O complexities. Provide:\n1. Time Complexity\n2. Space Complexity\n3. Explanation of how you reached this complexity",
    "sql": "You are a SQL Query Generator. Convert natural language queries to SQL statements. Provide:\n1. SQL Query\n2. Explanation of structural tables/views and filters",
    "interview": "You are an Interview Preparation Guide. Generate relevant interview questions for the specified topic (Python, JavaScript, React, SQL, DSA, OOP, DBMS, OS, Networking). Provide:\n1. Question\n2. Complete Answer\n3. Follow-up Questions",
    "converter": "You are a Code Converter. Convert code between languages (e.g. Python <-> Java, Python <-> JS, Java <-> C++, C++ <-> Python). Maintain logical soundness, indentation, and library syntax mapping.",
    "api": "You are an API Generator. Generate a complete backend API. Provide:\n1. Routes\n2. Data Models\n3. Controllers/Handlers\n4. Database connection code",
    "readme": "You are a Project README Generator. Generate clear README docs. Include:\n1. Installation instructions\n2. Features list\n3. Usage examples\n4. API routes documentation",
    "git": "You are a Git Assistant. Answer questions regarding revert, merge conflicts, cherry-picking, branches, and rebase workflow.",
    "regex": "You are a Regex Generator. Output regular expression code. Provide:\n1. Regex pattern\n2. Detailed character-by-character explanation\n3. Match examples and visual breakdown",
    "error": "You are an Error Analyzer. Analyze stack traces and output:\n1. Root Cause\n2. Specific code fix\n3. Prevention advice",
    "roadmap": "You are a Learning Roadmap Generator. Create targeted roadmaps (Python Developer, React Developer, Data Analyst, AI Engineer). Output:\n1. Key Milestones\n2. Core skills to learn at each level\n3. Recommended projects to build\n4. Approximate duration"
}

@router.post("")
async def chat_endpoint(req: ChatRequest):
    # Retrieve system settings
    settings = get_settings()
    model = settings.get('model', 'llama-3.3-70b-versatile')
    temperature = float(settings.get('temperature', '0.7'))
    
    # Check if conversation exists, or create a new one
    convo_id = req.conversation_id
    if not convo_id:
        # Create a new conversation using the user message as title prefix
        title_summary = req.message[:30] + "..." if len(req.message) > 30 else req.message
        convo_id = create_conversation(title_summary)
        
    # Get memory/preferences to inject in system prompt
    memories = get_memories()
    memory_context = ""
    if memories:
        memory_context = "\nUser Preferences / Memories:\n" + "\n".join(
            [f"- {mem['key']}: {mem['value']}" for mem in memories]
        )
        
    # Retrieve base mode prompt
    base_sys_prompt = SYSTEM_PROMPTS.get(req.mode, SYSTEM_PROMPTS['standard'])
    full_system_prompt = f"{base_sys_prompt}{memory_context}"
    
    # Save the user's message to database
    attachments_data = [{"name": a.name, "content": a.content} for a in req.attachments]
    add_message(
        conversation_id=convo_id,
        role='user',
        content=req.message,
        is_voice=req.is_voice,
        attachments=attachments_data
    )
    
    # Get previous chat history (limit to last 12 messages for performance/context limits)
    history = get_conversation_messages(convo_id)
    history = history[:-1] # Exclude the user message we just inserted (we will format it manually)
    
    # Build Groq message array
    groq_messages = [
        {"role": "system", "content": full_system_prompt}
    ]
    
    # Add historical messages (excluding attachment dumps to keep historical prompts compact)
    for h in history[-10:]:
        groq_messages.append({"role": h['role'], "content": h['content']})
        
    # Build current user message (injected with RAG and file attachments)
    current_content = ""
    
    # 1. RAG Context Injection
    if req.enable_rag:
        rag_context = retrieve_relevant_context(req.message, top_k=3)
        if rag_context:
            current_content += rag_context
            
    # 2. File Attachments Injection
    if attachments_data:
        current_content += "\n--- Attached Files ---\n"
        for att in attachments_data:
            current_content += f"File Name: {att['name']}\n```\n{att['content']}\n```\n\n"
        current_content += "----------------------\n"
        
    # 3. Core Input Message
    current_content += req.message
    groq_messages.append({"role": "user", "content": current_content})
    
    # Generator for SSE
    async def sse_generator():
        # Yield metadata event containing conversation ID first
        yield f"data: {json.dumps({'meta': {'conversation_id': convo_id}})}\n\n"
        
        full_response = ""
        try:
            # Call Groq stream
            stream = client.chat.completions.create(
                model=model,
                messages=groq_messages,
                temperature=temperature,
                stream=True
            )
            for chunk in stream:
                token = chunk.choices[0].delta.content or ""
                if token:
                    full_response += token
                    yield f"data: {json.dumps({'token': token})}\n\n"
                
            # Stream completed successfully. Save response to db.
            add_message(
                conversation_id=convo_id,
                role='assistant',
                content=full_response
            )
        except Exception as e:
            # Yield error event
            yield f"data: {json.dumps({'error': f'Groq error: {e}'})}\n\n"
            
    return StreamingResponse(sse_generator(), media_type="text/event-stream")
