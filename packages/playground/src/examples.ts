export interface Example {
  id: string;
  name: string;
  category: string;
  code: string;
}

export const EXAMPLES: Example[] = [
  {
    id: "hl-basic",
    name: "Basic Connection",
    category: "Hyperliquid",
    code: `const hl = new HyperliquidAdapter({ testnet: true });
await hl.connect();

console.log("Connected!", hl.isConnected);
console.log("Markets loaded:", hl.markets.size);

await hl.disconnect();
console.log("Disconnected");`,
  },
  {
    id: "hl-meta",
    name: "Fetch Metadata",
    category: "Hyperliquid",
    code: `const hl = new HyperliquidAdapter({ testnet: true });
await hl.connect();

const meta = await hl.getMeta();
console.log("Universe:", meta.universe.length, "assets");

meta.universe.slice(0, 5).forEach((asset) => {
  console.log(\`  \${asset.name}: maxLeverage=\${asset.maxLeverage}x\`);
});

await hl.disconnect();`,
  },
  {
    id: "hl-prices",
    name: "Price Stream",
    category: "Hyperliquid",
    code: `const hl = new HyperliquidAdapter({ testnet: true });
await hl.connect();
console.log("Connected!");

await hl.subscribeAllMids((mids) => {
  console.log(\`BTC: \${mids.mids["BTC"]}, ETH: \${mids.mids["ETH"]}\`);
});

console.log("Subscribed to price stream...");`,
  },
  {
    id: "hl-orderbook",
    name: "Order Book",
    category: "Hyperliquid",
    code: `const hl = new HyperliquidAdapter({ testnet: true });
await hl.connect();

const book = await hl.getL2Book("BTC");
console.log("BTC Order Book:");
console.log("  Best Bid:", book.levels[0][0]);
console.log("  Best Ask:", book.levels[1][0]);

console.log("\\nSubscribing to live updates...");
await hl.subscribeOrderBook("ETH", (update) => {
  const bestBid = update.bids[0];
  const bestAsk = update.asks[0];
  console.log(\`ETH: \${bestBid?.price} x \${bestBid?.size} | \${bestAsk?.price} x \${bestAsk?.size}\`);
});`,
  },
  {
    id: "hl-trades",
    name: "Trade Stream",
    category: "Hyperliquid",
    code: `const hl = new HyperliquidAdapter({ testnet: true });
await hl.connect();
console.log("Connected! Subscribing to BTC trades...");

await hl.subscribeTrades("BTC", (trades) => {
  trades.forEach((t) => {
    const side = t.side === "B" ? "BUY" : "SELL";
    console.log(\`\${side} \${t.sz} @ \${t.px}\`);
  });
});`,
  },
  {
    id: "hl-candles",
    name: "Candlestick Data",
    category: "Hyperliquid",
    code: `const hl = new HyperliquidAdapter({ testnet: true });
await hl.connect();

const now = Date.now();
const oneHourAgo = now - 60 * 60 * 1000;

const candles = await hl.getCandleSnapshot("BTC", "1m", oneHourAgo, now);
console.log(\`Fetched \${candles.length} candles\\n\`);

candles.slice(-5).forEach((c) => {
  const time = new Date(c.t).toLocaleTimeString();
  console.log(\`\${time}: O=\${c.o} H=\${c.h} L=\${c.l} C=\${c.c}\`);
});

await hl.disconnect();`,
  },
  {
    id: "hl-user",
    name: "User Account State",
    category: "Hyperliquid",
    code: `const hl = new HyperliquidAdapter({ testnet: true });
await hl.connect();

const address = "0x0000000000000000000000000000000000000000";

const state = await hl.getClearinghouseState(address);
console.log("Account State:");
console.log("  Margin Summary:", state.marginSummary);
console.log("  Positions:", state.assetPositions.length);

const orders = await hl.getOpenOrders(address);
console.log("  Open Orders:", orders.length);

await hl.disconnect();`,
  },
  {
    id: "lighter-basic",
    name: "Basic Connection",
    category: "Lighter",
    code: `const lighter = new LighterAdapter();
await lighter.connect();

console.log("Connected!", lighter.isConnected);
console.log("Markets loaded:", lighter.markets.size);

lighter.markets.forEach((market, symbol) => {
  console.log(\`  \${symbol}: id=\${market.exchangeSpecificId}\`);
});

await lighter.disconnect();`,
  },
  {
    id: "lighter-orderbook",
    name: "Order Book",
    category: "Lighter",
    code: `const lighter = new LighterAdapter();
await lighter.connect();

// Get first available market
const firstMarket = lighter.markets.values().next().value;
if (!firstMarket) {
  console.log("No markets found");
} else {
  console.log(\`Fetching orderbook for \${firstMarket.symbol}...\\n\`);

  const book = await lighter.fetchOrderBook(firstMarket.symbol, 10);
  console.log("Bids (top 5):");
  book.bids.slice(0, 5).forEach((b) => {
    console.log(\`  \${b.price} x \${b.size}\`);
  });

  console.log("\\nAsks (top 5):");
  book.asks.slice(0, 5).forEach((a) => {
    console.log(\`  \${a.price} x \${a.size}\`);
  });
}

await lighter.disconnect();`,
  },
  {
    id: "lighter-details",
    name: "Market Details",
    category: "Lighter",
    code: `const lighter = new LighterAdapter();
await lighter.connect();

const details = await lighter.getOrderBookDetails();
console.log("Market Details:\\n");

details.order_book_details?.slice(0, 5).forEach((d) => {
  console.log(\`\${d.symbol}:\`);
  console.log(\`  Last Price: \${d.last_trade_price}\`);
  console.log(\`  24h Volume: \${d.daily_base_token_volume}\`);
  console.log(\`  Open Interest: \${d.total_long_interest}\\n\`);
});

await lighter.disconnect();`,
  },
  {
    id: "lighter-trades",
    name: "Recent Trades",
    category: "Lighter",
    code: `const lighter = new LighterAdapter();
await lighter.connect();

const firstMarket = lighter.markets.values().next().value;
if (!firstMarket) {
  console.log("No markets found");
} else {
  const marketId = firstMarket.exchangeSpecificId;
  console.log(\`Fetching trades for market \${marketId}...\\n\`);

  const trades = await lighter.getRecentTrades(marketId, 10);
  trades.trades.forEach((t) => {
    const side = t.is_buyer_maker ? "SELL" : "BUY";
    console.log(\`\${side} \${t.base_amount} @ \${t.price}\`);
  });

  await lighter.disconnect();
}`,
  },
  {
    id: "aggregator-basic",
    name: "Multi-Exchange Setup",
    category: "Aggregator",
    code: `const aggregator = new DexAggregator();

aggregator.register(new HyperliquidAdapter({ testnet: true }));
aggregator.register(new LighterAdapter());

console.log("Registered exchanges:", Array.from(aggregator.exchanges.keys()));

await aggregator.connect();
console.log("\\nAll exchanges connected!");

aggregator.exchanges.forEach((exchange, id) => {
  console.log(\`  \${id}: \${exchange.markets.size} markets\`);
});

const allMarkets = aggregator.getAllMarkets();
console.log(\`\\nTotal markets across all exchanges: \${allMarkets.length}\`);`,
  },
  {
    id: "aggregator-compare",
    name: "Compare Prices",
    category: "Aggregator",
    code: `const hl = new HyperliquidAdapter({ testnet: true });
await hl.connect();

const mids = await hl.getAllMids();
console.log("Current mid prices:\\n");

const symbols = ["BTC", "ETH", "SOL", "ARB", "DOGE"];
symbols.forEach((symbol) => {
  const price = mids[symbol];
  if (price) {
    console.log(\`  \${symbol}: $\${price}\`);
  }
});

await hl.disconnect();`,
  },
];

export const CATEGORIES = [...new Set(EXAMPLES.map((e) => e.category))];
