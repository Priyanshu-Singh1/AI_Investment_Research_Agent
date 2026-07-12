import React from 'react';

const CATEGORY_LABELS = {
  financialHealth: 'Financial Health',
  growth: 'Growth',
  profitability: 'Profitability',
  valuation: 'Valuation',
  competitiveMoat: 'Competitive Moat',
  management: 'Management',
  risk: 'Risk (Safety)',
};

function scoreColor(score) {
  if (score >= 75) return 'var(--color-success)';
  if (score >= 50) return 'var(--color-warning)';
  return 'var(--color-danger)';
}

export default function ScoreCard({ scorecard }) {
  if (!scorecard) return null;

  const { overall, ...categories } = scorecard;
  const rows = Object.keys(CATEGORY_LABELS)
    .filter((key) => categories[key] !== undefined)
    .map((key) => ({ key, label: CATEGORY_LABELS[key], score: categories[key] }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h3 style={{ fontSize: '1.05rem' }}>Investment Scorecard</h3>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Overall</span>
          <span style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-display)', color: scoreColor(overall) }}>
            {overall}
          </span>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-dim)' }}>/100</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {rows.map((row) => (
          <div key={row.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{row.label}</span>
              <span style={{ color: 'var(--text-main)', fontWeight: 700 }}>{row.score}/100</span>
            </div>
            <div style={{ height: '8px', borderRadius: 'var(--radius-pill)', background: 'var(--bg-recessed)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.max(0, Math.min(100, row.score))}%`,
                  background: scoreColor(row.score),
                  borderRadius: 'var(--radius-pill)',
                  transition: 'width 0.6s ease',
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
