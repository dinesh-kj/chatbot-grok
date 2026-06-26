from fastapi import APIRouter, UploadFile, File, HTTPException
from pydantic import BaseModel
import math
import re
from collections import Counter
import json
import io
from datetime import datetime
from pypdf import PdfReader
from ..database import get_db_connection

router = APIRouter(prefix="/api/rag", tags=["RAG"])

def get_embedding(text: str) -> list[float]:
    # Dummy embedding for DB compatibility; retrieval uses dynamic TF-IDF ranker on the fly.
    return [0.0] * 384

def cosine_similarity(v1, v2):
    if not v1 or not v2:
        return 0.0
    dot = sum(a*b for a, b in zip(v1, v2))
    norm_a = sum(a*a for a in v1) ** 0.5
    norm_b = sum(b*b for b in v2) ** 0.5
    if not norm_a or not norm_b:
        return 0.0
    return dot / (norm_a * norm_b)

def extract_text(file_bytes: bytes, filename: str) -> str:
    ext = filename.split(".")[-1].lower()
    if ext == "pdf":
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            text = ""
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
            return text
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Could not parse PDF: {e}")
    else:
        # Standard text/code file decoder
        try:
            return file_bytes.decode("utf-8")
        except UnicodeDecodeError:
            try:
                return file_bytes.decode("latin-1")
            except Exception:
                raise HTTPException(status_code=400, detail="Could not decode file content as text.")

def chunk_text(text: str, chunk_size: int = 1000, overlap: int = 200) -> list[str]:
    words = text.split()
    chunks = []
    # If text is too short, return as single chunk
    if len(text) <= chunk_size:
        return [text]
        
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return chunks

@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    filename = file.filename
    content_bytes = await file.read()
    
    # Extract text from file
    text_content = extract_text(content_bytes, filename)
    if not text_content.strip():
        raise HTTPException(status_code=400, detail="File is empty or contains no text.")
        
    # Split text into chunks to maintain high semantic search precision
    chunks = chunk_text(text_content, chunk_size=1200, overlap=250)
    
    conn = get_db_connection()
    cursor = conn.cursor()
    now = datetime.now().isoformat()
    
    try:
        for chunk in chunks:
            if not chunk.strip():
                continue
            embedding = get_embedding(chunk)
            embedding_json = json.dumps(embedding)
            
            cursor.execute(
                "INSERT INTO documents (filename, content, embeddings, created_at) VALUES (?, ?, ?, ?)",
                (filename, chunk, embedding_json, now)
            )
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=f"Database insertion failed: {e}")
    finally:
        conn.close()
        
    return {"message": f"Successfully parsed and indexed {filename} ({len(chunks)} chunks)."}

@router.get("/documents")
async def list_documents():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, filename, created_at, length(content) as size FROM documents ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    
    # Group chunks by filename
    files_dict = {}
    for row in rows:
        fn = row['filename']
        if fn not in files_dict:
            files_dict[fn] = {
                "filename": fn,
                "created_at": row['created_at'],
                "chunks_count": 0,
                "total_size": 0,
                "ids": []
            }
        files_dict[fn]["chunks_count"] += 1
        files_dict[fn]["total_size"] += row['size']
        files_dict[fn]["ids"].append(row['id'])
        
    return list(files_dict.values())

@router.delete("/documents/{filename}")
async def delete_document(filename: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM documents WHERE filename = ?", (filename,))
    conn.commit()
    conn.close()
    return {"message": f"Deleted document '{filename}' and all its vector chunks."}

def tokenize(text: str) -> list[str]:
    return re.findall(r'[a-zA-Z0-9_]+', text.lower())

def retrieve_relevant_context(query: str, top_k: int = 3) -> str:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT filename, content FROM documents")
    rows = cursor.fetchall()
    conn.close()
    
    if not rows:
        return ""
        
    documents = [row['content'] for row in rows]
    num_docs = len(documents)
    
    # Tokenize all documents
    tokenized_docs = [tokenize(doc) for doc in documents]
    
    # Calculate document frequency (DF) for each unique term
    dfs = Counter()
    for doc_tokens in tokenized_docs:
        unique_tokens = set(doc_tokens)
        for token in unique_tokens:
            dfs[token] += 1
            
    # Calculate inverse document frequency (IDF)
    idfs = {}
    for term, df in dfs.items():
        idfs[term] = math.log((1 + num_docs) / (1 + df)) + 1
        
    # Represent documents as TF-IDF vectors (dicts)
    doc_vectors = []
    for doc_tokens in tokenized_docs:
        tfs = Counter(doc_tokens)
        vector = {}
        length_sq = 0.0
        for term, tf in tfs.items():
            tfidf = tf * idfs[term]
            vector[term] = tfidf
            length_sq += tfidf ** 2
        norm = math.sqrt(length_sq)
        if norm > 0:
            for term in vector:
                vector[term] /= norm
        doc_vectors.append((vector, norm))
        
    # Tokenize query and represent as TF-IDF vector
    query_tokens = tokenize(query)
    query_tfs = Counter(query_tokens)
    query_vector = {}
    query_len_sq = 0.0
    for term, tf in query_tfs.items():
        if term in idfs:
            tfidf = tf * idfs[term]
            query_vector[term] = tfidf
            query_len_sq += tfidf ** 2
    query_norm = math.sqrt(query_len_sq)
    if query_norm > 0:
        for term in query_vector:
            query_vector[term] /= query_norm
            
    # Calculate cosine similarity (dot product of normalized sparse vectors)
    scored_chunks = []
    for idx, row in enumerate(rows):
        doc_vec, doc_norm = doc_vectors[idx]
        if doc_norm == 0 or query_norm == 0:
            sim = 0.0
        else:
            sim = sum(query_vector[term] * doc_vec.get(term, 0.0) for term in query_vector)
        scored_chunks.append((sim, row['filename'], row['content']))
        
    # Sort by similarity descending
    scored_chunks.sort(key=lambda x: x[0], reverse=True)
    
    # Filter top matches above a threshold
    top_matches = [chunk for score, fn, chunk in scored_chunks[:top_k] if score > 0.02]
    
    if not top_matches:
        return ""
        
    context_str = "\n\n--- RAG Knowledge Context ---\n"
    for i, chunk in enumerate(top_matches):
        context_str += f"[Context {i+1}]:\n{chunk}\n\n"
    context_str += "-----------------------------\n"
    return context_str
