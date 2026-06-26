from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import os
import json
from groq import Groq
client = Groq()

router = APIRouter(prefix="/api/project", tags=["Project Analysis"])

EXCLUDE_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv", "env", "dist", "build", ".gemini", ".idea", ".vscode", "artifacts", "node_modules"}
EXCLUDE_FILES = {"package-lock.json", "yarn.lock", "chatbot.db"}
SUPPORTED_EXTS = {".py", ".java", ".js", ".jsx", ".ts", ".tsx", ".sql", ".txt", ".md", ".json", ".html", ".css", "dockerfile"}

class ScanRequest(BaseModel):
    path: str

class AnalyzeRequest(BaseModel):
    path: str
    query: str

def build_tree(path: str, max_depth: int = 4, current_depth: int = 0):
    if current_depth > max_depth:
        return {"name": "... (max depth reached)", "type": "directory", "children": []}
    
    try:
        entries = os.scandir(path)
    except Exception as e:
        return {"name": f"Error: {e}", "type": "error", "children": []}
        
    children = []
    dirs = []
    files = []
    
    for entry in entries:
        if entry.is_dir():
            if entry.name not in EXCLUDE_DIRS:
                dirs.append(entry)
        elif entry.is_file():
            if entry.name not in EXCLUDE_FILES:
                ext = os.path.splitext(entry.name)[1].lower()
                if ext in SUPPORTED_EXTS or entry.name.lower() == "dockerfile":
                    files.append(entry)
                    
    dirs.sort(key=lambda e: e.name)
    files.sort(key=lambda e: e.name)
    
    for d in dirs:
        children.append(build_tree(d.path, max_depth, current_depth + 1))
    for f in files:
        try:
            sz = f.stat().st_size
        except Exception:
            sz = 0
        children.append({
            "name": f.name,
            "path": f.path,
            "type": "file",
            "size": sz
        })
        
    return {
        "name": os.path.basename(path) or path,
        "path": path,
        "type": "directory",
        "children": children
    }

@router.post("/scan")
async def scan_project_dir(req: ScanRequest):
    if not os.path.exists(req.path):
        raise HTTPException(status_code=404, detail="Directory path does not exist.")
    if not os.path.isdir(req.path):
        raise HTTPException(status_code=400, detail="Provided path is not a directory.")
        
    tree = build_tree(req.path)
    return tree

def gather_project_context(path: str) -> str:
    # Read files in the project to give the LLM context.
    # We will prioritize key files like README.md, package.json, requirements.txt, main.py, and smaller code files.
    context = ""
    limit_size = 50 * 1024 # 50 KB total context limit to avoid LLM context blowout
    current_size = 0
    
    important_files = []
    other_files = []
    
    for root, dirs, files in os.walk(path):
        # Exclude directories
        dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]
        
        for file in files:
            if file in EXCLUDE_FILES:
                continue
            ext = os.path.splitext(file)[1].lower()
            if ext not in SUPPORTED_EXTS and file.lower() != "dockerfile":
                continue
                
            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, path)
            
            # Prioritize configuration and readme files
            if file.lower() in ("readme.md", "package.json", "requirements.txt", "main.py", "app.js", "app.py", "index.html"):
                important_files.append((full_path, rel_path))
            else:
                other_files.append((full_path, rel_path))
                
    # Combine lists, showing important ones first
    all_files = important_files + other_files
    
    for full_path, rel_path in all_files:
        if current_size > limit_size:
            break
        try:
            # Only read small files (less than 10KB each) to prevent bloating
            sz = os.path.getsize(full_path)
            if sz > 15 * 1024:
                continue
                
            with open(full_path, 'r', encoding='utf-8', errors='replace') as f:
                content = f.read()
                
            if content.strip():
                context += f"\nFile: {rel_path}\n```\n{content}\n```\n"
                current_size += len(content)
        except Exception:
            continue
            
    return context

@router.post("/analyze")
async def analyze_project_files(req: AnalyzeRequest):
    if not os.path.exists(req.path):
        raise HTTPException(status_code=404, detail="Directory path does not exist.")
        
    context = gather_project_context(req.path)
    
    # We will build a prompt injected with the context of project files
    prompt = f"""You are an expert software architect analyzing the local project at path: {req.path}.
Below is a selection of files and folders from this project:

{context}

Based on this code structure and project context, please answer the user's query:
"{req.query}"
"""
    try:
        # Get active model from database
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT value FROM settings WHERE key = 'model'")
        row = cursor.fetchone()
        model = row['value'] if row else 'llama-3.3-70b-versatile'
        
        cursor.execute("SELECT value FROM settings WHERE key = 'temperature'")
        row = cursor.fetchone()
        temp = float(row['value']) if row else 0.7
        conn.close()
        
        response = client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": prompt}],
            temperature=temp
        )
        return {"response": response.choices[0].message.content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Groq generation failed: {e}")
