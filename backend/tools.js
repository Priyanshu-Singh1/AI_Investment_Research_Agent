import YahooFinance from "yahoo-finance2";
import axios from "axios";

// Bypass SSL certificate issues in local/corporate environments
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const yahooFinance = new YahooFinance();

/**
 * Resolves a company name query to its stock ticker symbol and details.
 * @param {string} query - Company name or partial ticker (e.g. "Apple" or "AAPL")
 * @returns {Promise<{symbol: string, name: string, exchange: string, type: string}>}
 */
export async function resolveTicker(query) {
  if (!query) throw new Error("Search query cannot be empty");

  try {
    const results = await yahooFinance.search(query);
    if (!results.quotes || results.quotes.length === 0) {
      throw new Error(`No stock tickers found for "${query}"`);
    }

    // Prioritize equity tickers (stocks) over options, futures, etc.
    const bestQuote =
      results.quotes.find((q) => q.quoteType === "EQUITY") || results.quotes[0];

    return {
      symbol: bestQuote.symbol,
      name: bestQuote.longname || bestQuote.shortname || bestQuote.symbol,
      exchange: bestQuote.exchange,
      type: bestQuote.quoteType,
    };
  } catch (error) {
    console.error(`Error resolving ticker for "${query}":`, error);
    throw new Error(
      `Failed to resolve ticker for "${query}": ${error.message}`,
    );
  }
}

/**
 * Fetches comprehensive financial metrics and profile data for a ticker.
 * @param {string} ticker - The stock ticker symbol (e.g., "AAPL")
 * @returns {Promise<object>}
 */
