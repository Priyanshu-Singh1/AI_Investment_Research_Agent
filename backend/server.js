import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { runInvestmentAgent } from "./agent.js";
import yahooFinance from "yahoo-finance2";
import { ChatGoogleGenerativeAI as LangChainGemini } from "@langchain/google-genai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getRetryDelayMs(error, fallbackMs) {
  const message = error?.message || "";
  const retryDelayMatch = message.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  if (retryDelayMatch) return Math.ceil(parseFloat(retryDelayMatch[1]) * 1000) + 1000;
  const retryInMatch = message.match(/retry in ([\d.]+)s/i);
  if (retryInMatch) return Math.ceil(parseFloat(retryInMatch[1]) * 1000) + 1000;
  return fallbackMs;
}

// Retries a Gemini call on 429 (rate limit) errors, common on the free tier
// (5 requests/min). Respects the server's suggested retryDelay when present.
async function invokeWithRetry(model, messages, maxRetries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await model.invoke(messages);
    } catch (error) {
      lastError = error;
      const isRateLimit =
        error?.message?.includes("429") ||
        error?.message?.toLowerCase().includes("too many requests") ||
        error?.message?.toLowerCase().includes("quota");
      if (!isRateLimit || attempt === maxRetries) throw error;
      await sleep(getRetryDelayMs(error, 15000 * (attempt + 1)));
    }
  }
  throw lastError;
}

app.use(cors());
app.use(express.json());

// Basic health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date() });
});

app.get("/api/config", (req, res) => {
  res.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    tavilyConfigured: Boolean(process.env.TAVILY_API_KEY),
  });
});

/**
 * Autocomplete / Search Tickers API
 */
app.get("/api/search", async (req, res) => {
  const query = req.query.q;
  if (!query || query.trim().length < 2) {
    return res.json([]);
  }

  try {
    const results = await yahooFinance.search(query);
    const suggestions = (results.quotes || [])
      .filter((q) => q.quoteType === "EQUITY")
      .map((q) => ({
        symbol: q.symbol,
        name: q.longname || q.shortname || q.symbol,
        exchange: q.exchange,
        type: q.quoteType,
      }))
      .slice(0, 8); // return top 8 matching equities

    res.json(suggestions);
  } catch (error) {
    console.error(`Search error for query "${query}":`, error);
    res.status(500).json({ error: "Search failed", details: error.message });
  }
});

/**
 * Streaming Investment Research Agent API (SSE)
 */
app.get("/api/analyze/stream", async (req, res) => {
  const { company, geminiKey, tavilyKey } = req.query;

  if (!company) {
    return res.status(400).json({ error: "Company parameter is required." });
  }

  const apiKey = geminiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(400).json({
      error: "Google Gemini API Key is required. Please set it in Settings.",
    });
  }

  // Setup Server-Sent Events headers
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "Content-Encoding": "none",
  });

  // Keep connection alive with periodic heartbeats
  const heartbeatInterval = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 15000);

  const sendSSE = (type, data) => {
    res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);
  };

  try {
    sendSSE("log", {
      message: "SSE connection established. Starting research agent...",
    });

    const report = await runInvestmentAgent(
      company,
      apiKey,
      tavilyKey || null,
      (logMessage) => {
        sendSSE("log", { message: logMessage });
      },
    );

    // Send final report
    sendSSE("report", { report });
    sendSSE("log", { message: "All done! Report successfully generated." });
    res.write("data: [DONE]\n\n");
  } catch (error) {
    console.error("Agent analysis failed:", error);
    sendSSE("error", {
      message: error.message || "An error occurred during analysis.",
    });
  } finally {
    clearInterval(heartbeatInterval);
    res.end();
  }
});

/**
 * Conversational follow-up Q&A API
 */
