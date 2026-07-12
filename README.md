# Altuni Research Desk — AI Investment Research Agent

An autonomous investment research agent. Give it a company name; it pulls live
financials, news, and web research, then runs that through a simulated
investment committee that scores the company, weighs the bull and bear case,
compares it to its competitors, and renders an **INVEST / PASS / HOLD**
verdict — reasoning included.

Built for the InsideIIM × Altuni AI Labs take-home assignment, using the
required stack: **React (Vite) + Node/Express + LangChain.js/LangGraph.js**.

---

## Overview — what it does

Point it at any public company and it produces a full research file:

- **Live financials** — price, valuation multiples, profitability, solvency,
  and cash-flow ratios pulled from Yahoo Finance.
- **News + live web research** — recent headlines plus an optional Tavily
  web-search pass for qualitative context (analyst commentary, competitive
  positioning) that ticker-only news search misses.
- **Reference photographs** — real photos of the company's HQ/campus, pulled
  from Wikimedia Commons, shown as a captioned photo strip.
- **A committee verdict** — INVEST / PASS / HOLD, a confidence score, and a
  suggested portfolio allocation.
- **An Investment Scorecard** — 0–100 scores across Financial Health, Growth,
  Profitability, Valuation, Competitive Moat, Management, and Risk, plus an
  overall score.
- **SWOT analysis**, a **bull case / bear case**, and named **risks & red
  flags**.
- **Competitor comparison** — the committee names up to 3 real competitors;
  the app resolves their tickers and pulls revenue/EPS/P/E/ROE into a
  side-by-side table.
- **AI Explain** — click "Explain" next to any ratio for a jargon-free,
  beginner-friendly explanation of what that number means for that specific
  company.
- **Deep charts** — price history, EPS trend, operating margin trend, free
  cash flow trend, debt trend, analyst ratings trend, and insider/
  institutional ownership.
- **A follow-up chat** — ask the simulated committee questions about its own
  analysis.

The whole run streams live via Server-Sent Events, so you see each research
step (resolving the ticker, fetching financials, reading news, running web
research, analyzing, deliberating, comparing competitors) as it happens
rather than waiting on a spinner.

There are two pages: a **landing page** describing the product, and the
**Research Desk** itself (`/#/research`) where you run analyses.

---

## How to run it

### Requirements

