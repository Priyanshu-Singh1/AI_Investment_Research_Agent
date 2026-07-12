import { StateGraph, START, END, Annotation } from "@langchain/langgraph";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import {
  resolveTicker,
  fetchStockFinancials,
  fetchStockNews,
  fetchHistoricalPrices,
  fetchWebResearch,
  fetchCompanyImages,
  fetchCompetitorSnapshot,
} from "./tools.js";

// Centralized model name so it's easy to bump when Google deprecates a
// version. Overridable via GEMINI_MODEL so no code change is needed if
// Google ships a newer model. Defaults to a currently-supported GA model.
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

// Define the Graph State using Annotation
const AgentState = Annotation.Root({
  companyName: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  ticker: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  financials: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  news: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  webResearch: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  images: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  geminiApiKey: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  tavilyApiKey: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  analysis: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  decision: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  competitors: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  chartData: Annotation({
    reducer: (x, y) => y ?? x,
  }),
  onLog: Annotation({
    reducer: (x, y) => y ?? x,
  }),
});

// Helper to log state changes
const sendLog = (state, message) => {
  if (state.onLog) {
    state.onLog(message);
  }
  console.log(`[Agent Log] ${message}`);
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Extracts the server-suggested retry delay (in ms) from a Gemini 429 error,
 * e.g. `"retryDelay":"29s"` in the error body, or "Please retry in 29.6s".
 * Falls back to a sensible default if it can't find one.
 */
function getRetryDelayMs(error, fallbackMs) {
  const message = error?.message || "";
  const retryDelayMatch = message.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  if (retryDelayMatch) return Math.ceil(parseFloat(retryDelayMatch[1]) * 1000) + 1000;

  const retryInMatch = message.match(/retry in ([\d.]+)s/i);
  if (retryInMatch) return Math.ceil(parseFloat(retryInMatch[1]) * 1000) + 1000;

  return fallbackMs;
}

/**
 * Wraps a Gemini `model.invoke(...)` call with automatic retry/backoff for
 * 429 (rate limit) errors, which are common on the free tier (5 requests/min).
 * Respects the server's suggested `retryDelay` when present.
 */
async function invokeWithRetry(model, prompt, state, maxRetries = 3) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await model.invoke(prompt);
    } catch (error) {
      lastError = error;
      const isRateLimit =
        error?.message?.includes("429") ||
        error?.message?.toLowerCase().includes("too many requests") ||
        error?.message?.toLowerCase().includes("quota");

      if (!isRateLimit || attempt === maxRetries) {
        throw error;
      }

      const waitMs = getRetryDelayMs(error, 15000 * (attempt + 1));
      sendLog(
        state,
        `Gemini free-tier rate limit hit. Waiting ${Math.round(waitMs / 1000)}s before retrying (attempt ${attempt + 1}/${maxRetries})...`,
      );
      await sleep(waitMs);
    }
  }
  throw lastError;
}

/**
 * Node 1: Resolves the company name to a stock ticker
 */
async function resolveTickerNode(state) {
  const query = state.companyName;
  sendLog(state, `Resolving stock ticker symbol for "${query}"...`);

  const tickerInfo = await resolveTicker(query);
  sendLog(
    state,
    `Successfully resolved: "${query}" -> ${tickerInfo.symbol} (${tickerInfo.name})`,
  );

  return {
    ticker: tickerInfo.symbol,
    companyName: tickerInfo.name,
  };
}

/**
 * Node 2: Fetches stock financials, ratios, profile, and historical chart data
 */
