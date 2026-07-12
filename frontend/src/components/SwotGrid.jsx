import React from 'react';
import { Check, X, TrendingUp, ShieldAlert } from 'lucide-react';

const QUADRANTS = [
  { key: 'strengths', label: 'Strengths', icon: Check, tone: 'success' },
  { key: 'weaknesses', label: 'Weaknesses', icon: X, tone: 'danger' },
  { key: 'opportunities', label: 'Opportunities', icon: TrendingUp, tone: 'success' },
  { key: 'threats', label: 'Threats', icon: ShieldAlert, tone: 'danger' },
];

export default function SwotGrid({ swot }) {
  if (!swot) return null;

  return (
    <div>
      <h3 style={{ fontSize: '1.05rem', marginBottom: '1rem' }}>SWOT Analysis</h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {QUADRANTS.map(({ key, label, icon: Icon, tone }) => {
          const points = swot[key] || [];
          const color = tone === 'success' ? 'var(--color-success)' : 'var(--color-danger)';
          const bg = tone === 'success' ? 'var(--color-success-glow)' : 'var(--color-danger-glow)';
          return (
            <div key={key} style={{ background: bg, borderRadius: 'var(--radius-md)', padding: '1rem', border: `1px solid ${tone === 'success' ? 'rgba(62,122,84,0.2)' : 'rgba(166,73,61,0.2)'}` }}>
              <h4 style={{ fontSize: '0.85rem', color, marginBottom: '0.6rem', fontWeight: 700 }}>{label}</h4>
              <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {points.length > 0 ? (
                  points.map((pt, i) => (
                    <li key={i} style={{ display: 'flex', gap: '0.4rem', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                      <Icon size={14} style={{ color, flexShrink: 0, marginTop: '3px' }} />
                      <span>{pt}</span>
                    </li>
                  ))
                ) : (
                  <li style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>No points identified.</li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