export async function fetchStockFinancials(ticker) {
  try {
    // Core modules - these are stable and well-supported by Yahoo. If this
    // call fails, the whole report fails (there's nothing useful to show
    // without it), so we let errors here propagate.
    const coreModules = [
      "summaryProfile",
      "summaryDetail",
      "defaultKeyStatistics",
      "financialData",
      "earnings",
      "recommendationTrend",
      "majorHoldersBreakdown",
    ];

    const summary = await yahooFinance.quoteSummary(ticker, {
      modules: coreModules,
    });
    const quote = await yahooFinance.quote(ticker);

    // Historical statement modules (income/cashflow/balance-sheet history)
    // power the Net Income, FCF, and Debt trend charts. Yahoo has been
    // steadily deprecating these on the backend - many tickers now return
    // empty or partially-shaped data for them, and yahoo-finance2's schema
    // validation is especially strict here. We fetch them in their own
    // isolated call with validation off, so if Yahoo doesn't support them
    // for this ticker, we simply get empty arrays back (handled gracefully
    // below) instead of failing the ENTIRE financials fetch over a chart
    // that's secondary to the core report.
    let historicalStatements = {};
    let historicalStatementsAvailable = true;
    try {
      historicalStatements = await yahooFinance.quoteSummary(ticker, {
        modules: [
          "incomeStatementHistory",
          "cashflowStatementHistory",
          "balanceSheetHistory",
        ],
      });
    } catch (error) {
      console.error(
        `Historical statement modules unavailable for "${ticker}" (Yahoo may not publish these for this ticker):`,
        error.message,
      );
      historicalStatementsAvailable = false;
    }

    // Extract profile info
    const profile = summary.summaryProfile || {};
    const summaryDetail = summary.summaryDetail || {};
    const stats = summary.defaultKeyStatistics || {};
    const financialData = summary.financialData || {};
    const earnings = summary.earnings || {};
    const majorHolders = summary.majorHoldersBreakdown || {};
    const incomeHistory =
      historicalStatements.incomeStatementHistory?.incomeStatementHistory || [];

    // Map annual earnings history if available
    const annualEarnings =
      earnings.financialsChart?.yearly?.map((item) => {
        // Yahoo's earnings.financialsChart frequently has revenue but a null
        // netIncome for the same year. Fall back to the income statement
        // history's netIncome for the matching year when that happens.
        let netIncome = item.netIncome;
        if (netIncome === null || netIncome === undefined) {
          const match = incomeHistory.find(
            (h) =>
              h.endDate &&
              new Date(h.endDate).getFullYear().toString() ===
                String(item.date),
          );
          netIncome = match?.netIncome ?? null;
        }
        return {
          year: item.date,
          revenue: item.revenue,
          netIncome,
        };
      }) || [];

    // Map quarterly earnings history if available
    const quarterlyEarnings =
      earnings.financialsChart?.quarterly?.map((item) => ({
        quarter: item.date,
        revenue: item.revenue,
        netIncome: item.netIncome,
      })) || [];

    const freeCashFlow = financialData.freeCashflow;
    const marketCapValue = quote.marketCap || stats.enterpriseValue;

    // --- Extended chart series (best-effort - Yahoo doesn't always have all
    // history for every ticker, so each of these degrades to an empty array
    // rather than throwing) ---

    // EPS trend (quarterly actual vs estimate)
    const epsTrend = (earnings.earningsChart?.quarterly || []).map((q) => ({
      quarter: q.date,
      actual: q.actual,
      estimate: q.estimate,
    }));

    // Operating margin trend (from yearly income statements)
    const operatingMarginTrend = incomeHistory
      .map((item) => ({
        year: item.endDate ? new Date(item.endDate).getFullYear() : null,
        operatingMargin:
          item.totalRevenue && item.operatingIncome
            ? item.operatingIncome / item.totalRevenue
            : null,
      }))
      .filter((item) => item.year && item.operatingMargin !== null)
      .reverse();

    // Free cash flow trend (operating cash flow + capex, capex is typically
    // reported as a negative number by Yahoo)
    const fcfTrend = (
      historicalStatements.cashflowStatementHistory?.cashflowStatements || []
    )
      .map((item) => ({
        year: item.endDate ? new Date(item.endDate).getFullYear() : null,
        fcf:
          (item.totalCashFromOperatingActivities || 0) +
          (item.capitalExpenditures || 0),
      }))
      .filter((item) => item.year)
      .reverse();

    // Total debt trend (from yearly balance sheets)
    const debtTrend = (
      historicalStatements.balanceSheetHistory?.balanceSheetStatements || []
    )
      .map((item) => ({
        year: item.endDate ? new Date(item.endDate).getFullYear() : null,
        totalDebt: (item.shortLongTermDebt || 0) + (item.longTermDebt || 0),
      }))
      .filter((item) => item.year)
      .reverse();

    // Analyst ratings trend (strongBuy/buy/hold/sell/strongSell over the
    // last few months, oldest to newest)
    const analystRatings = (summary.recommendationTrend?.trend || [])
      .map((t) => ({
        period: t.period,
        strongBuy: t.strongBuy,
        buy: t.buy,
        hold: t.hold,
        sell: t.sell,
        strongSell: t.strongSell,
      }))
      .reverse();

    // Insider / institutional ownership snapshot
    const insiderOwnership = {
      insiderPercent:
        majorHolders.insidersPercentHeld != null
          ? majorHolders.insidersPercentHeld * 100
          : null,
      institutionPercent:
        majorHolders.institutionsPercentHeld != null
          ? majorHolders.institutionsPercentHeld * 100
          : null,
    };

    // If Yahoo didn't give us multi-year history for FCF/debt (increasingly
    // common as they deprecate these modules), fall back to a single bar
    // using the latest known value so the chart isn't just empty - paired
    // with a flag the frontend uses to explain why there's only one point.
    const currentYear = new Date().getFullYear();
    if (fcfTrend.length === 0 && freeCashFlow) {
      fcfTrend.push({ year: currentYear, fcf: freeCashFlow });
    }
    if (debtTrend.length === 0 && financialData.totalDebt) {
      debtTrend.push({ year: currentYear, totalDebt: financialData.totalDebt });
    }

    return {
      ticker,
      companyName: quote.longName || quote.shortName || ticker,
      price: quote.regularMarketPrice,
      change: quote.regularMarketChange,
      changePercent: quote.regularMarketChangePercent,
      currency: quote.currency || "USD",
      marketCap: marketCapValue,

      // Profile details
      sector: profile.sector || "N/A",
      industry: profile.industry || "N/A",
      businessSummary: profile.longBusinessSummary || "N/A",
      website: profile.website || "N/A",

      // Key Valuation metrics
      trailingPE: quote.trailingPE || stats.trailingPE,
      forwardPE: quote.forwardPE || stats.forwardPE,
      pegRatio: stats.pegRatio,
      priceToBook: stats.priceToBook,
      priceToSales:
        stats.priceToSales ||
        (quote.marketCap && financialData.totalRevenue
          ? quote.marketCap / financialData.totalRevenue
          : null),
      enterpriseToRevenue: stats.enterpriseToRevenue,
      enterpriseToEbitda: stats.enterpriseToEbitda,
      revenue: financialData.totalRevenue ?? null,
      eps: quote.epsTrailingTwelveMonths ?? null,

      // Profitability & Efficiency
      profitMargin: financialData.profitMargins || stats.profitMargins,
      operatingMargin: financialData.operatingMargins || stats.operatingMargins,
      grossMargin: financialData.grossMargins,
      returnOnAssets: financialData.returnOnAssets,
      returnOnEquity: financialData.returnOnEquity,
      ebitda: financialData.ebitda,

      // Solvency & Cash Flow
      totalDebt: financialData.totalDebt,
      totalCash: financialData.totalCash,
      debtToEquity: financialData.debtToEquity,
      currentRatio: financialData.currentRatio,
      quickRatio: financialData.quickRatio,
      freeCashFlow,
      freeCashFlowYield:
        freeCashFlow && marketCapValue ? freeCashFlow / marketCapValue : null,
      operatingCashFlow: financialData.operatingCashflow,

      // Growth & Dividends
      revenueGrowth: financialData.revenueGrowth,
      earningsGrowth: stats.earningsGrowth,
      dividendYield: stats.dividendYield || quote.dividendYield,
      dividendRate:
        summaryDetail.trailingAnnualDividendRate ??
        summaryDetail.dividendRate ??
        null,
      payoutRatio: stats.payoutRatio,
      fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh || stats.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: quote.fiftyTwoWeekLow || stats.fiftyTwoWeekLow,

      // Historical earnings table
      annualEarnings,
      quarterlyEarnings,

      // Recommendation trends (latest period, kept for backward compatibility)
      recommendations: summary.recommendationTrend?.trend?.[0] || null,

      // Extended chart series for the Charts tab
      extendedCharts: {
        epsTrend,
        operatingMarginTrend,
        fcfTrend,
        debtTrend,
        analystRatings,
        insiderOwnership,
        // False when Yahoo's historical statement modules failed outright
        // for this ticker - lets the UI explain a short/single-point trend
        // instead of it looking like a bug.
        historicalStatementsAvailable,
      },
    };
  } catch (error) {
    console.error(`Error fetching financials for "${ticker}":`, error);
    throw new Error(
      `Failed to fetch financials for "${ticker}": ${error.message}`,
    );
  }
}