app.post("/api/chat", async (req, res) => {
  const { messages, context, geminiKey } = req.body;

  const apiKey = geminiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(400).json({
      error: "Google Gemini API Key is required. Please set it in Settings.",
    });
  }

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Messages history is required." });
  }

  try {
    // Instantiate LangChain Gemini model for conversation
    const model = new LangChainGemini({
      apiKey: apiKey,
      model: GEMINI_MODEL,
      temperature: 0.3,
    });

    // Format chat history for LLM
    const formattedMessages = [
      {
        role: "system",
        content: `You are the AI Investment Research Agent at Altuni Labs that just analyzed the stock: ${context.companyName} (${context.ticker}).
Below is the summary of the analysis decision and metrics:
Recommendation: ${context.decision.recommendation} (Confidence: ${context.decision.confidence}%)
Allocation: ${context.decision.allocation}% of portfolio
Executive Thesis Summary: ${context.decision.executiveSummary}

Key stats:
- Current price: $${context.financials.price}
- Trailing P/E: ${context.financials.trailingPE || "N/A"}
- Forward P/E: ${context.financials.forwardPE || "N/A"}
- Debt/Equity: ${context.financials.debtToEquity || "N/A"}
- Profit Margin: ${context.financials.profitMargin ? (context.financials.profitMargin * 100).toFixed(2) + "%" : "N/A"}

Analyst Report context:
${context.analysisText}

Answer the user's follow-up questions about this company, its financials, risks, and business moat. Be objective, professional, and data-driven. Highlight any risks when asked, and refer to the financial data. Always speak in the first person plural as the Research Board.`,
      },
    ];

    // Append last 10 messages of history
    const history = messages.slice(-10).map((msg) => ({
      role: msg.sender === "user" ? "user" : "assistant",
      content: msg.text,
    }));

    formattedMessages.push(...history);

    // Call LLM (auto-retries once/twice on Gemini free-tier rate limits)
    const response = await invokeWithRetry(model, formattedMessages);

    res.json({
      text: response.content,
    });
  } catch (error) {
    console.error("Chat error:", error);
    const isRateLimit =
      error?.message?.includes("429") ||
      error?.message?.toLowerCase().includes("too many requests") ||
      error?.message?.toLowerCase().includes("quota");

    res.status(isRateLimit ? 429 : 500).json({
      error: isRateLimit
        ? "Gemini free-tier rate limit reached (5 requests/min). Please wait a minute and try again."
        : "Failed to process chat message",
      details: error.message,
    });
  }
});

/**
 * Beginner-friendly "Explain this metric" endpoint. Takes a single ratio
 * (label + value) plus light company context and returns a short, plain-
 * language explanation - powers the "AI Explain" buttons on ratio cards.
 */
const explainCache = new Map(); // simple in-memory cache: same metric+value+company -> same explanation

app.post("/api/explain", async (req, res) => {
  const { label, value, companyName, ticker, geminiKey } = req.body;

  const apiKey = geminiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(400).json({
      error: "Google Gemini API Key is required. Please set it in Settings.",
    });
  }
  if (!label || value === undefined || value === null || value === "") {
    return res.status(400).json({ error: "A metric label and value are required." });
  }

  const cacheKey = `${ticker || companyName || ""}:${label}:${value}`;
  if (explainCache.has(cacheKey)) {
    return res.json({ explanation: explainCache.get(cacheKey) });
  }

  try {
    const model = new LangChainGemini({
      apiKey,
      model: GEMINI_MODEL,
      temperature: 0.3,
    });

    const prompt = `Explain to a complete beginner investor what it means that ${companyName || "this company"}${ticker ? ` (${ticker})` : ""} has ${label} = ${value}.

Rules:
- 2-3 short sentences maximum.
- No jargon without explaining it. Use a simple analogy if it helps.
- State whether this particular value is generally seen as good, average, or a potential concern for this kind of metric, but stay balanced - don't give investment advice.
- Do not use markdown formatting, headers, or bullet points. Plain prose only.`;

    const response = await invokeWithRetry(model, prompt);
    const explanation = typeof response.content === "string" ? response.content.trim() : String(response.content);

    // Keep the cache from growing unbounded across a long-running server process
    if (explainCache.size > 500) explainCache.clear();
    explainCache.set(cacheKey, explanation);

    res.json({ explanation });
  } catch (error) {
    console.error("Explain error:", error);
    const isRateLimit =
      error?.message?.includes("429") ||
      error?.message?.toLowerCase().includes("too many requests") ||
      error?.message?.toLowerCase().includes("quota");

    res.status(isRateLimit ? 429 : 500).json({
      error: isRateLimit
        ? "Gemini free-tier rate limit reached (5 requests/min). Please wait a minute and try again."
        : "Failed to generate explanation",
      details: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