async function fetchFinancialsNode(state) {
  const ticker = state.ticker;
  sendLog(
    state,
    `Fetching financial statements, ratios, and profile for ${ticker}...`,
  );

  const financials = await fetchStockFinancials(ticker);
  sendLog(
    state,
    `Successfully fetched financials. Market Cap: $${(financials.marketCap / 1e9).toFixed(2)}B, Current Price: $${financials.price}`,
  );

  if (financials.extendedCharts?.historicalStatementsAvailable === false) {
    sendLog(
      state,
      `Note: Yahoo Finance did not return multi-year income/cash-flow/balance-sheet history for ${ticker} - the Net Income, FCF, and Debt trend charts may be limited to a single data point.`,
    );
  }

  sendLog(
    state,
    `Fetching 1-year historical stock price data for ${ticker}...`,
  );
  const chartData = await fetchHistoricalPrices(ticker, "1y");
  sendLog(
    state,
    `Fetched ${chartData.length} historical price data points for charting.`,
  );

  return {
    financials,
    chartData,
  };
}

/**
 * Node 3: Fetches news for the stock
 */
async function fetchNewsNode(state) {
  const ticker = state.ticker;
  sendLog(
    state,
    `Retrieving latest market news and analyst sentiment for ${ticker}...`,
  );

  const news = await fetchStockNews(ticker);
  sendLog(state, `Found ${news.length} recent news articles for ${ticker}.`);

  return {
    news,
  };
}

/**
 * Node 3.5: Optional live web research pass via Tavily (skipped gracefully
 * if no Tavily API key was supplied by the user).
 */
async function webResearchNode(state) {
  const name = state.companyName;
  const tavilyApiKey = state.tavilyApiKey;

  if (!tavilyApiKey) {
    sendLog(
      state,
      `Skipping live web research (no Tavily API key provided) - continuing with Yahoo Finance data only.`,
    );
    return { webResearch: [] };
  }

  sendLog(state, `Running live web research for "${name}" via Tavily...`);
  const webResearch = await fetchWebResearch(name, tavilyApiKey);
  sendLog(
    state,
    `Retrieved ${webResearch.length} web research sources for additional context.`,
  );

  return { webResearch };
}

/**
 * Node 3.75: Fetches a few real photographs of the company (HQ, campus,
 * storefronts) from Wikimedia Commons for the report's image strip.
 */
async function fetchImagesNode(state) {
  const name = state.companyName;
  sendLog(state, `Looking up reference photographs of "${name}"...`);
  const images = await fetchCompanyImages(name);
  sendLog(
    state,
    images.length > 0
      ? `Found ${images.length} reference photograph(s) for the report.`
      : `No reference photographs found - continuing without an image strip.`,
  );
  return { images };
}

/**
 * Node 4: Performs financial and qualitative analysis using Gemini LLM
 */
async function analyzeNode(state) {
  const ticker = state.ticker;
  const name = state.companyName;
  const financials = state.financials;
  const news = state.news;
  const webResearch = state.webResearch || [];
  const apiKey = state.geminiApiKey;

  sendLog(
    state,
    `Analyzing financial ratios, growth trend, and qualitative factors for ${ticker}...`,
  );

  const model = new ChatGoogleGenerativeAI({
    apiKey: apiKey,
    model: GEMINI_MODEL,
    temperature: 0.2,
  });

  const prompt = `You are a Senior Equity Research Analyst. Perform a detailed investment analysis on the following stock:
Company Name: ${name} (${ticker})
Sector: ${financials.sector} | Industry: ${financials.industry}
Current Price: $${financials.price} | Market Cap: $${(financials.marketCap / 1e9).toFixed(2)}B
Valuation Multiples:
- Trailing P/E: ${financials.trailingPE || "N/A"}
- Forward P/E: ${financials.forwardPE || "N/A"}
- P/S: ${financials.priceToSales || "N/A"}
- P/B: ${financials.priceToBook || "N/A"}
- PEG Ratio: ${financials.pegRatio || "N/A"}
- EV/EBITDA: ${financials.enterpriseToEbitda || "N/A"}

Profitability & Solvency:
- Profit Margin: ${financials.profitMargin ? (financials.profitMargin * 100).toFixed(2) + "%" : "N/A"}
- Operating Margin: ${financials.operatingMargin ? (financials.operatingMargin * 100).toFixed(2) + "%" : "N/A"}
- ROE: ${financials.returnOnEquity ? (financials.returnOnEquity * 100).toFixed(2) + "%" : "N/A"}
- Debt/Equity Ratio: ${financials.debtToEquity || "N/A"}
- Current Ratio: ${financials.currentRatio || "N/A"}
- Free Cash Flow: $${financials.freeCashFlow ? (financials.freeCashFlow / 1e6).toFixed(2) + "M" : "N/A"}

Recent Financial Highlights:
${financials.annualEarnings.length > 0 ? JSON.stringify(financials.annualEarnings, null, 2) : "No yearly earnings history available."}

Recent News & Sentiment:
${news.map((item, index) => `${index + 1}. ${item.title} (Publisher: ${item.publisher})`).join("\n") || "No recent news articles found."}

${
  webResearch.length > 0
    ? `Live Web Research (analyst commentary, competitive context, recent developments):
${webResearch.map((item, index) => `${index + 1}. ${item.title} - ${item.content}`).join("\n")}
`
    : ""
}
Business Summary:
${financials.businessSummary}

Provide your analysis. Break it down into:
1. QUANTITATIVE ANALYSIS: Evaluate profitability, debt health, and growth trajectory.
2. VALUATION ASSESSMENT: Comment on whether the stock is undervalued, fairly valued, or overvalued.
3. QUALITATIVE ASSESSMENT: Analyze its competitive advantage (moat) and industry tailwinds.
4. HEADWINDS & RED FLAGS: Identify potential risks based on news, web research, and financials.

Keep it structured and data-driven. Do not make recommendation yet.`;

  const response = await invokeWithRetry(model, prompt, state);
  sendLog(state, `Completed quantitative and qualitative analyst assessment.`);

  return {
    analysis: response.content,
  };
}