/**
 * Fetches a lightweight financial snapshot for a competitor ticker, used to
 * build the side-by-side comparison table. Deliberately pulls fewer modules
 * than fetchStockFinancials since we only need a handful of headline
 * metrics per competitor.
 *
 * @param {string} ticker - The competitor's stock ticker symbol.
 * @returns {Promise<{ticker: string, name: string, revenue: number|null, eps: number|null, pe: number|null, roe: number|null}|null>}
 */
export async function fetchCompetitorSnapshot(ticker) {
  try {
    const summary = await yahooFinance.quoteSummary(ticker, {
      modules: ["financialData", "defaultKeyStatistics"],
    });
    const quote = await yahooFinance.quote(ticker);
    const financialData = summary.financialData || {};

    return {
      ticker,
      name: quote.longName || quote.shortName || ticker,
      revenue: financialData.totalRevenue ?? null,
      eps: quote.epsTrailingTwelveMonths ?? null,
      pe: quote.trailingPE ?? null,
      roe: financialData.returnOnEquity ?? null,
    };
  } catch (error) {
    console.error(
      `Error fetching competitor snapshot for "${ticker}":`,
      error.message,
    );
    return null; // Non-fatal: this competitor is simply omitted from the table
  }
}

/**
 * Fetches recent news articles for a stock ticker.
 * @param {string} ticker - The stock ticker symbol (e.g., "AAPL")
 * @returns {Promise<Array<object>>}
 */
export async function fetchStockNews(ticker) {
  try {
    const results = await yahooFinance.search(ticker);
    const news = results.news || [];

    return news
      .map((item) => ({
        title: item.title,
        publisher: item.publisher,
        link: item.link,
        publishTime: item.providerPublishTime
          ? new Date(item.providerPublishTime * 1000).toISOString()
          : new Date().toISOString(),
        type: item.type,
      }))
      .slice(0, 10); // Keep top 10 articles
  } catch (error) {
    console.error(`Error fetching news for "${ticker}":`, error);
    return []; // Return empty array on news failure so the rest of the agent still works
  }
}

/**
 * Fetches historical price data for charting (default: 1 year).
 * @param {string} ticker - The stock ticker symbol (e.g., "AAPL")
 * @param {string} range - Time range: '1mo', '3mo', '6mo', '1y', '5y'
 * @returns {Promise<Array<{date: string, close: number, volume: number}>>}
 */
