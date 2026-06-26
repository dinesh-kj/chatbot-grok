import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import ProjectAnalysis from './pages/ProjectAnalysis';
import KnowledgeBase from './pages/KnowledgeBase';
import Sandbox from './pages/Sandbox';
import Settings from './pages/Settings';
import { Database, Sun, Moon } from 'lucide-react';
import axios from 'axios';

export default function App() {
  const [currentTab, setCurrentTab] = useState("chat");
  const [activeChatId, setActiveChatId] = useState(null);
  const [activeModel, setActiveModel] = useState("llama-3.3-70b-versatile");
  const [enableRag, setEnableRag] = useState(false);
  const [activeTheme, setActiveTheme] = useState("dark");
  const [chatsReloadTrigger, setChatsReloadTrigger] = useState(0);

  const API_BASE = "http://localhost:8000/api";

  // Sync settings and theme on load
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const res = await axios.get(`${API_BASE}/settings`);
      const data = res.data;
      if (data.model) setActiveModel(data.model);
      if (data.theme) {
        setActiveTheme(data.theme);
        document.documentElement.setAttribute('data-theme', data.theme);
      }
    } catch (err) {
      console.error("Error loading system settings:", err);
    }
  };

  const triggerChatReload = () => {
    setChatsReloadTrigger(prev => prev + 1);
  };

  const toggleTheme = () => {
    const nextTheme = activeTheme === 'dark' ? 'light' : 'dark';
    setActiveTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    
    // Save theme to DB
    axios.post(`${API_BASE}/settings`, { theme: nextTheme }).catch(err => {
      console.error("Error saving theme setting:", err);
    });
  };

  // Helper to retrieve tab header titles
  const getTabHeader = () => {
    switch (currentTab) {
      case "project": return { title: "Project Scanner", sub: "Analyze project layout" };
      case "knowledge": return { title: "Knowledge Library", sub: "Index retrieval assets" };
      case "sandbox": return { title: "Python Sandbox", sub: "Safe interpreter console" };
      case "settings": return { title: "Configurations", sub: "System profiles & memory" };
      default: return { title: "AI Chat Console", sub: "Local inference workspace" };
    }
  };

  const headerDetails = getTabHeader();

  return (
    <div className="app-container">
      {/* Sidebar Navigation & Histories */}
      <Sidebar 
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        activeChatId={activeChatId}
        setActiveChatId={setActiveChatId}
        activeModel={activeModel}
        triggerChatReload={triggerChatReload}
        chatsReloadTrigger={chatsReloadTrigger}
      />

      {/* Main Workspace Frame */}
      <main className="main-content">
        {/* Global Dashboard Header */}
        <header className="top-header">
          <div className="header-title-container">
            <h1 className="header-title">{headerDetails.title}</h1>
            <span className="header-subtitle">{headerDetails.sub}</span>
          </div>

          <div className="header-controls">
            {/* Dark / Light Toggle */}
            <button 
              className="control-btn"
              onClick={toggleTheme}
              title={activeTheme === 'dark' ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {activeTheme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </header>

        {/* View Router */}
        {currentTab === "chat" && (
          <ChatWindow 
            activeChatId={activeChatId}
            setActiveChatId={setActiveChatId}
            enableRag={enableRag}
            triggerChatReload={triggerChatReload}
          />
        )}
        {currentTab === "project" && <ProjectAnalysis />}
        {currentTab === "knowledge" && <KnowledgeBase />}
        {currentTab === "sandbox" && <Sandbox />}
        {currentTab === "settings" && (
          <Settings 
            onModelChange={setActiveModel}
            activeTheme={activeTheme}
            setActiveTheme={setActiveTheme}
          />
        )}
      </main>
    </div>
  );
}