/**
 * Node 5: Concludes investment decision (INVEST, PASS, HOLD) and confidence
 */
async function decisionNode(state) {
  const ticker = state.ticker;
  const name = state.companyName;
  const financials = state.financials;
  const analysis = state.analysis;
  const apiKey = state.geminiApiKey;

  sendLog(
    state,
    `Confronting investment committee to make final decision for ${ticker}...`,
  );

  const model = new ChatGoogleGenerativeAI({
    apiKey: apiKey,
    model: GEMINI_MODEL,
    temperature: 0.1,
  });

  const prompt = `You are the Investment Committee Board at Altuni Labs. Review the financial research and analyst report for ${name} (${ticker}):

Analyst Assessment:
${analysis}

Key Ratios:
- P/E: ${financials.trailingPE || "N/A"}
- Forward P/E: ${financials.forwardPE || "N/A"}
- Debt/Equity: ${financials.debtToEquity || "N/A"}
- Profit Margin: ${financials.profitMargin ? (financials.profitMargin * 100).toFixed(2) + "%" : "N/A"}
- Return on Equity (ROE): ${financials.returnOnEquity ? (financials.returnOnEquity * 100).toFixed(2) + "%" : "N/A"}

Reach a final consensus decision:
1. Decision: One of "INVEST", "PASS", or "HOLD".
2. Confidence Score: A rating from 0 to 100 representing your conviction.
3. Recommended Portfolio Weight: A suggested percentage allocation (0% to 10% maximum).
4. Executive Summary: A concise 3-4 sentence investment thesis.
5. Bull Case (Strengths): Exactly 3 key positive points.
6. Bear Case (Weaknesses): Exactly 3 key counter-arguments or drawbacks.
7. Risks & Red Flags: Exactly 3 major risks to watch.
8. Investment Scorecard: Score each category from 0 to 100 based on the evidence above:
   - financialHealth: balance sheet strength, liquidity, solvency
   - growth: revenue/earnings growth trajectory
   - profitability: margins and returns on capital
   - valuation: how attractively priced the stock is (higher score = cheaper/more attractive, NOT higher price)
   - competitiveMoat: durability of competitive advantage
   - management: capital allocation and execution track record (use industry reputation if specific data is unavailable)
   - risk: score this as "safety" (higher score = LOWER risk)
   Also compute "overall" as a weighted average reflecting your overall conviction.
9. SWOT Analysis: 2-4 short bullet points each for strengths, weaknesses, opportunities, and threats. These may overlap with the bull/bear case but should be phrased as standalone SWOT items.
10. Competitors: Name up to 3 real, publicly-traded direct competitors. For each, give its company name and best-guess stock ticker symbol (as traded on a major exchange). If you are not confident of a ticker, give your best guess anyway - it will be verified separately.

You MUST respond strictly with a valid JSON object matching this schema. Do not include markdown formatting like \`\`\`json or \`\`\`. Return ONLY raw JSON:
{
  "recommendation": "INVEST" | "PASS" | "HOLD",
  "confidence": 85,
  "allocation": 5.0,
  "executiveSummary": "Text here...",
  "bullCase": ["Point 1", "Point 2", "Point 3"],
  "bearCase": ["Point 1", "Point 2", "Point 3"],
  "risks": ["Point 1", "Point 2", "Point 3"],
  "scorecard": {
    "financialHealth": 85,
    "growth": 80,
    "profitability": 75,
    "valuation": 60,
    "competitiveMoat": 90,
    "management": 80,
    "risk": 70,
    "overall": 78
  },
  "swot": {
    "strengths": ["Point 1", "Point 2"],
    "weaknesses": ["Point 1", "Point 2"],
    "opportunities": ["Point 1", "Point 2"],
    "threats": ["Point 1", "Point 2"]
  },
  "competitors": [
    { "name": "Competitor Inc.", "ticker": "XXXX" }
  ]
}`;

  const response = await invokeWithRetry(model, prompt, state);

  // Clean JSON response (sometimes LLMs wrap JSON in backticks despite instructions)
  let cleanJsonContent = response.content.trim();
  if (cleanJsonContent.startsWith("```json")) {
    cleanJsonContent = cleanJsonContent.substring(7);
  }
  if (cleanJsonContent.startsWith("```")) {
    cleanJsonContent = cleanJsonContent.substring(3);
  }
  if (cleanJsonContent.endsWith("```")) {
    cleanJsonContent = cleanJsonContent.substring(
      0,
      cleanJsonContent.length - 3,
    );
  }
  cleanJsonContent = cleanJsonContent.trim();

  let decisionObj;
  try {
    decisionObj = JSON.parse(cleanJsonContent);
    sendLog(
      state,
      `Committee reached consensus: Recommendation is ${decisionObj.recommendation} (Confidence: ${decisionObj.confidence}%)`,
    );
  } catch (error) {
    sendLog(
      state,
      `Warning: Failed to parse committee JSON. Creating fallback decision structure.`,
    );
    console.error("JSON parsing error:", cleanJsonContent);
    decisionObj = {
      recommendation: "HOLD",
      confidence: 50,
      allocation: 1.0,
      executiveSummary:
        "Analysis completed but decision structure could not be parsed. Defaulting to HOLD recommendation.",
      bullCase: [
        "Strong market capitalization",
        "Global presence",
        "High liquidity",
      ],
      bearCase: [
        "Valuation complexity",
        "Market volatility",
        "Regulatory changes",
      ],
      risks: [
        "Economic downturns",
        "Increasing competition",
        "Execution risks",
      ],
      scorecard: {
        financialHealth: 50,
        growth: 50,
        profitability: 50,
        valuation: 50,
        competitiveMoat: 50,
        management: 50,
        risk: 50,
        overall: 50,
      },
      swot: {
        strengths: ["Established market position"],
        weaknesses: ["Analysis inconclusive"],
        opportunities: ["Further research recommended"],
        threats: ["Analysis inconclusive"],
      },
      competitors: [],
    };
  }

  // Clamp scorecard values defensively in case the model returns something
  // out of range or non-numeric.
  if (decisionObj.scorecard) {
    const clamp = (v) => (typeof v === "number" && !Number.isNaN(v) ? Math.max(0, Math.min(100, Math.round(v))) : 50);
    const sc = decisionObj.scorecard;
    decisionObj.scorecard = {
      financialHealth: clamp(sc.financialHealth),
      growth: clamp(sc.growth),
      profitability: clamp(sc.profitability),
      valuation: clamp(sc.valuation),
      competitiveMoat: clamp(sc.competitiveMoat),
      management: clamp(sc.management),
      risk: clamp(sc.risk),
      overall: clamp(sc.overall),
    };
  }

  return {
    decision: decisionObj,
  };
}

