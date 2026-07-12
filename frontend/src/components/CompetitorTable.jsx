import React from 'react';

function formatMoney(val) {
  if (val === null || val === undefined) return 'N/A';
  if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  return `$${val.toLocaleString()}`;
}

export default function CompetitorTable({ companyName, ticker, financials, competitors }) {
  const current = {
    ticker,
    name: companyName,
    revenue: financials?.revenue ?? null,
    eps: financials?.eps ?? null,
    pe: financials?.trailingPE ?? null,
    roe: financials?.returnOnEquity ?? null,
  };

  const columns = [current, ...(competitors || [])];

  if (!competitors || competitors.length === 0) {
    return (
      <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.85rem' }}>
        No competitor comparison data available for this company.
      </div>
    );
  }

  const rows = [
    { label: 'Revenue (TTM)', format: formatMoney, key: 'revenue' },
    { label: 'EPS (TTM)', format: (v) => (v !== null && v !== undefined ? `$${v.toFixed(2)}` : 'N/A'), key: 'eps' },
    { label: 'P/E Ratio', format: (v) => (v !== null && v !== undefined ? v.toFixed(2) : 'N/A'), key: 'pe' },
    { label: 'ROE', format: (v) => (v !== null && v !== undefined ? `${(v * 100).toFixed(1)}%` : 'N/A'), key: 'roe' },
  ];

  return (
    <div className="financial-table-wrapper">
      <table className="financial-table">
        <thead>
          <tr>
            <th>Metric</th>
            {columns.map((col) => (
              <th key={col.ticker} style={col.ticker === ticker ? { color: 'var(--color-primary)' } : undefined}>
                {col.name}
                <div style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-dim)' }}>{col.ticker}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>{row.label}</td>
              {columns.map((col) => (
                <td key={col.ticker} className={col.ticker === ticker ? 'highlight-row' : undefined}>
                  {row.format(col[row.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
