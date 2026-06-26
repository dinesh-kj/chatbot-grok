from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import subprocess
import tempfile
import os
import sys

router = APIRouter(prefix="/api/sandbox", tags=["Sandbox"])

class SandboxRunRequest(BaseModel):
    code: str
    input_data: str = ""

@router.post("/run")
async def run_code(req: SandboxRunRequest):
    # Place temporary execution scripts inside workspace scratch folder
    scratch_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 
        "scratch"
    )
    os.makedirs(scratch_dir, exist_ok=True)
    
    # Create scratch temp file
    fd, temp_file_path = tempfile.mkstemp(suffix=".py", dir=scratch_dir)
    
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            f.write(req.code)
            
        # Spawn execution process using active interpreter
        process = subprocess.Popen(
            [sys.executable, temp_file_path],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding='utf-8',
            errors='replace'
        )
        
        try:
            stdout, stderr = process.communicate(input=req.input_data, timeout=5.0)
            return {
                "stdout": stdout,
                "stderr": stderr,
                "exit_code": process.returncode,
                "timeout": False
            }
        except subprocess.TimeoutExpired:
            process.kill()
            stdout, stderr = process.communicate()
            return {
                "stdout": stdout,
                "stderr": stderr + "\n[Execution Error: Timed out after 5.0 seconds]",
                "exit_code": -1,
                "timeout": True
            }
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to execute code in sandbox: {e}")
        
    finally:
        # Guarantee file deletion
        if os.path.exists(temp_file_path):
            try:
                os.remove(temp_file_path)
            except Exception:
                pass
