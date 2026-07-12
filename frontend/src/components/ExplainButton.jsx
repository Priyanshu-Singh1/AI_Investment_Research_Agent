import React, { useState } from 'react';
import { Sparkles, Loader } from 'lucide-react';
import { API_BASE_URL } from '../config';

/**
 * A small inline "Explain" button. On click, asks the backend for a
 * beginner-friendly explanation of a single metric (e.g. "P/E = 35") and
 * renders it inline underneath once it arrives. Caches the result per
 * button instance so re-clicking doesn't re-fetch.
 */
export default function ExplainButton({ label, value, companyName, ticker, geminiApiKey }) {
  const [explanation, setExplanation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);

  const handleClick = async () => {
    if (explanation) {
      setOpen((o) => !o);
      return;
    }

    setLoading(true);
    setError(null);
    setOpen(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label, value, companyName, ticker, geminiKey: geminiApiKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch explanation.');
      }
      setExplanation(data.explanation);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'inline-block' }}>
      <button
        type="button"
        onClick={handleClick}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.3rem',
          background: 'var(--color-primary-glow)',
          color: 'var(--color-primary-hover)',
          border: 'none',
          borderRadius: 'var(--radius-pill)',
          padding: '0.2rem 0.6rem',
          fontSize: '0.7rem',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {loading ? <Loader size={11} className="animate-pulse-slow" /> : <Sparkles size={11} />}
        Explain
      </button>

      {open && (loading || explanation || error) && (
        <div
          className="animate-fade"
          style={{
            marginTop: '0.5rem',
            background: 'var(--bg-recessed)',
            border: '1px solid var(--border-glass)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.75rem',
            fontSize: '0.78rem',
            lineHeight: 1.5,
            color: 'var(--text-muted)',
            maxWidth: '360px',
          }}
        >
          {loading && 'Asking the AI to explain this in plain English...'}
          {error && <span style={{ color: 'var(--color-danger)' }}>{error}</span>}
          {!loading && !error && explanation}
        </div>
      )}
    </div>
  );
}
