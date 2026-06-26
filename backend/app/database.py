import sqlite3
import json
import os
from datetime import datetime
import uuid

# Place db file in the backend root
DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "chatbot.db")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Enable foreign keys
    cursor.execute("PRAGMA foreign_keys = ON;")
    
    # Conversations table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )
    """)
    
    # Messages table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        is_voice INTEGER DEFAULT 0,
        attachments TEXT, -- JSON array of objects: [{name: str, content: str}]
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    )
    """)
    
    # Settings table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )
    """)
    
    # Memory table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS memory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        value TEXT NOT NULL,
        created_at TEXT NOT NULL
    )
    """)
    
    # Documents table for RAG
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        content TEXT NOT NULL,
        embeddings TEXT, -- Serialized JSON array of floats
        created_at TEXT NOT NULL
    )
    """)
    
    # Initialize default settings
    default_settings = [
        ('model', 'llama-3.3-70b-versatile'),
        ('temperature', '0.7'),
        ('system_prompt', 'You are Antigravity, a professional AI coding assistant. Provide clean, correct, and modular code with explanation. Focus on best practices.'),
        ('theme', 'dark')
    ]
    for key, val in default_settings:
        cursor.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (key, val))
        
    # Reset model to llama-3.3-70b-versatile if the user has an old model configured (Ollama/Qwen)
    cursor.execute("SELECT value FROM settings WHERE key = 'model'")
    row = cursor.fetchone()
    if row:
        current_model = row['value']
        if any(x in current_model.lower() for x in ["qwen", "coder", "ollama", "nomic"]):
            cursor.execute("UPDATE settings SET value = 'llama-3.3-70b-versatile' WHERE key = 'model'")
        
    conn.commit()
    conn.close()

# Helper DB interactions

def get_settings():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT key, value FROM settings")
    rows = cursor.fetchall()
    conn.close()
    return {row['key']: row['value'] for row in rows}

def update_setting(key: str, value: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, str(value)))
    conn.commit()
    conn.close()

def create_conversation(title: str = "New Chat") -> str:
    conn = get_db_connection()
    cursor = conn.cursor()
    conversation_id = str(uuid.uuid4())
    now = datetime.now().isoformat()
    cursor.execute(
        "INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
        (conversation_id, title, now, now)
    )
    conn.commit()
    conn.close()
    return conversation_id

def get_conversations(search: str = ""):
    conn = get_db_connection()
    cursor = conn.cursor()
    if search:
        cursor.execute(
            "SELECT * FROM conversations WHERE title LIKE ? ORDER BY updated_at DESC",
            (f"%{search}%",)
        )
    else:
        cursor.execute("SELECT * FROM conversations ORDER BY updated_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_conversation_messages(conversation_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM messages WHERE conversation_id = ? ORDER BY id ASC",
        (conversation_id,)
    )
    rows = cursor.fetchall()
    conn.close()
    messages = []
    for row in rows:
        m = dict(row)
        if m['attachments']:
            m['attachments'] = json.loads(m['attachments'])
        else:
            m['attachments'] = []
        messages.append(m)
    return messages

def add_message(conversation_id: str, role: str, content: str, is_voice: bool = False, attachments: list = None) -> int:
    conn = get_db_connection()
    cursor = conn.cursor()
    now = datetime.now().isoformat()
    attachments_json = json.dumps(attachments) if attachments else None
    
    cursor.execute(
        "INSERT INTO messages (conversation_id, role, content, created_at, is_voice, attachments) VALUES (?, ?, ?, ?, ?, ?)",
        (conversation_id, role, content, now, 1 if is_voice else 0, attachments_json)
    )
    message_id = cursor.lastrowid
    
    # Update conversation's updated_at timestamp
    cursor.execute(
        "UPDATE conversations SET updated_at = ? WHERE id = ?",
        (now, conversation_id)
    )
    
    conn.commit()
    conn.close()
    return message_id

def update_conversation_title(conversation_id: str, title: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE conversations SET title = ? WHERE id = ?",
        (title, conversation_id)
    )
    conn.commit()
    conn.close()

def delete_conversation(conversation_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    # Foreign key cascade handles deleting messages
    cursor.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))
    conn.commit()
    conn.close()

def get_memories():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM memory ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def add_memory(key: str, value: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    now = datetime.now().isoformat()
    cursor.execute(
        "INSERT OR REPLACE INTO memory (key, value, created_at) VALUES (?, ?, ?)",
        (key, value, now)
    )
    conn.commit()
    conn.close()

def delete_memory(memory_id: int):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM memory WHERE id = ?", (memory_id,))
    conn.commit()
    conn.close()