/**
 * Node 6: Resolves and fetches a lightweight financial snapshot for each
 * competitor the committee named, to power the side-by-side comparison
 * table. Runs after the decision so we know which competitors to look up.
 */
async function fetchCompetitorsNode(state) {
  const suggested = state.decision?.competitors || [];

  if (suggested.length === 0) {
    sendLog(state, `Committee did not name specific competitors - skipping comparison table.`);
    return { competitors: [] };
  }

  sendLog(state, `Looking up ${suggested.length} competitor(s) for comparison: ${suggested.map((c) => c.name).join(", ")}...`);

  const results = await Promise.all(
    suggested.slice(0, 3).map(async (comp) => {
      try {
        // Resolve in case the LLM's guessed ticker is slightly off (e.g.
        // missing exchange suffix) - resolveTicker corrects it via search.
        const resolved = await resolveTicker(comp.ticker || comp.name);
        const snapshot = await fetchCompetitorSnapshot(resolved.symbol);
        return snapshot;
      } catch (error) {
        console.error(`Could not resolve competitor "${comp.name}":`, error.message);
        return null;
      }
    }),
  );

  const competitors = results.filter(Boolean);
  sendLog(state, `Fetched comparison data for ${competitors.length} competitor(s).`);

  return { competitors };
}

// Build the state graph
const workflow = new StateGraph(AgentState)
  .addNode("resolveTicker", resolveTickerNode)
  .addNode("fetchFinancials", fetchFinancialsNode)
  .addNode("fetchNews", fetchNewsNode)
  .addNode("fetchWebResearch", webResearchNode)
  .addNode("fetchImages", fetchImagesNode)
  .addNode("analyze", analyzeNode)
  .addNode("finalDecision", decisionNode)
  .addNode("fetchCompetitors", fetchCompetitorsNode)
  .addEdge(START, "resolveTicker")
  .addEdge("resolveTicker", "fetchFinancials")
  .addEdge("fetchFinancials", "fetchNews")
  .addEdge("fetchNews", "fetchWebResearch")
  .addEdge("fetchWebResearch", "fetchImages")
  .addEdge("fetchImages", "analyze")
  .addEdge("analyze", "finalDecision")
  .addEdge("finalDecision", "fetchCompetitors")
  .addEdge("fetchCompetitors", END);

