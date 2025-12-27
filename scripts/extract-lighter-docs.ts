#!/usr/bin/env bun

import puppeteer from "puppeteer";

const BASE_URL = "https://apidocs.lighter.xyz";

interface Endpoint {
  name: string;
  path: string;
  method: string;
}

const endpoints: Endpoint[] = [
  { name: "status", path: "/reference/status", method: "get" },
  { name: "info", path: "/reference/info", method: "get" },
  { name: "account", path: "/reference/account", method: "get" },
  { name: "accountsByL1Address", path: "/reference/accountsByL1Address", method: "get" },
  { name: "accountLimits", path: "/reference/accountLimits", method: "get" },
  { name: "accountMetadata", path: "/reference/accountMetadata", method: "get" },
  { name: "pnl", path: "/reference/pnl", method: "get" },
  { name: "l1Metadata", path: "/reference/l1Metadata", method: "get" },
  { name: "changeAccountTier", path: "/reference/changeAccountTier", method: "post" },
  { name: "liquidations", path: "/reference/liquidations", method: "get" },
  { name: "positionFunding", path: "/reference/positionFunding", method: "get" },
  { name: "publicPoolsMetadata", path: "/reference/publicPoolsMetadata", method: "get" },
  { name: "accountActiveOrders", path: "/reference/accountActiveOrders", method: "get" },
  { name: "accountInactiveOrders", path: "/reference/accountInactiveOrders", method: "get" },
  { name: "export", path: "/reference/export", method: "get" },
  { name: "exchangeStats", path: "/reference/exchangeStats", method: "get" },
  { name: "assetDetails", path: "/reference/assetDetails", method: "get" },
  { name: "orderBookDetails", path: "/reference/orderBookDetails", method: "get" },
  { name: "orderBookOrders", path: "/reference/orderBookOrders", method: "get" },
  { name: "orderBooks", path: "/reference/orderBooks", method: "get" },
  { name: "recentTrades", path: "/reference/recentTrades", method: "get" },
  { name: "trades", path: "/reference/trades", method: "get" },
  { name: "apikeys", path: "/reference/apikeys", method: "get" },
  { name: "createToken", path: "/reference/createToken", method: "post" },
  { name: "listTokens", path: "/reference/listTokens", method: "get" },
  { name: "revokeToken", path: "/reference/revokeToken", method: "post" },
  { name: "nextNonce", path: "/reference/nextNonce", method: "get" },
  { name: "deposit_history", path: "/reference/deposit_history", method: "get" },
  { name: "sendTx", path: "/reference/sendTx", method: "post" },
  { name: "sendTxBatch", path: "/reference/sendTxBatch", method: "post" },
  { name: "tx", path: "/reference/tx", method: "get" },
  { name: "transfer_history", path: "/reference/transfer_history", method: "get" },
  { name: "txFromL1TxHash", path: "/reference/txFromL1TxHash", method: "get" },
  { name: "txs", path: "/reference/txs", method: "get" },
  { name: "withdraw_history", path: "/reference/withdraw_history", method: "get" },
  { name: "announcement", path: "/reference/announcement", method: "get" },
  { name: "candlesticks", path: "/reference/candlesticks", method: "get" },
  { name: "fundings", path: "/reference/fundings", method: "get" },
  { name: "candles", path: "/reference/candles", method: "get" },
  { name: "fastbridge_info", path: "/reference/fastbridge_info", method: "get" },
  { name: "funding-rates", path: "/reference/funding-rates", method: "get" },
  { name: "notification_ack", path: "/reference/notification_ack", method: "post" },
  { name: "referral_points", path: "/reference/referral_points", method: "get" },
  { name: "referral_use", path: "/reference/referral_use", method: "post" },
  { name: "transferFeeInfo", path: "/reference/transferFeeInfo", method: "get" },
  { name: "withdrawalDelay", path: "/reference/withdrawalDelay", method: "get" },
];

const TEST_MODE = process.env.TEST_MODE === "true";
const DELAY_BETWEEN_REQUESTS = 1000;

async function extractPageContent(page: puppeteer.Page, url: string): Promise<string> {
  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const content = await page.evaluate(() => {
      const main = document.querySelector("main") || document.querySelector("article") || document.body;
      if (!main) return "";

      const elementsToRemove = main.querySelectorAll(
        "nav, header, footer, script, style, " +
        ".hub-container > div:first-child, " +
        "[class*='footer'], [class*='header'], [class*='nav'], " +
        "[class*='powered'], [class*='thumbs'], " +
        "button, .btn, [role='button']"
      );
      elementsToRemove.forEach((el) => el.remove());

      const textContent = main.innerText || main.textContent || "";
      
      const lines = textContent
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => {
          const lower = line.toLowerCase();
          return (
            line.length > 0 &&
            !lower.includes("did this page help") &&
            !lower.includes("yes") && !lower.includes("no") &&
            !lower.includes("powered by") &&
            !lower.includes("make a request to see") &&
            !lower.includes("log in") &&
            !lower.includes("toggle navigation") &&
            !lower.match(/^\d+$/) &&
            line.length > 2
          );
        });
      
      return lines.join("\n").trim();
    });

    return content;
  } catch (error) {
    console.error(`Error extracting content from ${url}:`, error);
    return "";
  }
}

async function main() {
  console.log("Starting documentation extraction from Lighter API docs...");
  const endpointsToExtract = TEST_MODE ? endpoints.slice(0, 3) : endpoints;
  console.log(`Extracting ${endpointsToExtract.length} endpoints...\n`);

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  let fullDocumentation = "# Lighter API Documentation\n\n";
  fullDocumentation += "This document contains comprehensive API documentation extracted from https://apidocs.lighter.xyz\n\n";
  fullDocumentation += "**Extracted on**: " + new Date().toISOString() + "\n\n";
  fullDocumentation += "---\n\n";

  for (let i = 0; i < endpointsToExtract.length; i++) {
    const endpoint = endpointsToExtract[i];
    console.log(`[${i + 1}/${endpointsToExtract.length}] Extracting ${endpoint.method.toUpperCase()} ${endpoint.name}...`);

    const url = `${BASE_URL}${endpoint.path}`;
    const content = await extractPageContent(page, url);

    if (content && content.trim().length > 100) {
      fullDocumentation += `## ${endpoint.method.toUpperCase()} ${endpoint.name}\n\n`;
      fullDocumentation += `**Endpoint**: \`${endpoint.path}\`\n\n`;
      fullDocumentation += `**URL**: ${url}\n\n`;
      fullDocumentation += `${content}\n\n`;
      fullDocumentation += "---\n\n";
    } else {
      console.log(`  ⚠️  Warning: Content too short or empty for ${endpoint.name}`);
      fullDocumentation += `## ${endpoint.method.toUpperCase()} ${endpoint.name}\n\n`;
      fullDocumentation += `**Endpoint**: \`${endpoint.path}\`\n\n`;
      fullDocumentation += `**URL**: ${url}\n\n`;
      fullDocumentation += `*Note: Content extraction failed. Please visit the URL manually for full documentation.*\n\n`;
      fullDocumentation += "---\n\n";
    }

    if (i < endpointsToExtract.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, DELAY_BETWEEN_REQUESTS));
    }
  }

  await browser.close();

  const outputPath = "/Users/ankit/Documents/learn/perp-sdk/infos/lighter-llms-full.txt";
  await Bun.write(outputPath, fullDocumentation);

  console.log(`\n✅ Documentation saved to ${outputPath}`);
  console.log(`📊 Total length: ${fullDocumentation.length} characters`);
  console.log(`📄 Total lines: ${fullDocumentation.split("\n").length}`);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
