import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Search, Settings, AlertCircle, TrendingUp, BookOpen, 
  History, Key, Check, Info 
} from 'lucide-react';
import ProgressTracer from './ProgressTracer';
import ReportView from './ReportView';
import { API_BASE_URL } from '../config';

export default function ResearchApp() {
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [activeReport, setActiveReport] = useState(null);
  const [logs, setLogs] = useState([]);
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  
  // Settings & Keys
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [tavilyApiKey, setTavilyApiKey] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [backendConfig, setBackendConfig] = useState({ geminiConfigured: false, tavilyConfigured: false });
  
  // History
  const [recentSearches, setRecentSearches] = useState([]);

  // Load settings from localStorage and detect backend configuration
  useEffect(() => {
    const savedGeminiKey = localStorage.getItem('gemini_api_key');
    const savedTavilyKey = localStorage.getItem('tavily_api_key');
    const savedHistory = localStorage.getItem('recent_searches');
    
    if (savedGeminiKey) setGeminiApiKey(savedGeminiKey);
    if (savedTavilyKey) setTavilyApiKey(savedTavilyKey);
    if (savedHistory) setRecentSearches(JSON.parse(savedHistory));

    const loadBackendConfig = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/config`);
        if (res.ok) {
          const config = await res.json();
          setBackendConfig(config);

          if (config.geminiConfigured || savedGeminiKey) {
            setShowSettings(false);
          } else {
            setShowSettings(true);
          }
        } else if (!savedGeminiKey) {
          setShowSettings(true);
        }
      } catch (err) {
        console.error('Failed to load backend config:', err);
        if (!savedGeminiKey) {
          setShowSettings(true);
        }
      }
    };

    loadBackendConfig();
  }, []);

  // Fetch search suggestions as user types
  useEffect(() => {
    if (searchTerm.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/search?q=${encodeURIComponent(searchTerm)}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data);
        }
      } catch (err) {
        console.error('Failed to fetch suggestions:', err);
      }
    }, 250); // 250ms debounce

    return () => clearTimeout(delayDebounce);
  }, [searchTerm]);

  const saveSettings = (e) => {
    e.preventDefault();
    localStorage.setItem('gemini_api_key', geminiApiKey);
    localStorage.setItem('tavily_api_key', tavilyApiKey);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      setShowSettings(false);
    }, 1200);
  };

  const handleStartAnalysis = (companyName) => {
    setSearchTerm('');
    setSuggestions([]);
    
    if (!geminiApiKey && !backendConfig.geminiConfigured) {
      setErrorMsg('Google Gemini API Key is required. Please open settings and input your key.');
      setStatus('error');
      setShowSettings(true);
      return;
    }

    setStatus('loading');
    setLogs([]);
    setActiveReport(null);
    setErrorMsg('');

    // Save to history
    const updatedHistory = [companyName, ...recentSearches.filter(s => s !== companyName)].slice(0, 5);
    setRecentSearches(updatedHistory);
    localStorage.setItem('recent_searches', JSON.stringify(updatedHistory));

    // Construct SSE Connection URL
    const url = new URL(`${API_BASE_URL}/api/analyze/stream`);
    url.searchParams.set('company', companyName);
    if (geminiApiKey) {
      url.searchParams.set('geminiKey', geminiApiKey);
    }
    if (tavilyApiKey) {
      url.searchParams.set('tavilyKey', tavilyApiKey);
    }
    
    const eventSource = new EventSource(url.toString());

    eventSource.onmessage = (event) => {
      if (event.data === '[DONE]') {
        eventSource.close();
        return;
      }

      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'log') {
          setLogs(prev => [...prev, data.message]);
        } else if (data.type === 'report') {
          setActiveReport(data.report);
          setStatus('success');
          eventSource.close();
        } else if (data.type === 'error') {
          setErrorMsg(data.message);
          setStatus('error');
          eventSource.close();
        }
      } catch (err) {
        console.error('SSE parsing error:', err);
      }
    };

    eventSource.onerror = (err) => {
      console.error('EventSource connection failed:', err);
      setErrorMsg(`Lost connection to backend server. Please verify the backend Express server is running at ${API_BASE_URL}.`);
      setStatus('error');
      eventSource.close();
    };
  };

  return (
    <div className="app-container animate-fade">
      {/* Header Bar — a clean nav bar in the reference's style */}
      <header style={{ padding: '0.5rem 0.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ 
            background: 'var(--bg-navy)', 
            width: '36px', 
            height: '36px', 
            borderRadius: '10px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: 'var(--text-inverse)',
            flexShrink: 0
          }}>
            <BookOpen size={18} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.1rem', fontWeight: 800, fontFamily: 'var(--font-display)', letterSpacing: '-0.01em', lineHeight: 1.1 }}>
              Altuni Research Desk
            </h1>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Equity research, filed by an autonomous investment committee</p>
          </div>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Link to="/" className="btn-secondary" style={{ padding: '0.6rem 1.1rem', fontSize: '0.85rem', textDecoration: 'none' }}>
            Home
          </Link>
          <button 
            className="btn-primary" 
            onClick={() => setShowSettings(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.3rem', fontSize: '0.85rem' }}
          >
            <Settings size={15} />
            <span>Settings</span>
          </button>
        </div>
      </header>

      {/* Main Panel Content */}
      <main className="main-grid">
        
        {/* Sidebar Panel: Search controls & history */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Company Search Card */}
          <div className="glass-card" style={{ padding: '1.25rem', position: 'relative', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-main)' }}>
              <Search size={16} className="log-icon" /> Research a Company
            </h3>
            
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchTerm.trim().length > 0) {
                  handleStartAnalysis(searchTerm.trim());
                }
              }}
              style={{ position: 'relative' }}
            >
              <input 
                type="text" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Enter any company name or ticker (e.g. Tesla, Reliance Industries, INFY)..."
                className="input-glow"
                style={{ width: '100%', paddingRight: '2.5rem', fontSize: '0.9rem' }}
                disabled={status === 'loading'}
              />
              <button
                type="submit"
                aria-label="Analyze company"
                disabled={status === 'loading' || searchTerm.trim().length === 0}
                style={{
                  position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
                  background: 'transparent', border: 'none', color: 'var(--text-dim)',
                  cursor: searchTerm.trim().length === 0 ? 'default' : 'pointer', padding: '4px', display: 'flex',
                }}
              >
                <Search size={16} />
              </button>
              
              {/* Autocomplete suggestions dropdown */}
              {suggestions.length > 0 && (
                <div 
                  className="glass-card" 
                  style={{ 
                    position: 'absolute', 
                    top: '100%', 
                    left: 0, 
                    right: 0, 
                    zIndex: 50, 
                    marginTop: '0.5rem', 
                    maxHeight: '220px', 
                    overflowY: 'auto',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-glass-bright)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-lg)'
                  }}
                >
                  {suggestions.map((item) => (
                    <div 
                      key={item.symbol}
                      onClick={() => handleStartAnalysis(item.name)}
                      style={{ 
                        padding: '0.75rem 1rem', 
                        cursor: 'pointer', 
                        display: 'flex', 
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        borderBottom: '1px solid var(--border-glass)'
                      }}
                      className="glass-card-interactive"
                    >
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.85rem' }}>{item.name}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{item.exchange}</div>
                      </div>
                      <span className="badge" style={{ background: 'var(--color-primary-glow)', color: 'var(--color-primary-hover)', fontSize: '0.7rem' }}>
                        {item.symbol}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '0.5rem' }}>
                Press Enter to research any public company — the shortcuts below are just quick starting points.
              </p>
            </form>

            {/* Quick selectors */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', fontWeight: 500 }}>Quick Start</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                {[
                  { name: 'Apple Inc.', label: 'Apple' },
                  { name: 'NVIDIA Corporation', label: 'Nvidia' },
                  { name: 'Tesla, Inc.', label: 'Tesla' },
                  { name: 'Microsoft Corporation', label: 'Microsoft' }
                ].map(stock => (
                  <button 
                    key={stock.name}
                    onClick={() => handleStartAnalysis(stock.name)}
                    className="btn-secondary"
                    style={{ padding: '0.5rem', fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                    disabled={status === 'loading'}
                  >
                    {stock.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Searches history */}
          {recentSearches.length > 0 && (
            <div className="glass-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <h3 style={{ fontSize: '0.9rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-dim)' }}>
                <History size={15} /> Recent Analyses
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {recentSearches.map((item, idx) => (
                  <button 
                    key={idx}
                    onClick={() => handleStartAnalysis(item)}
                    className="glass-card glass-card-interactive"
                    style={{ 
                      width: '100%', 
                      background: 'var(--bg-recessed)', 
                      border: '1px solid var(--border-glass)', 
                      padding: '0.6rem 0.8rem', 
                      borderRadius: 'var(--radius-sm)', 
                      textAlign: 'left', 
                      fontSize: '0.8rem', 
                      color: 'var(--text-muted)',
                      cursor: 'pointer' 
                    }}
                    disabled={status === 'loading'}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Info details */}
          <div className="glass-card" style={{ padding: '1.25rem', display: 'flex', gap: '0.75rem', alignItems: 'flex-start', background: 'var(--bg-lavender-soft)', border: 'none' }}>
            <Info size={16} className="log-icon" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div style={{ fontSize: '0.75rem', lineHeight: 1.4, color: 'var(--text-muted)' }}>
              <strong>How it works</strong>: The agent parses the resolved ticker, scrapes live financial metrics, and retrieves market news. Finally, it convenes an LLM Investment Committee to decide: <strong>INVEST</strong>, <strong>PASS</strong>, or <strong>HOLD</strong>.
            </div>
          </div>
        </aside>

        {/* Workspace Display Area */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Loading status (Progress Tracer) */}
          {status === 'loading' && (
            <ProgressTracer logs={logs} status={status} companyName={searchTerm || 'Target'} />
          )}

          {/* Success status (Report Rendered) */}
          {status === 'success' && activeReport && (
            <ReportView report={activeReport} geminiApiKey={geminiApiKey} />
          )}

          {/* Error status card */}
          {status === 'error' && (
            <div className="glass-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', borderLeft: '4px solid var(--color-danger)' }}>
              <AlertCircle size={32} style={{ color: 'var(--color-danger)' }} />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>Analysis Failed</h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', textAlign: 'center', maxWidth: '450px' }}>
                {errorMsg}
              </p>
              <button className="btn-primary" onClick={() => setStatus('idle')} style={{ marginTop: '0.5rem' }}>
                Go Back
              </button>
            </div>
          )}

          {/* Idle status card — hero panel in the reference's style */}
          {status === 'idle' && (
            <div className="hero-panel" style={{ padding: '4rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '1.5rem' }}>
              <div style={{ 
                background: 'rgba(255,255,255,0.55)', 
                width: '52px', 
                height: '52px', 
                borderRadius: '50%', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                color: 'var(--bg-navy)',
                animation: 'glow-pulse 3s infinite'
              }}>
                <TrendingUp size={24} />
              </div>
              
              <div>
                <h2 style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--font-display)', marginBottom: '0.6rem', color: 'var(--text-main)' }}>
                  Open a file on any public company
                </h2>
                <p style={{ fontSize: '0.98rem', color: 'var(--text-muted)', maxWidth: '560px', margin: '0 auto' }}>
                  Name a company and the desk pulls its financials and market context, then convenes a committee to render an INVEST, PASS, or HOLD verdict — reasoning included.
                </p>
              </div>

              {!geminiApiKey && (
                <div style={{ padding: '0.9rem 1.1rem', background: 'rgba(255,255,255,0.6)', border: '1px solid rgba(255,255,255,0.7)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: '0.75rem', maxWidth: '500px' }}>
                  <Key size={18} style={{ color: 'var(--color-warning)', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-main)', textAlign: 'left' }}>
                    <strong>API Key Required</strong>: Please click <strong>Settings</strong> in the header to save your Google Gemini API Key.
                  </span>
                </div>
              )}
              
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.5rem' }}>
                <button className="btn-primary" onClick={() => handleStartAnalysis('Apple Inc.')}>
                  Analyze Apple
                </button>
                <button className="btn-secondary" style={{ background: 'rgba(255,255,255,0.5)' }} onClick={() => handleStartAnalysis('NVIDIA Corporation')}>
                  Analyze Nvidia
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Settings Modal overlay */}
      {showSettings && (
        <div 
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            background: 'rgba(27, 26, 46, 0.45)', 
            backdropFilter: 'blur(6px)',
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            zIndex: 100,
            padding: '1rem'
          }}
          className="animate-fade"
        >
          <div className="glass-card animate-slide" style={{ padding: '2rem', maxWidth: '480px', width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div>
              <h3 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Settings className="log-icon" size={20} /> Settings & API Credentials
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                Your keys are stored locally on your device and are never sent anywhere except directly to LLM providers.
              </p>
            </div>

            <form onSubmit={saveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
                  <span>Google Gemini API Key *</span>
                  <a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary-hover)', textDecoration: 'none', fontWeight: 500 }}>Get Free Key</a>
                </label>
                <input 
                  type="password" 
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="input-glow"
                  required
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tavily Search API Key (Optional)</span>
                  <a href="https://tavily.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary-hover)', textDecoration: 'none', fontWeight: 500 }}>Get Free Key</a>
                </label>
                <input 
                  type="password" 
                  value={tavilyApiKey}
                  onChange={(e) => setTavilyApiKey(e.target.value)}
                  placeholder="tvly-..."
                  className="input-glow"
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button 
                  type="submit" 
                  className="btn-primary" 
                  style={{ 
                    flex: 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '0.5rem',
                    background: savedSuccess ? 'var(--color-success)' : 'var(--color-primary)' 
                  }}
                  disabled={savedSuccess}
                >
                  {savedSuccess ? (
                    <>
                      <Check size={16} /> Saved!
                    </>
                  ) : (
                    'Save Settings'
                  )}
                </button>
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => setShowSettings(false)}
                  disabled={savedSuccess}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      <style>{`
        @keyframes glow-pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(111, 107, 199, 0.25); }
          50% { box-shadow: 0 0 0 10px rgba(111, 107, 199, 0); }
        }
      `}</style>
    </div>
  );
}
