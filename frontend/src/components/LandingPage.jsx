import React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen, Target, Users, Sparkles, LayoutDashboard,
  ArrowRight, ShieldCheck, LineChart,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Target,
    title: 'Investment Scorecard',
    desc: 'Every company is scored 0-100 across Financial Health, Growth, Profitability, Valuation, Moat, Management, and Risk - plus one overall conviction score.',
  },
  {
    icon: LayoutDashboard,
    title: 'SWOT Analysis',
    desc: 'Strengths, weaknesses, opportunities, and threats, generated automatically from the same research pass that builds the thesis.',
  },
  {
    icon: Users,
    title: 'Competitor Comparison',
    desc: 'The committee names real competitors and pulls their revenue, EPS, P/E, and ROE into a side-by-side table.',
  },
  {
    icon: Sparkles,
    title: 'AI Explain',
    desc: 'Confused by a ratio? Tap Explain and get a plain-English, jargon-free breakdown of what that specific number means for that specific company.',
  },
  {
    icon: LineChart,
    title: 'Deep Charts',
    desc: 'Price history, EPS trend, margin trend, free cash flow, debt, analyst ratings, and ownership - not just a revenue bar chart.',
  },
  {
    icon: ShieldCheck,
    title: 'Full Transparency',
    desc: 'Every step - ticker resolution, financials, news, web research, analysis, and the committee vote - streams live so you see exactly how the verdict was reached.',
  },
];

export default function LandingPage() {
  return (
    <div className="app-container animate-fade" style={{ gap: '3rem' }}>
      {/* Nav */}
      <header style={{ padding: '0.5rem 0.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div style={{
            background: 'var(--bg-navy)', width: '36px', height: '36px', borderRadius: '10px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-inverse)', flexShrink: 0,
          }}>
            <BookOpen size={18} />
          </div>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 800, fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' }}>
            Altuni Research Desk
          </h1>
        </div>
        <Link to="/research" className="btn-primary" style={{ textDecoration: 'none', padding: '0.6rem 1.3rem', fontSize: '0.85rem' }}>
          Open the Desk
        </Link>
      </header>

      {/* Hero */}
      <div className="hero-panel" style={{ padding: '4.5rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '1.75rem' }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(255,255,255,0.55)',
          padding: '0.4rem 0.9rem', borderRadius: 'var(--radius-pill)', fontSize: '0.75rem', fontWeight: 600, color: 'var(--bg-navy)',
        }}>
          <Sparkles size={13} /> Autonomous AI investment committee
        </span>

        <h2 style={{ fontSize: '2.6rem', fontWeight: 800, fontFamily: 'var(--font-display)', maxWidth: '720px', lineHeight: 1.15, color: 'var(--text-main)' }}>
          Give it a company name.<br />Get a full research file back.
        </h2>

        <p style={{ fontSize: '1.05rem', color: 'var(--text-muted)', maxWidth: '600px' }}>
          Altuni Research Desk pulls live financials, news, and web research on any public company,
          then convenes a simulated investment committee that scores it, weighs the bull and bear case,
          compares it to its competitors, and renders an INVEST, PASS, or HOLD verdict - reasoning included.
        </p>

        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link to="/research" className="btn-primary" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.95rem', padding: '0.85rem 1.8rem' }}>
            Start Researching <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {/* Features */}
      <div>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-display)' }}>What's in every report</h3>
          <p style={{ color: 'var(--text-muted)', maxWidth: '520px', margin: '0.5rem auto 0' }}>
            Six things a good research note needs, generated automatically for any ticker.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }}>
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            const dark = i % 3 === 1; // alternate one dark card per row, echoing the reference layout
            return (
              <div
                key={f.title}
                className="glass-card"
                style={{
                  padding: '1.5rem',
                  background: dark ? 'var(--bg-navy)' : 'var(--bg-surface)',
                  border: dark ? 'none' : undefined,
                }}
              >
                <div style={{
                  width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: dark ? 'rgba(255,255,255,0.1)' : 'var(--color-primary-glow)',
                  color: dark ? 'var(--text-inverse)' : 'var(--color-primary)',
                  marginBottom: '1rem',
                }}>
                  <Icon size={18} />
                </div>
                <h4 style={{ fontSize: '1rem', marginBottom: '0.5rem', color: dark ? 'var(--text-inverse)' : 'var(--text-main)' }}>{f.title}</h4>
                <p style={{ fontSize: '0.85rem', lineHeight: 1.55, color: dark ? 'var(--text-inverse-muted)' : 'var(--text-muted)' }}>{f.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* How it works strip */}
      <div className="glass-card" style={{ padding: '2rem', display: 'flex', flexWrap: 'wrap', gap: '2rem', justifyContent: 'space-between' }}>
        {[
          { step: '01', label: 'Name a company', desc: 'Type any public company or ticker.' },
          { step: '02', label: 'The desk researches', desc: 'Financials, news, web research, and reference photos are pulled live.' },
          { step: '03', label: 'The committee votes', desc: 'A scorecard, SWOT, bull/bear case, and competitor table are built.' },
          { step: '04', label: 'You get the verdict', desc: 'INVEST, PASS, or HOLD - with the full reasoning attached.' },
        ].map((s) => (
          <div key={s.step} style={{ flex: '1 1 200px' }}>
            <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-primary)', fontSize: '0.8rem', marginBottom: '0.4rem' }}>{s.step}</div>
            <h5 style={{ fontSize: '0.95rem', marginBottom: '0.3rem' }}>{s.label}</h5>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{s.desc}</p>
          </div>
        ))}
      </div>

      {/* Bottom CTA */}
      <div style={{ textAlign: 'center', padding: '2rem 0 1rem' }}>
        <h3 style={{ fontSize: '1.4rem', marginBottom: '1rem' }}>Ready to open a file?</h3>
        <Link to="/research" className="btn-primary" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.95rem', padding: '0.85rem 1.8rem' }}>
          Go to the Research Desk <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
