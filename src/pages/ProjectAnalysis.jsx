import React, { useState } from 'react';
import { 
  Folder, 
  File, 
  ChevronRight, 
  ChevronDown, 
  Search, 
  Play,
  HelpCircle,
  Bug,
  Layout,
  FileText
} from 'lucide-react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';

// Recursive Tree Node Component
const TreeNode = ({ node }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (node.type === "file") {
    const sizeKB = (node.size / 1024).toFixed(1);
    return (
      <div className="tree-node" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 0' }}>
        <File size={14} style={{ color: 'var(--text-muted)' }} />
        <span className="tree-node-name" style={{ color: 'var(--text-main)' }}>
          {node.name} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>({sizeKB} KB)</span>
        </span>
      </div>
    );
  }

  return (
    <div className="tree-node">
      <div 
        className="tree-node-header" 
        onClick={() => setIsOpen(!isOpen)}
        style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 0' }}
      >
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <Folder size={14} style={{ color: 'var(--primary)' }} />
        <span className="tree-node-name" style={{ fontWeight: 600 }}>{node.name}</span>
      </div>
      
      {isOpen && node.children && (
        <div style={{ paddingLeft: '12px', borderLeft: '1px solid var(--border-color)', marginLeft: '6px' }}>
          {node.children.map((child, idx) => (
            <TreeNode key={idx} node={child} />
          ))}
        </div>
      )}
    </div>
  );
};

export default function ProjectAnalysis() {
  const [projectPath, setProjectPath] = useState("");
  const [treeData, setTreeData] = useState(null);
  const [isLoadingTree, setIsLoadingTree] = useState(false);
  const [query, setQuery] = useState("");
  const [analysisOutput, setAnalysisOutput] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const API_BASE = "http://localhost:8000/api";

  const handleScan = async () => {
    if (!projectPath.trim()) return;
    setIsLoadingTree(true);
    setTreeData(null);
    setAnalysisOutput("");
    try {
      const res = await axios.post(`${API_BASE}/project/scan`, { path: projectPath });
      setTreeData(res.data);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.detail || "Failed to scan project directory. Ensure path is correct and exists.");
    } finally {
      setIsLoadingTree(false);
    }
  };

  const handleAnalyze = async (presetQuery = null) => {
    const activeQuery = presetQuery || query;
    if (!projectPath.trim() || !activeQuery.trim()) return;

    setIsAnalyzing(true);
    setAnalysisOutput("");
    setQuery("");

    try {
      const res = await axios.post(`${API_BASE}/project/analyze`, {
        path: projectPath,
        query: activeQuery
      });
      setAnalysisOutput(res.data.response);
    } catch (err) {
      console.error(err);
      setAnalysisOutput(`[Analysis Error: ${err.response?.data?.detail || err.message}]`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="project-page">
      <div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '6px' }}>Project Workspace Scanner</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Scan a local codebase, visualize its structure, and run AI analytics.</p>
      </div>

      {/* Directory path search bar */}
      <div className="project-input-bar">
        <input 
          type="text" 
          placeholder="Enter local folder absolute path (e.g. D:\ollama chatbot\backend)" 
          className="project-input-path"
          value={projectPath}
          onChange={(e) => setProjectPath(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleScan()}
        />
        <button 
          className="sandbox-run-btn" 
          style={{ borderRadius: '8px' }}
          onClick={handleScan}
          disabled={isLoadingTree}
        >
          {isLoadingTree ? "Scanning..." : "Scan Project"}
        </button>
      </div>

      <div className="project-workspace">
        {/* Structure tree view */}
        <div className="tree-panel glass-panel">
          <div className="sandbox-header">
            <span className="sandbox-title">Codebase Tree Hierarchy</span>
          </div>
          <div className="tree-container">
            {isLoadingTree && (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '40px' }}>
                Reading workspace folder tree...
              </div>
            )}
            {!treeData && !isLoadingTree && (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '40px', padding: '0 20px' }}>
                Type an absolute workspace directory path above to scan directories.
              </div>
            )}
            {treeData && <TreeNode node={treeData} />}
          </div>
        </div>

        {/* Analytics output box */}
        <div className="analysis-panel glass-panel">
          <div className="sandbox-header">
            <span className="sandbox-title">AI Project Analytics</span>
          </div>
          
          <div className="analysis-history">
            {/* Context presets */}
            {treeData && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                <button className="project-action-btn" onClick={() => handleAnalyze("Explain this project structure and purpose")} disabled={isAnalyzing}>
                  <Layout size={12} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                  Explain Structure
                </button>
                <button className="project-action-btn" onClick={() => handleAnalyze("Identify any potential bugs or syntax concerns in the project files")} disabled={isAnalyzing}>
                  <Bug size={12} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                  Detect Project Bugs
                </button>
                <button className="project-action-btn" onClick={() => handleAnalyze("Suggest security, layout, and efficiency optimizations for these files")} disabled={isAnalyzing}>
                  <Play size={12} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                  Suggest Optimizations
                </button>
                <button className="project-action-btn" onClick={() => handleAnalyze("Write a professional README.md code documentation for this project based on its code")} disabled={isAnalyzing}>
                  <FileText size={12} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                  Generate README
                </button>
              </div>
            )}

            {isAnalyzing && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', color: 'var(--text-muted)', fontSize: '0.9rem', alignItems: 'center', marginTop: '40px' }}>
                <div className="typing-indicator">
                  <div className="typing-dot"></div>
                  <div className="typing-dot"></div>
                  <div className="typing-dot"></div>
                </div>
                <span>Analyzing codebase context...</span>
              </div>
            )}

            {!analysisOutput && !isAnalyzing && (
              <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', maxW: '400px', padding: '40px' }}>
                <HelpCircle size={32} style={{ margin: '0 auto 12px', opacity: 0.5, color: 'var(--primary)' }} />
                Scan a path and select a preset analysis action above or ask a custom question regarding files below.
              </div>
            )}

            {analysisOutput && (
              <div style={{ fontSize: '0.95rem', lineHeight: '1.6', overflowY: 'auto' }}>
                <ReactMarkdown>{analysisOutput}</ReactMarkdown>
              </div>
            )}
          </div>

          <div className="analysis-chat-input">
            <input 
              type="text" 
              placeholder={treeData ? "Ask questions about this project..." : "Please scan a project folder first..."}
              className="project-input-path"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={!treeData || isAnalyzing}
              onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
            />
            <button 
              className="sandbox-run-btn"
              style={{ borderRadius: '8px' }}
              onClick={() => handleAnalyze()}
              disabled={!treeData || isAnalyzing || !query.trim()}
            >
              Ask AI
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
