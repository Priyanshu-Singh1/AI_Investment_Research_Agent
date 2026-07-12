import React, { useState, useEffect, useRef } from 'react';
import { Send, Loader } from 'lucide-react';
import { API_BASE_URL } from '../config';

export default function ChatBox({ report, geminiApiKey }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  // Initialize with a welcome message
  useEffect(() => {
    setMessages([
      {
        id: 'welcome',
        sender: 'agent',
        text: `Welcome! We have completed our research on ${report.companyName} (${report.ticker}) and recommendation is ${report.decision.recommendation}. You can ask us follow-up questions about this company, its business metrics, competitive threats, or our investment reasoning. What would you like to clarify?`
      }
    ]);
  }, [report]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: input
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages: [...messages, userMessage],
          context: {
            ticker: report.ticker,
            companyName: report.companyName,
            decision: report.decision,
            financials: report.financials,
            analysisText: report.analysisText
          },
          geminiKey: geminiApiKey
        })
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to get a response from the agent.');
      }

      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        sender: 'agent',
        text: data.text
      }]);
    } catch (error) {
      console.error('Chat Q&A error:', error);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        sender: 'agent',
        text: `Error: ${error.message || 'Could not communicate with the research board. Please ensure the backend is running and your API Key is correct.'}`
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="chat-widget">
      <div className="chat-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-success)', animation: 'pulse 1.5s infinite' }} />
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Active Board Session: {report.ticker}</span>
        </div>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Powered by Gemini</span>
      </div>

      <div className="chat-messages">
        {messages.map((msg) => (
          <div 
            key={msg.id} 
            className={msg.sender === 'user' ? 'chat-bubble chat-bubble-user' : 'chat-bubble chat-bubble-agent'}
          >
            {msg.text}
          </div>
        ))}
        {isLoading && (
          <div className="chat-bubble chat-bubble-agent" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: 0.8 }}>
            <Loader size={14} style={{ animation: 'spin 1.5s linear infinite' }} />
            <span>Investment Board is formulating response...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="chat-input-form">
        <input 
          type="text" 
          value={input} 
          onChange={(e) => setInput(e.target.value)} 
          placeholder="Ask about competitive advantages, debt solvency, margin health..." 
          className="chat-input"
          disabled={isLoading}
        />
        <button 
          type="submit" 
          className="chat-send-btn" 
          disabled={isLoading || !input.trim()}
          title="Send message"
        >
          <Send size={16} />
        </button>
      </form>
      
      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.2); opacity: 0.6; }
        }
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