// Compile the graph
const agentApp = workflow.compile();

/**
 * Runs the investment agent pipeline.
 * @param {string} companyName - The target company to analyze.
 * @param {string} geminiApiKey - The user's Google Gemini API Key.
 * @param {string} tavilyApiKey - The user's Tavily API Key (optional).
 * @param {function} onLog - A callback function to receive progress updates.
 * @returns {Promise<object>} The final analysis and decision object.
 */
export async function runInvestmentAgent(
  companyName,
  geminiApiKey,
  tavilyApiKey = null,
  onLog = null,
) {
  if (!geminiApiKey) {
    throw new Error("Google Gemini API Key is required.");
  }

  const initialState = {
    companyName,
    geminiApiKey,
    tavilyApiKey,
    onLog,
    logs: [],
  };

  onLog && onLog("Initializing LangGraph investment workflow...");
  const finalState = await agentApp.invoke(initialState);
  onLog && onLog("Workflow complete! Synthesizing final report...");

  return {
    ticker: finalState.ticker,
    companyName: finalState.companyName,
    financials: finalState.financials,
    chartData: finalState.chartData,
    news: finalState.news,
    webResearch: finalState.webResearch || [],
    images: finalState.images || [],
    analysisText: finalState.analysis,
    decision: finalState.decision,
    competitors: finalState.competitors || [],
  };
}
