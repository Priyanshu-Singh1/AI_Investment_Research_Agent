import dotenv from 'dotenv';
import { runInvestmentAgent } from './agent.js';

dotenv.config();

const company = process.argv[2] || "Nvidia";
const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.log("NOTE: GEMINI_API_KEY is not defined in backend/.env.");
  console.log("To run this test successfully, please paste your Gemini API Key inside backend/.env first.");
  process.exit(0);
}

async function run() {
  console.log(`--- Running Agent Test for Company: "${company}" ---`);
  
  try {
    const report = await runInvestmentAgent(
      company,
      apiKey,
      process.env.TAVILY_API_KEY || null,
      (msg) => console.log(`[AGENT TRACE] ${msg}`)
    );
    
    console.log("\n========================================================");
    console.log(`INVESTMENT DECISION: ${report.decision.recommendation}`);
    console.log(`CONVICTION SCORE:    ${report.decision.confidence}%`);
    console.log(`PORTFOLIO WEIGHT:    ${report.decision.allocation}%`);
    console.log("========================================================");
    
    console.log("\n--- EXECUTIVE SUMMARY ---");
    console.log(report.decision.executiveSummary);
    
    console.log("\n--- BULL CASE ---");
    report.decision.bullCase.forEach((pt, i) => console.log(`${i+1}. ${pt}`));
    
    console.log("\n--- BEAR CASE ---");
    report.decision.bearCase.forEach((pt, i) => console.log(`${i+1}. ${pt}`));
    
    console.log("\n--- KEY RISKS ---");
    report.decision.risks.forEach((pt, i) => console.log(`${i+1}. ${pt}`));
    
    console.log("\n--- RAW RESEARCH METRICS PREVIEW ---");
    console.log("Ticker:", report.ticker);
    console.log("Price:", report.financials.price, report.financials.currency);
    console.log("P/E ratio (Trailing):", report.financials.trailingPE);
    console.log("Debt/Equity Ratio:", report.financials.debtToEquity);
    console.log("Market Capitalization:", (report.financials.marketCap / 1e9).toFixed(2), "Billion");
    console.log("Historical stock quotes found:", report.chartData.length);
    console.log("News articles resolved:", report.news.length);
    
    console.log("\n--- AGENT TEST COMPLETED SUCCESSFULLY ---");
  } catch (error) {
    console.error("\n--- AGENT TEST FAILED ---");
    console.error(error);
  }
}

run();
