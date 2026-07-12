import React, { useEffect, useRef } from 'react';
import { Terminal, CheckCircle2, Play, Loader, AlertTriangle } from 'lucide-react';

export default function ProgressTracer({ logs, status, companyName }) {
  const terminalEndRef = useRef(null);

  // Auto-scroll logs to bottom
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // Determine current active phase based on logs content
  const getWorkflowSteps = () => {
    const steps = [
      { id: 'resolve', name: 'Resolve Ticker', query: 'resolv' },
      { id: 'financials', name: 'Fetch Financials & Chart', query: 'financial' },
      { id: 'news', name: 'Scrape Market News', query: 'news' },
      { id: 'webResearch', name: 'Live Web Research', query: 'web research' },
      { id: 'analyze', name: 'Quantitative Analysis', query: 'analyz' },
      { id: 'decision', name: 'Committee Decision', query: 'decision' },
    ];

    return steps.map(step => {
      const matchIndex = logs.findIndex(log => log.toLowerCase().includes(step.query));
      const isDone = matchIndex !== -1 && logs.some((log, idx) => idx > matchIndex && (log.toLowerCase().includes('success') || log.toLowerCase().includes('fetched') || log.toLowerCase().includes('completed') || log.toLowerCase().includes('consensus')));
      const isFailed = status === 'error' && logs.slice(-1)[0]?.toLowerCase().includes(step.query);
      const isActive = status === 'loading' && !isDone && (matchIndex !== -1 || (step.id === 'resolve' && logs.length > 0));

      return {
        ...step,
        isDone,
        isActive,
        isFailed,
      };
    });
  };

  const steps = getWorkflowSteps();

  return (
    <div className="glass-card animate-slide" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Terminal size={20} className="log-icon" />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Agent Execution Trace</h3>
        </div>
        
        {status === 'loading' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: 'auto' }}>
            <Loader size={16} className="animate-pulse-slow" style={{ animation: 'spin 1.5s linear infinite', color: 'var(--color-primary)' }} />
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Researching {companyName}...</span>
          </div>
        )}
      </div>

      {/* Visual Pipeline Steps */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', background: 'rgba(0,0,0,0.2)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', overflowX: 'auto' }}>
        {steps.map((step, idx) => (
          <div key={step.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
            <div 
              style={{ 
                width: '24px', 
                height: '24px', 
                borderRadius: '50%', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                fontSize: '0.75rem',
                fontWeight: 600,
                background: step.isDone 
                  ? 'var(--color-success-glow)' 
                  : step.isActive 
                    ? 'var(--color-primary-glow)' 
                    : step.isFailed 
                      ? 'var(--color-danger-glow)' 
                      : 'var(--bg-recessed)',
                color: step.isDone 
                  ? 'var(--color-success)' 
                  : step.isActive 
                    ? 'var(--color-primary)' 
                    : step.isFailed 
                      ? 'var(--color-danger)' 
                      : 'var(--text-dim)',
                border: step.isActive 
                  ? '1px solid var(--color-primary)' 
                  : step.isDone 
                    ? '1px solid var(--color-success)'
                    : step.isFailed 
                      ? '1px solid var(--color-danger)'
                      : '1px solid var(--border-glass)',
              }}
            >
              {step.isDone ? '✓' : idx + 1}
            </div>
            <span 
              style={{ 
                fontSize: '0.8rem', 
                fontWeight: step.isActive ? 600 : 500,
                color: step.isDone 
                  ? 'var(--text-main)' 
                  : step.isActive 
                    ? 'var(--color-primary-hover)' 
                    : step.isFailed 
                      ? 'var(--color-danger)' 
                      : 'var(--text-dim)' 
              }}
            >
              {step.name}
            </span>
            {idx < steps.length - 1 && (
              <span style={{ color: 'var(--border-glass-bright)', paddingLeft: '0.25rem' }}>→</span>
            )}
          </div>
        ))}
      </div>

      {/* Terminal logs list */}
      <div className="logs-console">
        {logs.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '0.5rem', color: 'var(--text-dim)' }}>
            <Play size={24} style={{ opacity: 0.4 }} />
            <p style={{ fontSize: '0.85rem' }}>Enter a company name above to invoke the agent.</p>
          </div>
        ) : (
          logs.map((log, index) => {
            const isHighlight = log.includes('Success') || log.includes('resolved') || log.includes('complete') || log.includes('consensus') || log.includes('Recommendation');
            const isError = log.toLowerCase().includes('error') || log.toLowerCase().includes('fail');
            
            return (
              <div key={index} className="log-entry">
                <span className="log-time">[{new Date().toLocaleTimeString()}]</span>
                {isError ? (
                  <AlertTriangle size={14} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: '2px' }} />
                ) : (
                  <span className="log-icon">{isHighlight ? '⚙' : '>'}</span>
                )}
                <span 
                  className={`log-msg ${isHighlight ? 'highlight' : ''}`}
                  style={isError ? { color: 'var(--color-danger)' } : {}}
                >
                  {log}
                </span>
              </div>
            );
          })
        )}
        <div ref={terminalEndRef} />
      </div>
      
      <style>{`
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
