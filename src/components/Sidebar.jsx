import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  FolderGit2, 
  BookOpen, 
  Terminal, 
  Settings, 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  Check, 
  X,
  Cpu 
} from 'lucide-react';
import axios from 'axios';

export default function Sidebar({ 
  currentTab, 
  setCurrentTab, 
  activeChatId, 
  setActiveChatId, 
  activeModel,
  triggerChatReload,
  chatsReloadTrigger
}) {
  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");

  const API_BASE = "http://localhost:8000/api";

  // Fetch histories on mount, search change, or explicit reload triggers
  useEffect(() => {
    fetchConversations();
  }, [search, chatsReloadTrigger]);

  const fetchConversations = async () => {
    try {
      const res = await axios.get(`${API_BASE}/history?search=${search}`);
      setConversations(res.data);
    } catch (err) {
      console.error("Error loading chat histories:", err);
    }
  };

  const handleCreateNewChat = async () => {
    try {
      const res = await axios.post(`${API_BASE}/history`, { title: "New Chat" });
      setActiveChatId(res.data.id);
      setCurrentTab("chat");
      triggerChatReload();
    } catch (err) {
      console.error("Error creating new chat:", err);
    }
  };

  const handleDeleteChat = async (id, e) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this chat session?")) return;
    try {
      await axios.delete(`${API_BASE}/history/${id}`);
      if (activeChatId === id) {
        setActiveChatId(null);
      }
      fetchConversations();
    } catch (err) {
      console.error("Error deleting chat:", err);
    }
  };

  const startEditing = (id, title, e) => {
    e.stopPropagation();
    setEditingId(id);
    setEditTitle(title);
  };

  const saveTitle = async (id, e) => {
    e.stopPropagation();
    if (!editTitle.trim()) return;
    try {
      await axios.post(`${API_BASE}/history/${id}/title`, { title: editTitle });
      setEditingId(null);
      fetchConversations();
    } catch (err) {
      console.error("Error updating title:", err);
    }
  };

  const cancelEditing = (e) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const handleSelectChat = (id) => {
    setActiveChatId(id);
    setCurrentTab("chat");
  };

  return (
    <aside className="sidebar">
      {/* Brand logo */}
      <div className="sidebar-header">
        <div className="logo-icon">
          <Cpu size={22} />
        </div>
        <span className="logo-text">Antigravity Coder</span>
      </div>

      {/* New chat action */}
      <button className="new-chat-btn" onClick={handleCreateNewChat}>
        <Plus size={18} />
        New Chat
      </button>

      {/* Dynamic Search */}
      <div className="search-container">
        <Search size={16} className="search-icon" />
        <input 
          type="text" 
          placeholder="Search conversation..." 
          className="search-input" 
          value={search} 
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* History scroll list */}
      <div className="history-list">
        {conversations.map((chat) => (
          <div 
            key={chat.id}
            className={`history-item ${activeChatId === chat.id && currentTab === "chat" ? 'active' : ''}`}
            onClick={() => handleSelectChat(chat.id)}
          >
            <div className="history-title-wrap">
              <MessageSquare size={16} style={{ flexShrink: 0 }} />
              {editingId === chat.id ? (
                <input 
                  type="text"
                  className="search-input"
                  style={{ padding: '2px 6px', height: 'auto', fontSize: '0.8rem' }}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.key === 'Enter' && saveTitle(chat.id, e)}
                  autoFocus
                />
              ) : (
                <span className="history-title">{chat.title}</span>
              )}
            </div>
            
            <div className="history-actions">
              {editingId === chat.id ? (
                <>
                  <button className="history-action-btn" onClick={(e) => saveTitle(chat.id, e)}>
                    <Check size={12} />
                  </button>
                  <button className="history-action-btn" onClick={cancelEditing}>
                    <X size={12} />
                  </button>
                </>
              ) : (
                <>
                  <button className="history-action-btn" onClick={(e) => startEditing(chat.id, chat.title, e)}>
                    <Edit3 size={12} />
                  </button>
                  <button className="history-action-btn delete-btn" onClick={(e) => handleDeleteChat(chat.id, e)}>
                    <Trash2 size={12} />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
        {conversations.length === 0 && (
          <div style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '20px' }}>
            No chat history found
          </div>
        )}
      </div>

      {/* Pages Bottom Navigation */}
      <nav className="sidebar-footer">
        {/* Model display */}
        <div className="model-badge-container">
          <div className="model-badge-info">
            <span className="model-badge-label">Active Model</span>
            <span className="model-badge-name" title={activeModel}>{activeModel}</span>
          </div>
          <button 
            className="settings-trigger-btn" 
            onClick={() => setCurrentTab("settings")}
            title="System Settings"
          >
            <Settings size={16} />
          </button>
        </div>
      </nav>
    </aside>
  );
}
