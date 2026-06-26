import React, { useState } from 'react';
import { Play, Terminal, HelpCircle, Code, ShieldAlert, Cpu } from 'lucide-react';
import axios from 'axios';

const PRESET_CODE = `def fibonacci(n):
    if n <= 0:
        return []
    elif n == 1:
        return [0]
    
    sequence = [0, 1]
    while len(sequence) < n:
        sequence.append(sequence[-1] + sequence[-2])
    return sequence

# Ask user for input or run locally
print("Calculating Fibonacci sequence...")
num_terms = 10
result = fibonacci(num_terms)
print(f"Fibonacci sequence for {num_terms} terms:")
print(result)
`;

export default function Sandbox() {
  const [code, setCode] = useState(PRESET_CODE);
  const [stdin, setStdin] = useState("");
  const [stdout, setStdout] = useState("");
  const [stderr, setStderr] = useState("");
  const [exitCode, setExitCode] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isTimeout, setIsTimeout] = useState(false);

  const API_BASE = "http://localhost:8000/api/sandbox";

  const handleRunCode = async () => {
    setIsRunning(true);
    setStdout("");
    setStderr("");
    setExitCode(null);
    setIsTimeout(false);

    try {
      const res = await axios.post(`${API_BASE}/run`, {
        code: code,
        input_data: stdin
      });
      
      setStdout(res.data.stdout);
      setStderr(res.data.stderr);
      setExitCode(res.data.exit_code);
      setIsTimeout(res.data.timeout);
    } catch (err) {
      console.error(err);
      setStderr(`Fatal Error: Sandbox endpoint unreachable. ${err.message}`);
      setExitCode(-1);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="sandbox-page">
      <div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '6px' }}>Code Execution Sandbox</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Write, execute, and debug Python code safely in a local subprocess environment.</p>
      </div>

      <div className="sandbox-workspace">
        {/* Editor panel */}
        <div className="sandbox-editor-panel glass-panel">
          <div className="sandbox-header">
            <span className="sandbox-title">
              <Code size={16} style={{ color: 'var(--primary)' }} />
              Python Editor (main.py)
            </span>
            <button 
              className="sandbox-run-btn" 
              onClick={handleRunCode}
              disabled={isRunning}
            >
              <Play size={14} fill="currentColor" />
              {isRunning ? "Running..." : "Run Code"}
            </button>
          </div>

          <textarea 
            className="sandbox-editor"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={isRunning}
            spellCheck="false"
          />
        </div>

        {/* Terminal panel */}
        <div className="sandbox-console-panel glass-panel">
          <div className="sandbox-header">
            <span className="sandbox-title">
              <Terminal size={16} style={{ color: 'var(--accent-success)' }} />
              Execution Console
            </span>
            {exitCode !== null && (
              <span style={{ 
                fontSize: '0.75rem', 
                padding: '2px 8px', 
                borderRadius: '4px',
                backgroundColor: exitCode === 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                color: exitCode === 0 ? 'var(--accent-success)' : 'var(--accent-error)',
                fontWeight: 600
              }}>
                Exit Code: {exitCode}
              </span>
            )}
          </div>

          {/* Console logger */}
          <div className={`sandbox-console ${stderr ? 'error' : ''}`}>
            {isRunning && (
              <div style={{ color: 'var(--text-muted)' }}>
                Spawning Python environment processes...
              </div>
            )}
            
            {!stdout && !stderr && !isRunning && (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '60px' }}>
                <Cpu size={32} style={{ margin: '0 auto 12px', opacity: 0.3, color: 'var(--text-muted)' }} />
                Terminal ready. Click 'Run Code' to compile.
              </div>
            )}

            {stdout && (
              <div>{stdout}</div>
            )}
            
            {stderr && (
              <div style={{ color: 'var(--accent-error)', marginTop: '8px' }}>
                {stderr}
              </div>
            )}

            {isTimeout && (
              <div style={{ color: 'var(--accent-error)', marginTop: '8px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldAlert size={16} />
                Execution terminated by watchdog. 5s time limit exceeded.
              </div>
            )}
          </div>

          {/* Stdin terminal inputs */}
          <div className="sandbox-input-line">
            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600, flexShrink: 0 }}>STDIN:</span>
            <input 
              type="text"
              placeholder="Provide prompt parameter values for input()..."
              className="sandbox-stdin-input"
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              disabled={isRunning}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
