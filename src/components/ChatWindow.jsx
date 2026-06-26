import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Paperclip, 
  Download, 
  Copy, 
  Sparkles,
  ArrowRight,
  Code2,
  FileCode,
  Check,
  AlertCircle,
  X
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { tomorrow } from 'react-syntax-highlighter/dist/esm/styles/prism';
import axios from 'axios';
import confetti from 'canvas-confetti';
import VoiceRecorder from './VoiceRecorder';

export default function ChatWindow({ 
  activeChatId, 
  setActiveChatId, 
  enableRag,
  triggerChatReload
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [activeMode, setActiveMode] = useState("standard");
  const [attachments, setAttachments] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const API_BASE = "http://localhost:8000/api";

  // Load chat messages when selected chat changes
  useEffect(() => {
    if (activeChatId) {
      loadMessages();
    } else {
      setMessages([]);
    }
  }, [activeChatId]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamText, isStreaming]);

  const loadMessages = async () => {
    try {
      const res = await axios.get(`${API_BASE}/history/${activeChatId}`);
      setMessages(res.data);
    } catch (err) {
      console.error("Error fetching messages:", err);
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        setAttachments(prev => [...prev, {
          name: file.name,
          content: event.target.result
        }]);
      };
      reader.readAsText(file);
    });
    // Clear input so same file can be uploaded again
    e.target.value = null;
  };

  const handleRemoveAttachment = (index) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSend = async (voiceText = null) => {
    const textToSend = voiceText || input;
    if (!textToSend.trim() && attachments.length === 0) return;

    setInput("");
    setAttachments([]);
    setIsStreaming(true);
    setStreamText("");

    // optimistic user message append
    const userMsg = {
      role: 'user',
      content: textToSend,
      attachments: attachments,
      created_at: new Date().toISOString()
    };
    setMessages(prev => [...prev, userMsg]);

    try {
      const response = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: textToSend,
          conversation_id: activeChatId,
          mode: activeMode,
          is_voice: !!voiceText,
          attachments: attachments,
          enable_rag: enableRag
        })
      });

      if (!response.body) {
        throw new Error("Streaming body not supported in response");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let tempConvoId = activeChatId;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop(); // save incomplete line

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const dataStr = line.slice(6).trim();
            if (!dataStr) continue;

            try {
              const data = JSON.parse(dataStr);
              if (data.meta && data.meta.conversation_id) {
                // First event returns conversation id (especially for new chats)
                if (!activeChatId) {
                  tempConvoId = data.meta.conversation_id;
                  setActiveChatId(tempConvoId);
                  triggerChatReload();
                }
              } else if (data.token) {
                setStreamText(prev => prev + data.token);
              } else if (data.error) {
                setStreamText(prev => prev + `\n[Error: ${data.error}]`);
              }
            } catch (err) {
              // Ignore JSON parse errors for incomplete tags
            }
          }
        }
      }

      // Conclude stream
      setIsStreaming(false);
      // Reload final database persisted messages
      if (tempConvoId) {
        const res = await axios.get(`${API_BASE}/history/${tempConvoId}`);
        setMessages(res.data);
      }
      setStreamText("");

    } catch (err) {
      console.error("Transmission error:", err);
      setIsStreaming(false);
      setStreamText(prev => prev + `\n[Fatal Client Error: Connection lost]`);
    }
  };

  const handleCopyCode = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadMsg = (content, index) => {
    const cleanContent = String(content);
    const blob = new Blob([cleanContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `response_${activeMode}_${index}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSuggestionClick = (suggestion) => {
    setInput(suggestion);
  };

  const renderInputConsole = (isCentered = false) => {
    return (
      <div className={`chat-input-container ${isCentered ? 'centered' : ''}`}>
        <div className="input-console-box">
          {attachments.length > 0 && (
            <div className="attachments-row">
              {attachments.map((att, i) => (
                <div key={i} className="attachment-tag">
                  <FileCode size={14} style={{ color: 'var(--primary)' }} />
                  <span>{att.name}</span>
                  <button className="attachment-tag-remove" onClick={() => handleRemoveAttachment(i)}>
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="input-row">
            {/* Attachment trigger */}
            <input 
              type="file" 
              multiple 
              style={{ display: 'none' }} 
              ref={fileInputRef} 
              onChange={handleFileUpload}
            />
            <button 
              type="button" 
              className="action-icon-btn" 
              onClick={() => fileInputRef.current?.click()}
              title="Attach code file"
            >
              <Paperclip size={18} />
            </button>

            {/* Textarea */}
            <textarea
              className="chat-textarea"
              placeholder="Ask a coding question or enter instructions..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              rows={1}
            />

            {/* Voice microphone */}
            <VoiceRecorder onTranscript={(text) => handleSend(text)} />

            {/* Send */}
            <button 
              type="button" 
              className={`action-icon-btn ${input.trim() || attachments.length > 0 ? 'send-btn-active' : ''}`}
              onClick={() => handleSend()}
              disabled={isStreaming}
              title="Send message"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
        {!isCentered && (
          <div className="input-hint-row" style={{ marginTop: '6px' }}>
            <span>Press Enter to send, Shift+Enter for new line</span>
          </div>
        )}
      </div>
    );
  };

  const showWelcome = messages.length === 0 && !isStreaming;

  return (
    <div className="chat-page">
      {/* Message viewport or Welcome screen */}
      <div className="messages-viewport" style={showWelcome ? { padding: '0 10%', display: 'flex', alignItems: 'center', justifyContent: 'center' } : {}}>
        {showWelcome ? (
          <div className="welcome-container">
            <h1 className="welcome-title">What do you want to know?</h1>
            
            {renderInputConsole(true)}

            <div className="features-grid" style={{ marginTop: '24px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px' }}>
              <button className="feature-card glass-panel" style={{ padding: '8px 16px', borderRadius: '20px', fontSize: '0.85rem', background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-muted)', cursor: 'pointer' }} onClick={() => handleSuggestionClick("Create a binary search function in Python")}>
                💡 Binary Search in Python
              </button>
              <button className="feature-card glass-panel" style={{ padding: '8px 16px', borderRadius: '20px', fontSize: '0.85rem', background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-muted)', cursor: 'pointer' }} onClick={() => handleSuggestionClick("Explain SQL JOIN queries with examples")}>
                🔍 SQL JOIN Queries
              </button>
              <button className="feature-card glass-panel" style={{ padding: '8px 16px', borderRadius: '20px', fontSize: '0.85rem', background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-muted)', cursor: 'pointer' }} onClick={() => handleSuggestionClick("Find bugs in this code: def sum(a,b): return a-b")}>
                🐛 Find Bugs in Code
              </button>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, index) => (
              <div key={index} className={`message-bubble-row ${msg.role === 'user' ? 'user' : 'assistant'}`}>
                {msg.role !== 'user' && <div className="avatar assistant">🤖</div>}
                
                <div className="message-bubble">
                  {/* Handle file attachments rendering inside bubble */}
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="attachments-row" style={{ marginBottom: '12px' }}>
                      {msg.attachments.map((att, i) => (
                        <div key={i} className="attachment-tag">
                          <FileCode size={14} style={{ color: 'var(--primary)' }} />
                          <span>{att.name}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <ReactMarkdown
                    components={{
                      code({ node, inline, className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || '');
                        const codeString = String(children).replace(/\n$/, '');
                        const blockId = `code_${index}_${node?.position?.start?.line || Math.random()}`;
                        return !inline && match ? (
                          <div style={{ position: 'relative', marginTop: '12px', marginBottom: '12px' }}>
                            <div style={{
                              display: 'flex', 
                              justifyContent: 'space-between', 
                              alignItems: 'center',
                              background: '#181824', 
                              padding: '6px 12px', 
                              borderTopLeftRadius: '8px', 
                              borderTopRightRadius: '8px',
                              borderBottom: '1px solid var(--border-color)',
                              fontSize: '0.75rem',
                              color: 'var(--text-muted)'
                            }}>
                              <span style={{ textTransform: 'uppercase', fontWeight: 600 }}>{match[1]}</span>
                              <button
                                type="button"
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                                onClick={() => handleCopyCode(codeString, blockId)}
                              >
                                {copiedId === blockId ? <Check size={12} style={{ color: 'var(--accent-success)' }} /> : <Copy size={12} />}
                                {copiedId === blockId ? "Copied!" : "Copy"}
                              </button>
                            </div>
                            <SyntaxHighlighter
                              style={tomorrow}
                              language={match[1]}
                              PreTag="div"
                              customStyle={{ margin: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 }}
                              {...props}
                            >
                              {codeString}
                            </SyntaxHighlighter>
                          </div>
                        ) : (
                          <code className={className} {...props}>
                            {children}
                          </code>
                        );
                      }
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>

                  {/* Actions row for AI outputs */}
                  {msg.role === 'assistant' && (
                    <div className="message-bubble-actions">
                      <button 
                        className="bubble-action-btn"
                        onClick={() => handleDownloadMsg(msg.content, index)}
                      >
                        <Download size={12} />
                        Download Markdown
                      </button>
                    </div>
                  )}
                </div>
                
                {msg.role === 'user' && <div className="avatar user">👤</div>}
              </div>
            ))}

            {/* Active SSE Streaming message */}
            {isStreaming && streamText && (
              <div className="message-bubble-row assistant">
                <div className="avatar assistant">🤖</div>
                <div className="message-bubble">
                  <ReactMarkdown
                    components={{
                      code({ node, inline, className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || '');
                        const codeString = String(children).replace(/\n$/, '');
                        return !inline && match ? (
                          <div style={{ position: 'relative', marginTop: '12px', marginBottom: '12px' }}>
                            <div style={{
                              display: 'flex', 
                              justifyContent: 'space-between', 
                              alignItems: 'center',
                              background: '#181824', 
                              padding: '6px 12px', 
                              borderTopLeftRadius: '8px', 
                              borderTopRightRadius: '8px',
                              borderBottom: '1px solid var(--border-color)',
                              fontSize: '0.75rem',
                              color: 'var(--text-muted)'
                            }}>
                              <span>{match[1]}</span>
                            </div>
                            <SyntaxHighlighter
                              style={tomorrow}
                              language={match[1]}
                              PreTag="div"
                              customStyle={{ margin: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 }}
                              {...props}
                            >
                              {codeString}
                            </SyntaxHighlighter>
                          </div>
                        ) : (
                          <code className={className} {...props}>
                            {children}
                          </code>
                        );
                      }
                    }}
                  >
                    {streamText}
                  </ReactMarkdown>
                </div>
              </div>
            )}

            {/* General Loading typing dot */}
            {isStreaming && !streamText && (
              <div className="message-bubble-row assistant">
                <div className="avatar assistant">🤖</div>
                <div className="typing-indicator">
                  <div className="typing-dot"></div>
                  <div className="typing-dot"></div>
                  <div className="typing-dot"></div>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Docked bottom input for active conversation */}
      {!showWelcome && renderInputConsole(false)}
    </div>
  );
}
