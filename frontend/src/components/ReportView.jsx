import React, { useState } from 'react';
import {
  TrendingUp, TrendingDown, Layers, Link2, Calendar,
  Newspaper, HelpCircle, ChevronDown, ChevronUp, Users,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  Tooltip, BarChart, Bar, CartesianGrid,
} from 'recharts';
import ChatBox from './ChatBox';
import ImageSlideshow from './ImageSlideshow';
import ScoreCard from './ScoreCard';
import SwotGrid from './SwotGrid';
import CompetitorTable from './CompetitorTable';
import ExplainButton from './ExplainButton';
import ExtendedCharts from './ExtendedCharts';

export default function ReportView({ report, geminiApiKey }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [showSummary, setShowSummary] = useState(false);
  const { ticker, companyName, financials, chartData, news, webResearch, images, analysisText, decision, competitors } = report;

  // Formatting helpers
  const formatMoney = (val) => {
    if (val === null || val === undefined) return 'N/A';
    if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
    if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
    if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
    return `$${val.toLocaleString()}`;
  };

  const formatPercent = (val) => {
    if (val === null || val === undefined) return 'N/A';
    return `${(val * 100).toFixed(2)}%`;
  };

  const formatRatio = (val) => (val !== null && val !== undefined ? val.toFixed(2) : 'N/A');

  // Color styles based on recommendation
  const getThemeColor = () => {
    if (decision.recommendation === 'INVEST') return { main: 'var(--color-success)', glow: 'var(--color-success-glow)', badge: 'badge-invest' };
    if (decision.recommendation === 'PASS') return { main: 'var(--color-danger)', glow: 'var(--color-danger-glow)', badge: 'badge-pass' };
    return { main: 'var(--color-warning)', glow: 'var(--color-warning-glow)', badge: 'badge-hold' };
  };
  const theme = getThemeColor();

  // SVG Gauge calculations
  const strokeDasharray = 2 * Math.PI * 50;
  const strokeDashoffset = strokeDasharray - (decision.confidence / 100) * strokeDasharray;
  const overallScore = decision.scorecard?.overall;

  // A single row in the "Key Ratios" table, with an Explain button wired to the backend
  const RatioRow = ({ label, value, displayValue }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.6rem', borderBottom: '1px solid var(--border-glass)', gap: '1rem' }}>
      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', flexShrink: 0 }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>{displayValue}</span>
        {value !== null && value !== undefined && value !== 'N/A' && (
          <ExplainButton label={label} value={displayValue} companyName={companyName} ticker={ticker} geminiApiKey={geminiApiKey} />
        )}
      </div>
    </div>
  );

  const TABS = [
    { id: 'overview', name: 'Overview' },
    { id: 'financials', name: 'Financials' },
    { id: 'valuation', name: 'Valuation' },
    { id: 'charts', name: 'Charts' },
    { id: 'competitors', name: 'Competitors' },
    { id: 'news', name: 'News' },
    { id: 'chat', name: 'Chat' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }} className="animate-fade">
      {/* 1. Header Details Summary Card */}
      <div className="glass-card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1.5rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
              <span className="badge" style={{ background: 'var(--bg-recessed)', border: '1px solid var(--border-glass)', color: 'var(--text-main)', fontSize: '0.85rem' }}>
                {ticker}
              </span>
              <h2 style={{ fontSize: '1.8rem', fontWeight: 700, fontFamily: 'var(--font-display)' }}>
                {companyName}
              </h2>
            </div>
            <p style={{ fontSize: '0.9rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <span>Sector: <strong style={{ color: 'var(--text-main)' }}>{financials.sector}</strong></span>
              <span>•</span>
              <span>Industry: <strong style={{ color: 'var(--text-main)' }}>{financials.industry}</strong></span>
              {financials.website !== 'N/A' && (
                <>
                  <span>•</span>
                  <a href={financials.website} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary-hover)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', textDecoration: 'none' }}>
                    <Link2 size={14} /> Website
                  </a>
                </>
              )}
            </p>
          </div>

          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--font-display)' }}>
              ${financials.price?.toFixed(2)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontWeight: 600, color: financials.change >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
              {financials.change >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              <span>{financials.change >= 0 ? '+' : ''}{financials.change?.toFixed(2)} ({financials.changePercent?.toFixed(2)}%)</span>
            </div>
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--border-glass)', marginTop: '1rem', paddingTop: '1rem' }}>
          <p style={{
            fontSize: '0.875rem',
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: showSummary ? 'none' : 3,
            WebkitBoxOrient: 'vertical',
          }}>
            {financials.businessSummary}
          </p>
          <button
            onClick={() => setShowSummary(!showSummary)}
            style={{ background: 'none', border: 'none', color: 'var(--color-primary-hover)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.5rem', padding: 0 }}
          >
            {showSummary ? <>Show Less <ChevronUp size={14} /></> : <>Read Business Summary <ChevronDown size={14} /></>}
          </button>
        </div>
      </div>

      <ImageSlideshow images={images} companyName={companyName} />

      {/* 2. Always-visible dashboard strip: Recommendation / Confidence / Overall Score */}
      <div className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2rem', borderLeft: `4px solid ${theme.main}` }}>
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-dim)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            Consensus Recommendation
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.4rem' }}>
            <span className={`verdict-pill verdict-pill-${decision.recommendation.toLowerCase()}`}>
              {decision.recommendation}
            </span>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target Allocation: </span>
              <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>{decision.allocation}%</span>
            </div>
          </div>
        </div>

        <div style={{ width: '1px', alignSelf: 'stretch', background: 'var(--border-glass)' }} />

        <div className="gauge-container" style={{ width: '90px', height: '90px' }}>
          <svg className="gauge-svg" width="90" height="90" viewBox="0 0 120 120">
            <circle className="gauge-bg" cx="60" cy="60" r="50" />
            <circle className="gauge-fill" cx="60" cy="60" r="50" style={{ stroke: theme.main, strokeDasharray, strokeDashoffset }} />
          </svg>
          <div className="gauge-text">
            <div className="gauge-val" style={{ color: theme.main, fontSize: '1.2rem' }}>{decision.confidence}%</div>
            <div className="gauge-label" style={{ fontSize: '0.6rem' }}>Confidence</div>
          </div>
        </div>

        {overallScore !== undefined && (
          <>
            <div style={{ width: '1px', alignSelf: 'stretch', background: 'var(--border-glass)' }} />
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-dim)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Overall Score
              </span>
              <div style={{ fontSize: '2.2rem', fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--text-main)', lineHeight: 1.1 }}>
                {overallScore}<span style={{ fontSize: '1rem', color: 'var(--text-dim)', fontWeight: 500 }}>/100</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 3. Tabbed Dashboard */}
      <div className="glass-card" style={{ padding: '1.5rem' }}>
        <div className="tab-list">
          {TABS.map((tab) => (
            <button key={tab.id} className={`tab-trigger ${activeTab === tab.id ? 'active' : ''}`} onClick={() => setActiveTab(tab.id)}>
              {tab.name}
            </button>
          ))}
        </div>

        {/* Overview: thesis, scorecard, SWOT, bull/bear */}
        {activeTab === 'overview' && (
          <div className="animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div>
              <h4 style={{ fontSize: '1rem', color: 'var(--text-main)', marginBottom: '0.75rem' }}>Executive Thesis</h4>
              <p style={{ fontSize: '0.9rem', lineHeight: 1.6, color: 'var(--text-muted)' }}>{decision.executiveSummary}</p>
            </div>

            <div style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem' }}>
              <ScoreCard scorecard={decision.scorecard} />
            </div>

            <div style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem' }}>
              <SwotGrid swot={decision.swot} />
            </div>

            <div style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--color-success)' }}>
                  <TrendingUp size={18} />
                  <h4 style={{ fontSize: '1rem', fontWeight: 600 }}>The Bull Case</h4>
                </div>
                <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingLeft: '1.25rem', color: 'var(--text-muted)' }}>
                  {decision.bullCase.map((pt, i) => <li key={i} style={{ fontSize: '0.85rem', lineHeight: 1.5 }}>{pt}</li>)}
                </ul>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--color-danger)' }}>
                  <TrendingDown size={18} />
                  <h4 style={{ fontSize: '1rem', fontWeight: 600 }}>The Bear Case</h4>
                </div>
                <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingLeft: '1.25rem', color: 'var(--text-muted)' }}>
                  {decision.bearCase.map((pt, i) => <li key={i} style={{ fontSize: '0.85rem', lineHeight: 1.5 }}>{pt}</li>)}
                </ul>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem', background: 'var(--color-danger-glow)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              <h4 style={{ fontSize: '0.9rem', color: 'var(--color-danger)', marginBottom: '0.5rem' }}>Risks & Red Flags</h4>
              <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', paddingLeft: '1.25rem', color: 'var(--text-muted)' }}>
                {decision.risks.map((pt, i) => <li key={i} style={{ fontSize: '0.85rem', lineHeight: 1.5 }}>{pt}</li>)}
              </ul>
            </div>

            <div className="animate-fade" style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem' }}>
              <h4 style={{ fontSize: '1rem', color: 'var(--text-main)', marginBottom: '0.75rem' }}>Senior Research Analyst Thesis (Full Text)</h4>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.7, whiteSpace: 'pre-wrap', background: 'var(--bg-recessed)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                {analysisText}
              </div>
            </div>
          </div>
        )}

        {/* Financials: key ratios + annual charts */}
        {activeTab === 'financials' && (
          <div className="animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <Layers size={18} className="log-icon" /> Key Ratios
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 2.5rem' }}>
                <RatioRow label="Market Cap" value={financials.marketCap} displayValue={formatMoney(financials.marketCap)} />
                <RatioRow label="P/E Ratio" value={financials.trailingPE} displayValue={formatRatio(financials.trailingPE)} />
                <RatioRow label="PEG Ratio" value={financials.pegRatio} displayValue={formatRatio(financials.pegRatio)} />
                <RatioRow label="Return on Equity (ROE)" value={financials.returnOnEquity} displayValue={formatPercent(financials.returnOnEquity)} />
                <RatioRow label="Return on Assets (ROA)" value={financials.returnOnAssets} displayValue={formatPercent(financials.returnOnAssets)} />
                <RatioRow label="Debt / Equity" value={financials.debtToEquity} displayValue={financials.debtToEquity !== null && financials.debtToEquity !== undefined ? `${financials.debtToEquity.toFixed(1)}%` : 'N/A'} />
                <RatioRow label="Gross Margin" value={financials.grossMargin} displayValue={formatPercent(financials.grossMargin)} />
                <RatioRow label="Net Margin" value={financials.profitMargin} displayValue={formatPercent(financials.profitMargin)} />
                <RatioRow label="Operating Margin" value={financials.operatingMargin} displayValue={formatPercent(financials.operatingMargin)} />
                <RatioRow label="Current Ratio" value={financials.currentRatio} displayValue={formatRatio(financials.currentRatio)} />
                <RatioRow label="FCF Yield" value={financials.freeCashFlowYield} displayValue={formatPercent(financials.freeCashFlowYield)} />
                <RatioRow label="Free Cash Flow" value={financials.freeCashFlow} displayValue={formatMoney(financials.freeCashFlow)} />
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem' }}>
              <h4 style={{ fontSize: '1rem', color: 'var(--text-main)', marginBottom: '1rem' }}>Yearly Financial Performance History</h4>
              {financials.annualEarnings && financials.annualEarnings.length > 0 ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  <div style={{ background: 'var(--bg-recessed)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                    <h5 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>Annual Revenue Growth</h5>
                    <div style={{ height: '200px', width: '100%' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={financials.annualEarnings}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-glass)" />
                          <XAxis dataKey="year" stroke="var(--text-dim)" fontSize={10} tickLine={false} />
                          <YAxis stroke="var(--text-dim)" fontSize={10} axisLine={false} tickLine={false} tickFormatter={(tick) => `$${(tick / 1e9).toFixed(0)}B`} />
                          <Tooltip formatter={(value) => [`$${(value / 1e9).toFixed(2)}B`, 'Revenue']} contentStyle={{ background: 'var(--bg-surface)', borderColor: 'var(--border-glass-bright)', borderRadius: 'var(--radius-sm)' }} />
                          <Bar dataKey="revenue" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-recessed)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                    <h5 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textAlign: 'center' }}>Annual Net Income Growth</h5>
                    <div style={{ height: '200px', width: '100%' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={financials.annualEarnings}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-glass)" />
                          <XAxis dataKey="year" stroke="var(--text-dim)" fontSize={10} tickLine={false} />
                          <YAxis stroke="var(--text-dim)" fontSize={10} axisLine={false} tickLine={false} tickFormatter={(tick) => `$${(tick / 1e9).toFixed(0)}B`} />
                          <Tooltip formatter={(value) => [`$${(value / 1e9).toFixed(2)}B`, 'Net Income']} contentStyle={{ background: 'var(--bg-surface)', borderColor: 'var(--border-glass-bright)', borderRadius: 'var(--radius-sm)' }} />
                          <Bar dataKey="netIncome" fill="var(--color-success)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ height: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)' }}>
                  No annual earnings history data points found.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Valuation: multiples with Explain buttons */}
        {activeTab === 'valuation' && (
          <div className="animate-fade">
            <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Layers size={18} className="log-icon" /> Valuation Multiples
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 2.5rem' }}>
              <RatioRow label="Trailing P/E" value={financials.trailingPE} displayValue={formatRatio(financials.trailingPE)} />
              <RatioRow label="Forward P/E" value={financials.forwardPE} displayValue={formatRatio(financials.forwardPE)} />
              <RatioRow label="PEG Ratio" value={financials.pegRatio} displayValue={formatRatio(financials.pegRatio)} />
              <RatioRow label="Price / Sales" value={financials.priceToSales} displayValue={formatRatio(financials.priceToSales)} />
              <RatioRow label="Price / Book" value={financials.priceToBook} displayValue={formatRatio(financials.priceToBook)} />
              <RatioRow label="EV / EBITDA" value={financials.enterpriseToEbitda} displayValue={formatRatio(financials.enterpriseToEbitda)} />
              <RatioRow label="EV / Revenue" value={financials.enterpriseToRevenue} displayValue={formatRatio(financials.enterpriseToRevenue)} />
              <RatioRow label="52-Week High" value={financials.fiftyTwoWeekHigh} displayValue={financials.fiftyTwoWeekHigh ? `$${financials.fiftyTwoWeekHigh.toFixed(2)}` : 'N/A'} />
              <RatioRow label="52-Week Low" value={financials.fiftyTwoWeekLow} displayValue={financials.fiftyTwoWeekLow ? `$${financials.fiftyTwoWeekLow.toFixed(2)}` : 'N/A'} />
              <RatioRow label="Dividend Yield" value={financials.dividendYield} displayValue={financials.dividendYield ? formatPercent(financials.dividendYield) : 'N/A'} />
            </div>
          </div>
        )}

        {/* Charts: price history + extended charts */}
        {activeTab === 'charts' && (
          <div className="animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <Calendar size={18} className="log-icon" /> Stock Price History (1 Year)
              </h3>
              {chartData && chartData.length > 0 ? (
                <div style={{ width: '100%', height: '300px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={theme.main} stopOpacity={0.25} />
                          <stop offset="95%" stopColor={theme.main} stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="date" stroke="var(--text-dim)" fontSize={10} tickLine={false} tickFormatter={(tick) => { const parts = tick.split('-'); return parts.length === 3 ? `${parts[1]}/${parts[2]}` : tick; }} />
                      <YAxis domain={['auto', 'auto']} stroke="var(--text-dim)" fontSize={10} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ background: 'var(--bg-surface)', borderColor: 'var(--border-glass-bright)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-body)', fontSize: '0.8rem' }} labelStyle={{ color: 'var(--text-muted)' }} />
                      <Area type="monotone" dataKey="close" stroke={theme.main} strokeWidth={2} fillOpacity={1} fill="url(#colorPrice)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)' }}>
                  No price history available.
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '1.5rem' }}>
              <ExtendedCharts extendedCharts={financials.extendedCharts} />
            </div>
          </div>
        )}

        {/* Competitors */}
        {activeTab === 'competitors' && (
          <div className="animate-fade">
            <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Users size={18} className="log-icon" /> Competitor Comparison
            </h3>
            <CompetitorTable companyName={companyName} ticker={ticker} financials={financials} competitors={competitors} />
          </div>
        )}

        {/* News */}
        {activeTab === 'news' && (
          <div className="animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '1rem', color: 'var(--text-main)' }}>Recent News Headlines & Research References</h4>
              <span className="badge" style={{ background: 'var(--border-glass)', border: '1px solid var(--border-glass)', fontSize: '0.75rem' }}>
                Refreshed live
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {news && news.length > 0 ? (
                news.map((item, idx) => (
                  <a key={idx} href={item.link} target="_blank" rel="noopener noreferrer" className="glass-card glass-card-interactive" style={{ padding: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', textDecoration: 'none', gap: '1rem' }}>
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                      <Newspaper size={18} className="log-icon" style={{ marginTop: '3px', flexShrink: 0 }} />
                      <div>
                        <h5 style={{ fontSize: '0.9rem', color: 'var(--text-main)', fontWeight: 500, lineHeight: 1.4, marginBottom: '0.25rem' }}>{item.title}</h5>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                          Publisher: <strong style={{ color: 'var(--text-muted)' }}>{item.publisher}</strong> • {new Date(item.publishTime).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <Link2 size={16} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
                  </a>
                ))
              ) : (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)' }}>No recent headlines found.</div>
              )}
            </div>

            {webResearch && webResearch.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                <h4 style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>Live Web Research Sources</h4>
                {webResearch.map((item, idx) => (
                  <a key={idx} href={item.url} target="_blank" rel="noopener noreferrer" className="glass-card glass-card-interactive" style={{ padding: '1rem', display: 'block', textDecoration: 'none' }}>
                    <h5 style={{ fontSize: '0.9rem', color: 'var(--text-main)', fontWeight: 500, marginBottom: '0.35rem' }}>{item.title}</h5>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', lineHeight: 1.4 }}>{item.content}</p>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Chat */}
        {activeTab === 'chat' && (
          <div className="animate-fade" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <HelpCircle size={18} className="log-icon" /> Ask the Investment Board
              </h3>
              <p style={{ fontSize: '0.85rem' }}>
                Have questions about the analysis, competitive advantages, or debt structure? Ask our simulated investment committee below:
              </p>
            </div>
            <ChatBox report={report} geminiApiKey={geminiApiKey} />
          </div>
        )}
      </div>
    </div>
  );
}
