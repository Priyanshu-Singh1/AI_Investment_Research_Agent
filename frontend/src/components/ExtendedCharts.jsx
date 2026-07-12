import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis,
  Tooltip, CartesianGrid, Legend,
} from 'recharts';

const chartCardStyle = {
  background: 'var(--bg-recessed)',
  padding: '1rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border-glass)',
};

const axisProps = { stroke: 'var(--text-dim)', fontSize: 10, tickLine: false };
const tooltipStyle = {
  contentStyle: {
    background: 'var(--bg-surface)',
    borderColor: 'var(--border-glass-bright)',
    borderRadius: 'var(--radius-sm)',
    fontFamily: 'var(--font-body)',
    fontSize: '0.8rem',
  },
};

function formatBillions(v) {
  if (v === null || v === undefined) return 'N/A';
  return `$${(v / 1e9).toFixed(2)}B`;
}

function EmptyState({ label }) {
  return (
    <div style={{ height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)', fontSize: '0.8rem' }}>
      No {label} data available for this company.
    </div>
  );
}

export default function ExtendedCharts({ extendedCharts }) {
  if (!extendedCharts) return null;

  const { epsTrend, operatingMarginTrend, fcfTrend, debtTrend, analystRatings, insiderOwnership, historicalStatementsAvailable } = extendedCharts;
  const limitedHistoryNote = historicalStatementsAvailable === false;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>

        {/* EPS Trend */}
        <div style={chartCardStyle}>
          <h5 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>EPS Trend (Actual vs Estimate)</h5>
          {epsTrend && epsTrend.length > 0 ? (
            <div style={{ height: '200px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={epsTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-glass)" />
                  <XAxis dataKey="quarter" {...axisProps} />
                  <YAxis {...axisProps} axisLine={false} tickFormatter={(t) => `$${t}`} />
                  <Tooltip {...tooltipStyle} formatter={(v) => [`$${v?.toFixed(2)}`, '']} />
                  <Legend wrapperStyle={{ fontSize: '0.7rem' }} />
                  <Bar dataKey="actual" name="Actual EPS" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="estimate" name="Estimate" fill="var(--border-glass-bright)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState label="EPS trend" />}
        </div>

        {/* Operating Margin Trend */}
        <div style={chartCardStyle}>
          <h5 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>Operating Margin Trend</h5>
          {operatingMarginTrend && operatingMarginTrend.length > 0 ? (
            <div style={{ height: '200px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={operatingMarginTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-glass)" />
                  <XAxis dataKey="year" {...axisProps} />
                  <YAxis {...axisProps} axisLine={false} tickFormatter={(t) => `${(t * 100).toFixed(0)}%`} />
                  <Tooltip {...tooltipStyle} formatter={(v) => [`${(v * 100).toFixed(2)}%`, 'Operating Margin']} />
                  <Line type="monotone" dataKey="operatingMargin" stroke="var(--color-success)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState label="operating margin" />}
        </div>

        {/* Free Cash Flow Trend */}
        <div style={chartCardStyle}>
          <h5 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>Free Cash Flow Trend</h5>
          {fcfTrend && fcfTrend.length > 0 ? (
            <div style={{ height: '200px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fcfTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-glass)" />
                  <XAxis dataKey="year" {...axisProps} />
                  <YAxis {...axisProps} axisLine={false} tickFormatter={formatBillions} />
                  <Tooltip {...tooltipStyle} formatter={(v) => [formatBillions(v), 'FCF']} />
                  <Bar dataKey="fcf" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState label="free cash flow" />}
          {limitedHistoryNote && fcfTrend && fcfTrend.length > 0 && (
            <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textAlign: 'center', marginTop: '0.5rem' }}>
              Yahoo Finance only exposes the latest reported figure for this company - multi-year history isn't available.
            </p>
          )}
        </div>

        {/* Debt Trend */}
        <div style={chartCardStyle}>
          <h5 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>Total Debt Trend</h5>
          {debtTrend && debtTrend.length > 0 ? (
            <div style={{ height: '200px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={debtTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-glass)" />
                  <XAxis dataKey="year" {...axisProps} />
                  <YAxis {...axisProps} axisLine={false} tickFormatter={formatBillions} />
                  <Tooltip {...tooltipStyle} formatter={(v) => [formatBillions(v), 'Total Debt']} />
                  <Line type="monotone" dataKey="totalDebt" stroke="var(--color-danger)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState label="debt" />}
          {limitedHistoryNote && debtTrend && debtTrend.length > 0 && (
            <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textAlign: 'center', marginTop: '0.5rem' }}>
              Yahoo Finance only exposes the latest reported figure for this company - multi-year history isn't available.
            </p>
          )}
        </div>
      </div>

      {/* Analyst Ratings + Insider Ownership */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '1.5rem' }}>
        <div style={chartCardStyle}>
          <h5 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>Analyst Ratings Trend</h5>
          {analystRatings && analystRatings.length > 0 ? (
            <div style={{ height: '200px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analystRatings}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-glass)" />
                  <XAxis dataKey="period" {...axisProps} />
                  <YAxis {...axisProps} axisLine={false} />
                  <Tooltip {...tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '0.7rem' }} />
                  <Bar dataKey="strongBuy" name="Strong Buy" stackId="a" fill="var(--color-success)" />
                  <Bar dataKey="buy" name="Buy" stackId="a" fill="#8FBE9A" />
                  <Bar dataKey="hold" name="Hold" stackId="a" fill="var(--color-warning)" />
                  <Bar dataKey="sell" name="Sell" stackId="a" fill="#C98A7C" />
                  <Bar dataKey="strongSell" name="Strong Sell" stackId="a" fill="var(--color-danger)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState label="analyst ratings" />}
        </div>

        <div style={chartCardStyle}>
          <h5 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>Ownership Snapshot</h5>
          {insiderOwnership && (insiderOwnership.insiderPercent !== null || insiderOwnership.institutionPercent !== null) ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem 0' }}>
              {[
                { label: 'Insider Ownership', value: insiderOwnership.insiderPercent, color: 'var(--color-primary)' },
                { label: 'Institutional Ownership', value: insiderOwnership.institutionPercent, color: 'var(--color-success)' },
              ].map((item) => (
                <div key={item.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.3rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{item.label}</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{item.value !== null ? `${item.value.toFixed(1)}%` : 'N/A'}</span>
                  </div>
                  <div style={{ height: '8px', borderRadius: 'var(--radius-pill)', background: 'var(--border-glass)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min(100, item.value || 0)}%`, background: item.color, borderRadius: 'var(--radius-pill)' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState label="ownership" />}
        </div>
      </div>
    </div>
  );
}