export async function fetchHistoricalPrices(ticker, range = "1y") {
  try {
    const period2 = new Date();
    let period1 = new Date();

    switch (range) {
      case "1mo":
        period1.setMonth(period2.getMonth() - 1);
        break;
      case "3mo":
        period1.setMonth(period2.getMonth() - 3);
        break;
      case "6mo":
        period1.setMonth(period2.getMonth() - 6);
        break;
      case "5y":
        period1.setFullYear(period2.getFullYear() - 5);
        break;
      case "1y":
      default:
        period1.setFullYear(period2.getFullYear() - 1);
        break;
    }

    // Format options
    const queryOptions = {
      period1: period1,
      period2: period2,
      interval:
        range === "1mo"
          ? "1d"
          : range === "3mo"
            ? "1d"
            : range === "6mo"
              ? "1d"
              : range === "5y"
                ? "1wk"
                : "1d",
    };

    const results = await yahooFinance.historical(ticker, queryOptions);
    if (!results || results.length === 0) {
      return [];
    }

    return results
      .filter((item) => item.close !== undefined)
      .map((item) => ({
        date: new Date(item.date).toISOString().split("T")[0],
        close: Math.round(item.close * 100) / 100,
        volume: item.volume,
      }));
  } catch (error) {
    console.error(`Error fetching historical prices for "${ticker}":`, error);
    return []; // Return empty array so chart is gracefully hidden or disabled
  }
}

/**
 * Performs a live web research pass via the Tavily Search API. This is
 * optional (only runs if a Tavily API key is supplied) and supplements the
 * structured Yahoo Finance data with qualitative, up-to-date context:
 * analyst commentary, competitive positioning, and recent developments that
 * may not show up in a ticker-only news search.
 *
 * @param {string} companyName - The resolved company name.
 * @param {string|null} tavilyApiKey - The user's Tavily API key. If falsy, this is skipped.
 * @returns {Promise<Array<{title: string, url: string, content: string}>>}
 */
export async function fetchWebResearch(companyName, tavilyApiKey) {
  if (!tavilyApiKey) {
    return []; // Feature is optional - gracefully no-op without a key
  }

  try {
    const query = `${companyName} stock investment thesis analyst outlook competitive moat risks`;
    const response = await axios.post(
      "https://api.tavily.com/search",
      {
        api_key: tavilyApiKey,
        query,
        search_depth: "advanced",
        max_results: 6,
        include_answer: false,
      },
      { timeout: 15000 },
    );

    const results = response.data?.results || [];
    return results.map((r) => ({
      title: r.title,
      url: r.url,
      content: (r.content || "").slice(0, 600), // trim to keep prompt size reasonable
    }));
  } catch (error) {
    console.error(
      `Tavily web research failed for "${companyName}":`,
      error.message,
    );
    return []; // Non-fatal: the agent proceeds without this supplementary context
  }
}

/**
 * Retrieves a handful of real photographs related to the company (HQ
 * building, campus, storefronts, etc.) for the report's image strip. Uses
 * the Wikimedia Commons search API, which is free and requires no API key -
 * this keeps the feature working out of the box for every user, unlike a
 * paid stock-photo API would.
 *
 * @param {string} companyName - The resolved company name.
 * @returns {Promise<Array<{url: string, thumbUrl: string, title: string, sourcePage: string}>>}
 */
export async function fetchCompanyImages(companyName) {
  try {
    const searchTerm = `${companyName} headquarters building`;
    const response = await axios.get(
      "https://commons.wikimedia.org/w/api.php",
      {
        params: {
          action: "query",
          generator: "search",
          gsrnamespace: 6, // File: namespace
          gsrsearch: searchTerm,
          gsrlimit: 8,
          prop: "imageinfo",
          iiprop: "url|extmetadata",
          iiurlwidth: 800,
          format: "json",
          origin: "*",
        },
        timeout: 15000,
      },
    );

    const pages = response.data?.query?.pages;
    if (!pages) return [];

    const images = Object.values(pages)
      .map((page) => {
        const info = page.imageinfo?.[0];
        if (!info) return null;
        // Skip obvious non-photo files (svg/pdf tend to be logos/diagrams, not building photos)
        if (/\.(svg|pdf)$/i.test(info.url || "")) return null;
        return {
          url: info.url,
          thumbUrl: info.thumburl || info.url,
          title:
            page.title?.replace(/^File:/, "").replace(/\.[^/.]+$/, "") ||
            companyName,
          sourcePage: info.descriptionurl,
        };
      })
      .filter(Boolean)
      .slice(0, 6);

    return images;
  } catch (error) {
    console.error(
      `Error fetching company images for "${companyName}":`,
      error.message,
    );
    return []; // Non-fatal: the slideshow simply doesn't render without images
  }
}
