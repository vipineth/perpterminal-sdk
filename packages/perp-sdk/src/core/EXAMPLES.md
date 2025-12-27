## DexAggregator - Multi-Exchange Aggregation

The `DexAggregator` allows you to work with multiple exchanges through a unified interface.

### Basic Setup
```typescript
import { DexAggregator, HyperliquidAdapter, LighterAdapter } from "@perp-sdk/core";

// Create aggregator
const aggregator = new DexAggregator();

// Register adapters
aggregator.register(new HyperliquidAdapter());
aggregator.register(new LighterAdapter());

// Connect to all exchanges
await aggregator.connect();
// Output:
// [DexAggregator] Registered hyperliquid
// [DexAggregator] Registered lighter
// [DexAggregator] Connected to 2 exchanges.
```

### `register(adapter)` - Register an exchange adapter
```typescript
const hl = new HyperliquidAdapter();
aggregator.register(hl);
// Adds the adapter to the internal exchanges Map
```

### `connect()` - Connect all registered exchanges
```typescript
await aggregator.connect();
// Calls connect() on all registered adapters in parallel
// Loads markets from each exchange
```

### `getExchange(id)` - Get a specific exchange adapter
```typescript
const hyperliquid = aggregator.getExchange("hyperliquid");
if (hyperliquid) {
  // Use Hyperliquid-specific methods
  const mids = await hyperliquid.getAllMids();
  console.log("BTC mid:", mids["BTC"]);
}

const lighter = aggregator.getExchange("lighter");
if (lighter) {
  const book = await lighter.fetchOrderBook("BTC-USD");
  console.log("Lighter bids:", book.bids.length);
}
```

### `getAllMarkets()` - Get markets from all exchanges
```typescript
const allMarkets = aggregator.getAllMarkets();
console.log(`Total markets: ${allMarkets.length}`);

// Group by exchange
const byExchange = allMarkets.reduce((acc, m) => {
  acc[m.exchange] = (acc[m.exchange] || 0) + 1;
  return acc;
}, {} as Record<string, number>);

console.log(byExchange);
// { hyperliquid: 150, lighter: 25 }

// Find a specific market across all exchanges
const btcMarkets = allMarkets.filter(m => m.base === "BTC");
btcMarkets.forEach(m => {
  console.log(`${m.exchange}: ${m.symbol} (max leverage: ${m.limits?.maxLeverage})`);
});
```

### `subscribe(symbol, callback)` - Subscribe to ticker across all exchanges
```typescript
// Subscribe to BTC updates from ALL exchanges that support it
await aggregator.subscribe("BTC", (ticker) => {
  console.log(`[${ticker.exchange}] BTC: $${ticker.last}`);
});
// Output:
// [DexAggregator] Subscribing to BTC on hyperliquid
// [DexAggregator] Subscribing to BTC-USD on lighter
// [hyperliquid] BTC: $43250.5
// [lighter] BTC: $43248.2
```

### Real-World Example: Cross-Exchange Price Comparison
```typescript
const aggregator = new DexAggregator();
aggregator.register(new HyperliquidAdapter());
aggregator.register(new LighterAdapter());
await aggregator.connect();

// Track prices from all exchanges
const prices: Record<string, Record<string, number>> = {};

await aggregator.subscribe("ETH", (ticker) => {
  prices[ticker.exchange] = prices[ticker.exchange] || {};
  prices[ticker.exchange]["ETH"] = ticker.last;
  
  // Calculate spread between exchanges
  const exchanges = Object.keys(prices);
  if (exchanges.length >= 2) {
    const price1 = prices[exchanges[0]]?.["ETH"];
    const price2 = prices[exchanges[1]]?.["ETH"];
    if (price1 && price2) {
      const spread = Math.abs(price1 - price2);
      const spreadPct = (spread / Math.min(price1, price2)) * 100;
      console.log(`ETH spread: $${spread.toFixed(2)} (${spreadPct.toFixed(4)}%)`);
    }
  }
});
```

### Accessing Exchange-Specific Methods
```typescript
// The aggregator gives you access to direct exchange adapters
const hl = aggregator.getExchange("hyperliquid") as HyperliquidAdapter;

// Now you can use all Hyperliquid-specific methods
const state = await hl.getClearinghouseState("0x...");
const orders = await hl.getFrontendOpenOrders("0x...");
const fees = await hl.getUserFees("0x...");

// Subscribe to user-specific streams
await hl.subscribeUserFills("0x...", (fills) => {
  console.log("New fill:", fills);
});
```

### DexAggregator Methods Summary

| Method | Description | Returns |
|--------|-------------|---------|
| `register(adapter)` | Register an exchange adapter | `void` |
| `connect()` | Connect all registered exchanges | `Promise<void>` |
| `getExchange(id)` | Get specific exchange by ID | `IExchange \| undefined` |
| `getAllMarkets()` | Get all markets from all exchanges | `MarketMetadataWithExchange[]` |
| `subscribe(symbol, callback)` | Subscribe to ticker across all exchanges | `Promise<void>` |
| `exchanges` | Map of all registered exchanges | `Map<string, IExchange>` |
