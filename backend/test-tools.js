import { resolveTicker, fetchStockFinancials, fetchStockNews, fetchHistoricalPrices } from './tools.js';

async function test() {
  console.log("--- STARTING YAHOO FINANCE DATA INTEGRATION TEST ---");
  
  try {
    console.log("\n1. Testing ticker resolution for 'Apple'...");
    const ticker = await resolveTicker("Apple");
    console.log("Ticker resolved:", JSON.stringify(ticker, null, 2));

    console.log(`\n2. Testing financial data fetching for ticker "${ticker.symbol}"...`);
    const financials = await fetchStockFinancials(ticker.symbol);
    console.log("Financials successfully fetched!");
    console.log("Company Name:", financials.companyName);
    console.log("Sector:", financials.sector);
    console.log("Industry:", financials.industry);
    console.log("Market Price:", financials.price, financials.currency);
    console.log("Market Capitalization:", (financials.marketCap / 1e9).toFixed(2), "Billion");
    console.log("Valuation (P/E Trailing):", financials.trailingPE);
    console.log("Profitability (ROE):", financials.returnOnEquity ? (financials.returnOnEquity * 100).toFixed(2) + "%" : "N/A");
    console.log("Debt/Equity Ratio:", financials.debtToEquity);
    console.log("Annual Earnings entries:", financials.annualEarnings.length);
    if (financials.annualEarnings.length > 0) {
      console.log("Last annual revenue:", (financials.annualEarnings[financials.annualEarnings.length - 1].revenue / 1e9).toFixed(2), "Billion");
    }

    console.log(`\n3. Testing news fetching for ticker "${ticker.symbol}"...`);
    const news = await fetchStockNews(ticker.symbol);
    console.log(`Successfully fetched ${news.length} news articles.`);
    if (news.length > 0) {
      console.log("Top article:", news[0].title, `(Publisher: ${news[0].publisher})`);
    }

    console.log(`\n4. Testing historical price fetching for ticker "${ticker.symbol}"...`);
    const history = await fetchHistoricalPrices(ticker.symbol, '1mo');
    console.log(`Successfully fetched ${history.length} historical daily quotes (past 1 month).`);
    if (history.length > 0) {
      console.log("First quote record:", JSON.stringify(history[0], null, 2));
      console.log("Last quote record:", JSON.stringify(history[history.length - 1], null, 2));
    }
    
    console.log("\n--- YAHOO FINANCE DATA INTEGRATION TEST SUCCESSFUL ---");
  } catch (error) {
    console.error("\n--- YAHOO FINANCE DATA INTEGRATION TEST FAILED ---");
    console.error(error);
  }
}

test();