- Node.js **18+** (uses native `fetch` and ES modules throughout)
- A free **Google Gemini API key** — [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
- Optional: a free **Tavily API key** — [tavily.com](https://tavily.com) (enables the live web-research step; the app works without it, just with a smaller research base)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:

```bash
PORT=5000
GEMINI_API_KEY=your_key_here        # required
GEMINI_MODEL=gemini-2.5-flash       # optional, this is the default
TAVILY_API_KEY=your_key_here        # optional — enables live web research
ALLOWED_ORIGIN=                     # optional — leave blank for local dev
```

```bash
npm start
# Server running on port 5000
```

Setting `GEMINI_API_KEY` in `backend/.env` means the frontend won't prompt
you for a key at all — it detects the key is already configured server-side.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env   # optional — defaults to http://localhost:5000 already
npm run dev
```

Open the URL Vite prints (typically `http://localhost:5173`). You'll land on
the landing page; click **Start Researching** to open the desk.

If you skipped setting `GEMINI_API_KEY` in the backend `.env`, the app will
prompt for a key via the Settings modal instead (stored in your browser's
`localStorage`, sent per-request — never written to disk on the server).

### 3. Try it

Type any public company name (e.g. "Tesla", "Reliance Industries", "Infosys")
and press Enter, or click one of the quick-start buttons.

---

## How it works — architecture

```
frontend/                      backend/
├─ src/                        ├─ server.js       Express API + SSE endpoint
│  ├─ App.jsx                  ├─ agent.js         LangGraph pipeline + prompts
│  │   (HashRouter shell)      └─ tools.js         Yahoo Finance / Tavily / 
│  ├─ components/                                  Wikimedia data-fetching tools
│  │   ├─ LandingPage.jsx
│  │   ├─ ResearchApp.jsx      (search, settings, SSE client)
│  │   └─ ReportView.jsx       (tabbed dashboard) + ScoreCard, SwotGrid,
│  │                            CompetitorTable, ExtendedCharts, ExplainButton,
│  │                            ImageSlideshow, ProgressTracer, ChatBox
```

### The research pipeline (LangGraph.js)

Each analysis run is a linear `StateGraph` — chosen over a parallel/branching
graph so that every step's progress can be streamed to the UI in a clear,
readable order (see *Key decisions* below for the trade-off):

```
resolveTicker → fetchFinancials → fetchNews → fetchWebResearch
    → fetchImages → analyze → finalDecision → fetchCompetitors
```

1. **resolveTicker** — turns a free-text company name into a verified ticker
   via Yahoo Finance search.
2. **fetchFinancials** — pulls valuation, profitability, solvency, and
   growth metrics, plus multi-year trend series (via Yahoo's
   `fundamentalsTimeSeries` endpoint — see below).
3. **fetchNews** — recent headlines for the ticker.
4. **fetchWebResearch** — optional live Tavily search pass (skipped
   gracefully if no Tavily key is set).
5. **fetchImages** — Wikimedia Commons search for real company photos.
6. **analyze** — Gemini, prompted with all of the above, writes a
   structured analyst note (quantitative, valuation, qualitative, and
   risk sections).
7. **finalDecision** — a second Gemini call, prompted as an investment
   committee, returns strict JSON: recommendation, confidence, allocation,
   executive summary, bull/bear case, risks, the 7-category scorecard,
   SWOT, and up to 3 named competitors.
8. **fetchCompetitors** — resolves each named competitor's ticker and pulls
   a lightweight snapshot (revenue, EPS, P/E, ROE) for the comparison table.

Every node calls a `sendLog()` helper that pushes a human-readable line to
the SSE stream (`GET /api/analyze/stream`), which is how the frontend's
`ProgressTracer` shows live progress instead of a blank loading state.

### Backend API surface

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Liveness check |
| `GET /api/config` | Tells the frontend whether `GEMINI_API_KEY`/`TAVILY_API_KEY` are already set server-side |
| `GET /api/search` | Yahoo Finance ticker autocomplete |
| `GET /api/analyze/stream` | SSE stream of the full research pipeline for a company |
| `POST /api/chat` | Follow-up Q&A against the completed report |
| `POST /api/explain` | Beginner-friendly explanation of a single metric (server-cached per metric+company) |

### Resilience

- Gemini calls (`agent.js` and `server.js`) auto-retry on 429s, reading
  Google's own suggested `retryDelay` from the error rather than guessing.
- Yahoo Finance calls degrade gracefully — a missing image, a missing news
  article, or missing historical-statement data reduces what's shown rather
  than failing the whole report.

### Frontend

- **Routing**: `react-router-dom` with `HashRouter` (URLs like `/#/research`)
  specifically so the app works on any static host (e.g. Vercel) without
  needing a server-side rewrite rule for client-side routes.
- **Dashboard**: only the company header and a Recommendation/Confidence/
  Overall-Score strip are always visible; everything else lives in 7 tabs
  (Overview, Financials, Valuation, Charts, Competitors, News, Chat) so a
  single long report doesn't turn into an unreadable wall of text.
- **Design system**: a light, rounded, periwinkle-and-navy visual language
  (CSS custom properties in `index.css`) — Plus Jakarta Sans for type, a
  handful of solid-color tokens, no per-component hardcoded colors.

---

## Key decisions & trade-offs

- **Sequential LangGraph pipeline, not parallelized.** Financials, news, web
  research, and images *could* fetch concurrently to cut latency. I kept it
  linear so each step's SSE log line arrives in a predictable, readable
  order and so a later step's prompt can freely reference earlier state
  without coordination logic. Trade-off: a run takes longer than it
  strictly needs to.

- **Yahoo Finance via `yahoo-finance2` (unofficial) instead of a paid data
  API.** Free and needs no key, which matters for a take-home a reviewer
  should be able to run immediately. Trade-off: it's an unofficial API with
  no SLA. I hit this directly — Yahoo deprecated the classic
  `incomeStatementHistory` / `balanceSheetHistory` / `cashflowStatementHistory`
  modules in Nov 2024, which silently broke the Net Income, FCF, and Debt
  trend charts. Fixed by migrating those three charts to Yahoo's newer
  `fundamentalsTimeSeries` endpoint, with a single-point fallback and an
  explicit "Yahoo doesn't publish full history for this company" note when
  even that comes up short, rather than a chart that just looks broken.

- **Tavily web research is optional, not required.** The report is usable
  with Yahoo Finance + news alone; Tavily adds a qualitative layer on top.
  Making it optional (and gracefully skipped without a key) keeps the
  barrier to running the app low while still rewarding anyone who adds a
  key with a materially better report.

- **Wikimedia Commons for company photos, not a stock-photo API.** Free, no
  key, no rate limit to manage. Trade-off: photo relevance and quality
  varies — smaller or less-documented companies may get thin or no
  results, which the UI handles by simply hiding the photo strip.

- **A single LLM provider (Gemini, via LangChain).** Simpler to build,
  configure, and reason about than a multi-provider setup, and Gemini's
  free tier means a reviewer can run this without a credit card. Trade-off:
  the free tier caps at 5 requests/minute, and each report now makes 2
  Gemini calls (analyst note + committee decision) plus any on-demand
  Explain calls — I added retry-with-backoff to absorb this, but a heavy
  test session will still occasionally wait ~30s mid-run.

- **Strict JSON output from the committee call, not free text.** The
  scorecard, SWOT, and competitor list all need to render as structured UI,
  not prose. I prompt Gemini for raw JSON matching an explicit schema, with
  server-side clamping (scores forced into 0–100) and a hand-written
  fallback object if parsing fails, so a malformed response degrades to a
  neutral "HOLD, 50/100 everywhere" report instead of crashing the run.

- **Competitors are LLM-suggested, then verified, not from a curated
  database.** This lets the app compare *any* company against its actual
  competitors without maintaining a mapping table, but ticker guesses are
  occasionally wrong or stale — each suggestion is re-resolved through
  Yahoo's own search before being trusted, and unresolvable ones are
  silently dropped rather than shown as broken rows.

- **No database or accounts.** API keys and recent-search history live in
  the browser's `localStorage`; the `/api/explain` cache is in-memory and
  resets on server restart. Appropriate for a single-user demo tool;
  wouldn't scale to multiple users sharing one backend deployment.

### What I left out

- **A true historical dividend-payment chart.** Yahoo doesn't expose a clean
  multi-year dividend series through any module `yahoo-finance2` currently
  supports well — I show dividend yield/rate as a snapshot in the Valuation
  tab instead of pretending to chart something I can't reliably fetch.
- **Authentication / multi-user support.**
- **Persistent storage of past reports** (beyond the client-side "recent
  searches" list).
- **PDF/export of a report.**
- **Automated tests.** I relied on manual boot checks, `node --check`,
  `oxlint`, and `vite build` after each change rather than a test suite —
  reasonable for the assignment's timeframe, not for production.
- **Parallelizing the LangGraph pipeline** (see above).

---

## Example runs

I don't have a live Gemini/Tavily key configured in the environment I built
this in, and my sandbox's outbound network is restricted in a way that
blocks a real end-to-end run from here (I confirmed the *code path* is
correct by reaching real Yahoo Finance servers during debugging, but
couldn't complete a full authenticated run). Rather than fabricate example
output, here's exactly what a real run produces, structurally, plus how to
generate your own in under a minute:

```bash
# with the backend and frontend both running (see "How to run it")
# open http://localhost:5173, click "Start Researching", then try:
Apple Inc.
NVIDIA Corporation
Tata Consultancy Services
```

Each run streams progress like:

```
Resolving ticker for "Apple Inc."...
Resolved to AAPL (Apple Inc.) on NASDAQ.
Fetching financial data for AAPL...
Successfully fetched financials. Market Cap: $3.42T, Current Price: $257.31
Fetching recent news for AAPL...
Found 8 relevant news articles.
Running live web research for "Apple Inc." via Tavily...
Retrieved 6 web research sources for additional context.
Looking up reference photographs of "Apple Inc."...
Found 4 reference photograph(s) for the report.
Analyzing financial ratios, growth trend, and qualitative factors for AAPL...
Completed quantitative and qualitative analyst assessment.
Convening investment committee for final decision...
Looking up 3 competitor(s) for comparison: Samsung Electronics, Alphabet Inc., Microsoft Corporation...
Fetched comparison data for 3 competitor(s).
```

...and lands on a report with a verdict pill (e.g. `HOLD`, confidence
`68%`), an Overall Score (e.g. `76/100`), the 7-category scorecard, SWOT
grid, bull/bear case, a competitor table against the names above, and the
Financials/Valuation/Charts/News/Chat tabs fully populated.

If you'd like, run it locally and paste me the output — I'm happy to help
interpret or refine anything it produces for specific companies.

---

## What I would improve with more time

1. **Parallelize the LangGraph pipeline** where steps are independent
   (financials, news, web research, and images don't depend on each other)
   to cut wall-clock time per report significantly.
2. **A persistence layer** (even just SQLite) so past reports are saved and
   revisitable, not just the last few names in `localStorage`.
3. **Multi-provider LLM support** (fallback from Gemini to another provider
   on sustained rate-limiting) so a heavy testing session doesn't stall.
4. **Real dividend history**, sourced from a provider that actually exposes
   it, rather than the current snapshot-only view.
5. **PDF export** of a finished report — the most natural "deliverable"
   format for something framed as a research note.
6. **Automated tests** around the LangGraph nodes (especially the JSON
   parsing/fallback logic for the committee decision) and a couple of
   frontend smoke tests, so future changes don't silently regress the way
   the `validateResult` option-shape bug did during development.
7. **A confidence-weighted competitor selection** — right now the LLM's
   3 named competitors are trusted as-is (after ticker verification); with
   more time I'd cross-check them against Yahoo's own sector/industry
   classification for the target company.
