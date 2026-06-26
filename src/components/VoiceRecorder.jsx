import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff } from 'lucide-react';

export default function VoiceRecorder({ onTranscript }) {
  const [isListening, setIsListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';

    rec.onstart = () => {
      setIsListening(true);
    };

    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (transcript && onTranscript) {
        onTranscript(transcript);
      }
    };

    rec.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
    };

    rec.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = rec;
  }, [onTranscript]);

  const toggleListen = () => {
    if (!supported) {
      alert("Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.error("Error starting speech recognition:", err);
      }
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {isListening && (
        <div className="waveform-container">
          <div className="wave-bar active"></div>
          <div className="wave-bar active"></div>
          <div className="wave-bar active"></div>
          <div className="wave-bar active"></div>
          <div className="wave-bar active"></div>
          <div className="wave-bar active"></div>
        </div>
      )}
      <button
        type="button"
        className={`action-icon-btn ${isListening ? 'active' : ''}`}
        onClick={toggleListen}
        title={isListening ? "Stop listening" : "Start voice input"}
      >
        {isListening ? <MicOff size={18} style={{ color: 'var(--accent-error)' }} /> : <Mic size={18} />}
      </button>
    </div>
  );
}
