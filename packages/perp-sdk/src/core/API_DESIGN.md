# Unified Perpetual‑DEX Aggregator API Design

## 1️⃣ Goal

| ✅ | What the API must enable |
|---|--------------------------|
| **Unified market view** | All exchanges expose the same `symbol` (e.g. `BTC‑USD`). |
| **Consistent data types** | Prices, sizes, fees, funding rates are normalized to a **common decimal precision**. |
| **Single‑exchange subscription** | `subscribeTicker(symbol, cb)` and `subscribeOrderBook(symbol, cb)` work across every registered exchange. |
| **Cross‑exchange execution** | A trade can be routed to any exchange that supports the symbol, with optional **delta‑neutral** (simultaneous opposite‑side) execution. |
| **Extensible** | Adding a new exchange only requires an adapter that implements `IExchange`. |
| **Fee‑aware** | Funding‑fee percentages are normalized (e.g. `0.0005` → **0.05 %**) and exposed in the unified payload. |

---

## 2️⃣ Core Normalized Types (in `src/core/types.ts`)

```ts
// Unified ticker – all numeric fields are **float** (Number)
export type UnifiedTicker = {
  symbol: string;          // e.g. "BTC-USD"
  timestamp: number;       // ms since epoch
  last: number;            // last trade price
  bid: number;            // best bid
  ask: number;            // best ask
  volume: number;          // 24h base volume
  quoteVolume?: number;    // 24h quote volume (optional)
};

// Unified order‑book – price/size are **strings** to keep precision
export type UnifiedOrderBook = {
  symbol: string;
  timestamp: number;
  bids: { price: string; size: string }[];
  asks: { price: string; size: string }[];
};

// Market metadata – common across exchanges
export type MarketMetadata = {
  id: string | number;          // internal id (e.g. "BTC-USD")
  symbol: string;               // unified symbol
  base: string;                 // base asset (e.g. "BTC")
  quote: string;                // quote asset (e.g. "USD")
  exchangeSpecificId: string | number; // raw id from the exchange
  precision: {
    price: number;   // decimal places for price
    amount: number;  // decimal places for size
  };
  limits?: {
    minSize?: number;
    minCost?: number; // Min notional
    maxLeverage?: number;
    tickSize?: number; // e.g., 0.5
    stepSize?: number; // e.g., 0.001
  };
  raw?: unknown;                // keep original payload for debugging
};
```

> **Why strings for price/size?**
> Both Hyperliquid and Lighter return values as strings (high‑precision decimals). Keeping them as strings avoids floating‑point loss; callers can convert with `Number()` or `BigNumber` as they wish.

---

## 3️⃣ `IExchange` – Minimal contract every adapter must satisfy

```ts
export interface IExchange {
  readonly id: string;                     // "hyperliquid" | "lighter"
  readonly markets: Map<string, MarketMetadata>;

  /** Lifecycle */
  connect(): Promise<void>;
  disconnect(): Promise<void>;

  /** Public data (unified) */
  fetchTicker(symbol: string): Promise<WithRaw<UnifiedTicker, unknown>>;
  fetchOrderBook(symbol: string, depth?: number): Promise<WithRaw<UnifiedOrderBook, unknown>>;

  /** Real‑time subscriptions */
  subscribeTicker(
    symbol: string,
    cb: (ticker: WithRaw<UnifiedTicker, unknown>) => void,
  ): Promise<void>;

  subscribeOrderBook(
    symbol: string,
    cb: (book: WithRaw<UnifiedOrderBook, unknown>) => void,
  ): Promise<void>;

  /** Execution (to be added later) */
  // placeOrder(params: PlaceOrderParams): Promise<PlaceOrderResult>;
}
```

*All adapters already implement this interface (see `src/adapters/hyperliquid` & `src/adapters/lighter`).*

---

## 4️⃣ `DexAggregator` – The façade used by SDK consumers

```ts
export class DexAggregator {
  /** Register an already‑instantiated adapter */
  register(adapter: IExchange): void;

  /** Connect to every registered exchange */
  connect(): Promise<void>;

  /** Get a list of all markets, each annotated with its source exchange */
  getAllMarkets(): MarketMetadataWithExchange[];

  /** Subscribe to a ticker on **any** exchange that lists the symbol */
  async subscribe(
    symbol: string,
    cb: (ticker: WithRaw<UnifiedTicker, unknown> & { exchange: string }) => void,
  ): Promise<void>;

  /** Subscribe to an order‑book on any exchange that lists the symbol */
  async subscribeOrderBook(
    symbol: string,
    cb: (book: WithRaw<UnifiedOrderBook, unknown> & { exchange: string }) => void,
  ): Promise<void>;

  /** Helper – pick the “best” exchange for a symbol (by latency, fee, etc.) */
  pickExchange(symbol: string): IExchange | undefined;
}
```

*The current implementation already exists in `src/core/registry.ts`. The design below refines its behaviour.*

---

## 5️⃣ Normalisation Rules (Adapter → Core)

| Field | Hyperliquid → Core | Lighter → Core |
|-------|-------------------|----------------|
| **Price / Size** | Strings (`"12345.67"`). Keep as‑is. | Strings (`"12345.67"`). Keep as‑is. |
| **Funding fee** | `fee_percentage` (e.g. `"0.0005"` → **0.05 %**). Convert to `Number(fee) * 100`. | `fundingRate` (e.g. `"0.0005"`). Same conversion. |
| **Position size** | `szi` (string) → `size` (string). | `size` already a string. |
| **Side** | `"B"` / `"A"` → `"buy"` / `"sell"`. | `"buy"` / `"sell"` already. |
| **Leverage** | `leverage.value` (number). | `leverage` (number). |
| **Timestamp** | `time` (ms). | `timestamp` (ms). |
| **Decimals** | `szDecimals` / `priceDecimals` → stored in `MarketMetadata.precision`. | `sizeDecimals` / `priceDecimals` → same field. |

