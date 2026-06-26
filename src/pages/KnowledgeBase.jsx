import React, { useState, useEffect, useRef } from 'react';
import { Upload, Trash2, FileText, Database, Search, CheckCircle } from 'lucide-react';
import axios from 'axios';

export default function KnowledgeBase() {
  const [documents, setDocuments] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const fileInputRef = useRef(null);

  const API_BASE = "http://localhost:8000/api/rag";

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      const res = await axios.get(`${API_BASE}/documents`);
      setDocuments(res.data);
    } catch (err) {
      console.error("Error fetching RAG documents:", err);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      uploadFile(files[0]);
    }
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      uploadFile(files[0]);
    }
  };

  const uploadFile = async (file) => {
    setIsUploading(true);
    setUploadStatus(`Reading and uploading ${file.name}...`);
    
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post(`${API_BASE}/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      setUploadStatus(res.data.message);
      fetchDocuments();
    } catch (err) {
      console.error("RAG upload error:", err);
      setUploadStatus(`Upload failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (filename) => {
    if (!confirm(`Are you sure you want to delete all chunks for '${filename}'?`)) return;
    try {
      await axios.delete(`${API_BASE}/documents/${filename}`);
      fetchDocuments();
    } catch (err) {
      console.error("RAG delete error:", err);
    }
  };

  // Filter list
  const filteredDocs = documents.filter(doc => 
    doc.filename.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="knowledge-page">
      <div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '6px' }}>RAG Knowledge Base</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Index PDFs, text files, and code guides into the local vector DB to query during chat.</p>
      </div>

      {/* Upload area */}
      <div 
        className="upload-dropzone glass-panel"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input 
          type="file" 
          style={{ display: 'none' }} 
          ref={fileInputRef} 
          onChange={handleFileSelect}
          accept=".pdf,.txt,.md,.py,.java,.js,.jsx,.ts,.tsx,.sql"
        />
        <Upload size={36} className="upload-icon" />
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Drag & Drop Files here or Click to Browse</h3>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Supports PDF, markdown, plain text, and code syntax scripts (max 15MB)</p>
        
        {uploadStatus && (
          <div style={{
            marginTop: '12px',
            padding: '8px 16px',
            borderRadius: '6px',
            backgroundColor: 'var(--bg-input)',
            fontSize: '0.85rem',
            color: uploadStatus.includes("failed") ? 'var(--accent-error)' : 'var(--accent-success)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            {uploadStatus.includes("Successfully") ? <CheckCircle size={14} /> : null}
            <span>{uploadStatus}</span>
          </div>
        )}
      </div>

      {/* Database document index list */}
      <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div className="sandbox-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <span className="sandbox-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Database size={16} style={{ color: 'var(--primary)' }} />
            Indexed Library ({documents.length} Files)
          </span>

          <div style={{ position: 'relative', width: '220px' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              type="text" 
              placeholder="Search indexed files..."
              className="search-input"
              style={{ fontSize: '0.75rem', padding: '6px 10px 6px 30px' }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px 16px' }}>
          {filteredDocs.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '60px' }}>
              No indexed documents available. Upload documents above to begin embedding.
            </div>
          ) : (
            <table className="docs-table">
              <thead>
                <tr>
                  <th>Filename</th>
                  <th>Total Text Size</th>
                  <th>Vector Chunks</th>
                  <th>Created Date</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc, idx) => (
                  <tr key={idx}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <FileText size={16} style={{ color: 'var(--primary-hover)' }} />
                        <span style={{ fontWeight: 500 }}>{doc.filename}</span>
                      </div>
                    </td>
                    <td>{(doc.total_size / 1024).toFixed(2)} KB</td>
                    <td>
                      <span style={{
                        padding: '2px 8px',
                        backgroundColor: 'var(--primary-glow)',
                        color: 'var(--primary-hover)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        borderRadius: '12px'
                      }}>
                        {doc.chunks_count} chunks
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>
                      {new Date(doc.created_at).toLocaleDateString()}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button 
                        className="history-action-btn delete-btn"
                        onClick={() => handleDelete(doc.filename)}
                        title="Delete document vector chunks"
                        style={{ display: 'inline-flex' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
