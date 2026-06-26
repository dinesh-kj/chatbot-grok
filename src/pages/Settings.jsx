import React, { useState, useEffect } from 'react';
import { Save, Plus, Trash2, Shield, Settings2, Sparkles, BookOpen } from 'lucide-react';
import axios from 'axios';

export default function Settings({ onModelChange, activeTheme, setActiveTheme }) {
  const [model, setModel] = useState("llama-3.3-70b-versatile");
  const [temperature, setTemperature] = useState(0.7);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [theme, setTheme] = useState("dark");
  
  const [modelsList, setModelsList] = useState([]);
  const [memories, setMemories] = useState([]);
  const [newMemKey, setNewMemKey] = useState("");
  const [newMemVal, setNewMemVal] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const API_BASE = "http://localhost:8000/api/settings";

  useEffect(() => {
    loadSettings();
    loadModels();
    loadMemories();
  }, []);

  const loadSettings = async () => {
    try {
      const res = await axios.get(API_BASE);
      const data = res.data;
      if (data.model) setModel(data.model);
      if (data.temperature) setTemperature(parseFloat(data.temperature));
      if (data.system_prompt) setSystemPrompt(data.system_prompt);
      if (data.theme) {
        setTheme(data.theme);
        setActiveTheme(data.theme);
        document.documentElement.setAttribute('data-theme', data.theme);
      }
    } catch (err) {
      console.error("Error loading settings:", err);
    }
  };

  const loadModels = async () => {
    try {
      const res = await axios.get(`${API_BASE}/models`);
      setModelsList(res.data.models || []);
    } catch (err) {
      console.error("Error loading Ollama models:", err);
    }
  };

  const loadMemories = async () => {
    try {
      const res = await axios.get(`${API_BASE}/memory`);
      setMemories(res.data || []);
    } catch (err) {
      console.error("Error loading memories:", err);
    }
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      await axios.post(API_BASE, {
        model,
        temperature,
        system_prompt: systemPrompt,
        theme
      });
      
      // Update global states
      onModelChange(model);
      setActiveTheme(theme);
      document.documentElement.setAttribute('data-theme', theme);
      
      alert("Settings saved successfully.");
    } catch (err) {
      console.error("Error saving settings:", err);
      alert("Failed to save settings: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddMemory = async (e) => {
    e.preventDefault();
    if (!newMemKey.trim() || !newMemVal.trim()) return;

    try {
      await axios.post(`${API_BASE}/memory`, {
        key: newMemKey,
        value: newMemVal
      });
      setNewMemKey("");
      setNewMemVal("");
      loadMemories();
    } catch (err) {
      console.error("Error saving memory:", err);
    }
  };

  const handleDeleteMemory = async (id) => {
    try {
      await axios.delete(`${API_BASE}/memory/${id}`);
      loadMemories();
    } catch (err) {
      console.error("Error deleting memory:", err);
    }
  };

  return (
    <div className="settings-page">
      <div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '6px' }}>System Configurations</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Configure local LLM parameters, select inference templates, and manage user memory preferences.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '20px' }}>
        {/* Core preferences form */}
        <div className="settings-section glass-panel">
          <div className="settings-section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings2 size={18} style={{ color: 'var(--primary)' }} />
            Inference Parameters
          </div>

          {/* Model picker */}
          <div className="form-group">
            <label className="form-label">Groq Model Selection</label>
            <select 
              className="form-select"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {modelsList.map((m, idx) => (
                <option key={idx} value={m}>{m}</option>
              ))}
            </select>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Dynamically retrieved from Groq API.
            </span>
          </div>

          {/* Temperature */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label">Inference Temperature</label>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--primary-hover)' }}>{temperature}</span>
            </div>
            <input 
              type="range" 
              min="0.0" 
              max="1.2" 
              step="0.1"
              className="form-range"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              <span>Strict / Deterministic (0.0)</span>
              <span>Creative / Loose (1.2)</span>
            </div>
          </div>

          {/* Theme */}
          <div className="form-group">
            <label className="form-label">UI Aesthetic Theme</label>
            <select
              className="form-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              <option value="dark">Deep Nebula Dark</option>
              <option value="light">Frosted Slate Light</option>
            </select>
          </div>

          {/* System Prompt */}
          <div className="form-group">
            <label className="form-label">Base System Instruction Prompt</label>
            <textarea 
              className="form-text-input"
              rows={4}
              style={{ resize: 'vertical', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />
          </div>

          <button 
            className="sandbox-run-btn"
            style={{ alignSelf: 'flex-end', marginTop: '10px', borderRadius: '8px' }}
            onClick={handleSaveSettings}
            disabled={isSaving}
          >
            <Save size={14} />
            {isSaving ? "Saving Configs..." : "Save Preferences"}
          </button>
        </div>

        {/* Memory slots management */}
        <div className="settings-section glass-panel" style={{ height: 'fit-content' }}>
          <div className="settings-section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={18} style={{ color: 'var(--primary)' }} />
            Memory System (Preferences)
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: '1.4' }}>
            Remember credentials, formatting tastes, or language frameworks. Memories are injected on startup into standard LLM prompts.
          </p>

          <div className="memory-list-container">
            {memories.map((mem) => (
              <div key={mem.id} className="memory-item">
                <div>
                  <span className="memory-key">{mem.key}:</span>{' '}
                  <span style={{ color: 'var(--text-main)' }}>{mem.value}</span>
                </div>
                <button 
                  className="history-action-btn delete-btn"
                  onClick={() => handleDeleteMemory(mem.id)}
                  title="Purge preference"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {memories.length === 0 && (
              <div style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', padding: '20px' }}>
                No active memory preferences saved. Add memory configurations below.
              </div>
            )}
          </div>

          <form onSubmit={handleAddMemory} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input 
                type="text" 
                placeholder="Key (e.g. Lang)"
                className="project-input-path"
                style={{ fontSize: '0.8rem', padding: '8px' }}
                value={newMemKey}
                onChange={(e) => setNewMemKey(e.target.value)}
              />
              <input 
                type="text" 
                placeholder="Value (e.g. Python)"
                className="project-input-path"
                style={{ fontSize: '0.8rem', padding: '8px' }}
                value={newMemVal}
                onChange={(e) => setNewMemVal(e.target.value)}
              />
            </div>
            <button 
              type="submit" 
              className="new-chat-btn"
              style={{ margin: 0, padding: '8px', fontSize: '0.85rem' }}
              disabled={!newMemKey.trim() || !newMemVal.trim()}
            >
              <Plus size={14} />
              Save Preference Memory
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