> **Implementation tip** – each adapter should expose a **private `normalize*`** helper that maps the raw response to the unified type. The core never touches the raw payload except for debugging (`_raw`).

---

## 6️⃣ Subscription Flow (what the user sees)

```ts
// Consumer code – one‑liner
await aggregator.subscribe('BTC-USD', (ticker) => {
  console.log(`[${ticker.exchange}] ${ticker.symbol} → ${ticker.last}`);
});

// Order‑book subscription
await aggregator.subscribeOrderBook('ETH-USD', (book) => {
  console.log(`[${book.exchange}] bids[0]=${book.bids[0].price}`);
});
```

*Behind the scenes*
1. `DexAggregator.subscribe` iterates over all registered exchanges.
2. For each exchange that **contains** the symbol (direct key or via `base` match) it calls `ex.subscribeTicker`.
3. The callback is wrapped to add `exchange` to the payload.
4. If **no exchange** supports the symbol, a warning is logged.

---

## 7️⃣ Future Execution API (outline)

```ts
/** Order side + size + price (optional) */
export type PlaceOrderParams = {
  symbol: string;
  side: 'buy' | 'sell';
  size: string;               // string to keep precision
  price?: string;             // limit price; omitted → market
  tif?: 'GTC' | 'IOC' | 'FOK';
  // optional: leverage, reduceOnly, etc.
};

/** Result returned to the caller */
export type PlaceOrderResult = {
  exchange: string;
  orderId: number | string;
  status: 'submitted' | 'rejected';
  raw?: unknown;
};

/** New method on IExchange */
placeOrder(params: PlaceOrderParams): Promise<PlaceOrderResult>;
```

*Delta‑neutral example* (two simultaneous orders on different exchanges):

```ts
async function deltaNeutral(
  symbol: string,
  size: string,
  priceA: string,
  priceB: string,
) {
  const [exA, exB] = aggregator.pickTwoExchanges(symbol);
  await Promise.all([
    exA.placeOrder({ symbol, side: 'buy',  size, price: priceA }),
    exB.placeOrder({ symbol, side: 'sell', size, price: priceB }),
  ]);
}
```

The aggregator can later expose a helper `placeDeltaNeutral` that hides the two‑exchange plumbing.

---

## 8️⃣ Error Handling & Rate‑Limits

| Situation | Core response |
|-----------|----------------|
| **Exchange returns an error** | Propagate as `Error` with `exchange` field attached (`error.exchange = ex.id`). |
| **Rate‑limit reached** | `SubscriptionManager` already emits `maxReconnects`; the aggregator will abort all subscriptions for that exchange and log a warning. |
| **Symbol not found** | `subscribe` resolves but **does not** call the callback; a `console.warn` is emitted. |
| **Funding‑fee mismatch** | Normalisation always converts to a **percentage** (`0‑100`). If the source provides a different scale, the adapter throws a descriptive error during mapping. |

---

## 9️⃣ Extending the SDK – Adding a New Exchange

1. **Create an adapter** that implements `IExchange`.
2. **Map raw responses** to the unified types using the normalisation table above.
3. **Register** the adapter in the consumer app:

```ts
const aggregator = new DexAggregator();
aggregator.register(new HyperliquidAdapter({ httpUrl, wsUrl }));
aggregator.register(new LighterAdapter({ httpUrl, wsUrl }));
// future: aggregator.register(new NewDexAdapter(...));
await aggregator.connect();
```

No changes to the aggregator code are required; the new exchange instantly participates in all subscription calls.

---

## 10️⃣ Summary of the Design

| ✅ Feature | Implementation |
|-----------|----------------|
| **Unified market list** | `MarketMetadataWithExchange` in `registry.ts`. |
| **Consistent ticker / order‑book** | `UnifiedTicker` & `UnifiedOrderBook` schemas (valibot). |
| **Cross‑exchange subscription** | `DexAggregator.subscribe` & `subscribeOrderBook`. |
| **Normalization layer** | Private `normalize*` helpers inside each adapter (price, size, fees, timestamps). |
| **Extensibility** | Only `IExchange` contract needed for new adapters. |
| **Future execution** | Planned `placeOrder` & delta‑neutral helpers (same contract). |
| **Fee handling** | All funding‑fee percentages exposed as `Number` % (0‑100). |
| **Decimals** | Stored in `MarketMetadata.precision`; callers can use `roundToTickSize` / `roundToStepSize` from `helpers.ts`. |

---

## 11️⃣ Next Steps (implementation roadmap)

| Milestone | Tasks |
|-----------|-------|
| **1️⃣ Normalisation in adapters** | Add `normalizeTicker`, `normalizeOrderBook`, `normalizeFunding` in both `hyperliquid` and `lighter` adapters. |
| **2️⃣ DexAggregator enhancements** | - Add `pickExchange(symbol)` (simple latency‑based heuristic). <br> - Return `exchange` in subscription callbacks (already done). |
| **3️⃣ Execution stub** | Extend `IExchange` with `placeOrder` (no‑op for now) and expose a high‑level `aggregator.placeOrder`. |
| **4️⃣ Tests** | Write unit tests for normalisation and subscription routing. |
| **5️⃣ Documentation** | Publish the design (this file) and auto‑generated API docs (`SPECS.md`). |
| **6️⃣ Release** | Bump version, run `npm run build`, ensure TypeScript compilation passes (already verified). |

---

*Feel free to ask for any specific implementation details or code snippets – I’m ready to dive into the next development phase!*
