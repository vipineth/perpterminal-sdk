import * as v from 'valibot';

// --- Generic Types ---

export type WithRaw<TNormalized, TRaw> = TNormalized & { _raw: TRaw };

// --- Unified Schemas ---

export const UnifiedTickerSchema = v.object({
  symbol: v.string(),
  timestamp: v.number(),
  last: v.number(),
  bid: v.number(),
  ask: v.number(),
  volume: v.number(), // 24h volume
  quoteVolume: v.nullable(v.number()), // 24h quote volume (optional)
});

export type UnifiedTicker = v.InferOutput<typeof UnifiedTickerSchema>;

export const UnifiedOrderBookSchema = v.object({
  symbol: v.string(),
  timestamp: v.number(),
  bids: v.array(v.object({ price: v.string(), size: v.string() })), // Keeping as strings to preserve precision if needed, or number if float is preferred
  asks: v.array(v.object({ price: v.string(), size: v.string() })),
});

export type UnifiedOrderBook = v.InferOutput<typeof UnifiedOrderBookSchema>;

// --- Helper Types ---

export interface MarketMetadata {
  id: string | number;         // Unified ID (symbol or internal ID)
  symbol: string;              // "BTC-USD"
  base: string;                // "BTC"
  quote: string;               // "USD"
  exchangeSpecificId: string | number; // e.g., 4 (HL index) or 100 (Lighter ID)
  precision: {
    price: number;             // Decimal places (e.g., 2 for 0.01)
    amount: number;            // Decimal places (e.g., 4 for 0.0001)
  };
  limits?: {
    minSize?: number;
    minCost?: number;          // Min notional
    maxLeverage?: number;
    tickSize?: number;         // e.g., 0.5
    stepSize?: number;         // e.g., 0.001
  };
  raw?: any;                   // Store original exchange metadata
}

// --- Interface ---

export interface IExchange {
  /** Unique identifier (e.g., 'hyperliquid', 'lighter') */
  readonly id: string;
  
  /** Dictionary of loaded markets (Symbol -> Metadata) */
  readonly markets: Map<string, MarketMetadata>;

  // --- Lifecycle ---
  connect(): Promise<void>;
  disconnect(): Promise<void>;

  // --- Public Data (Unified) ---
  // --- Public Data (Unified) ---
  fetchOrderBook(symbol: string, depth?: number): Promise<WithRaw<UnifiedOrderBook, any>>;
  fetchTicker(symbol: string): Promise<WithRaw<UnifiedTicker, any>>;
  
  // --- Real-time Subscriptions ---
  /**
   * Subscribe to ticker updates.
   * @param symbol Unified Symbol (e.g. "BTC-USD")
   * @param callback Function called on update
   */
  subscribeTicker(symbol: string, callback: (ticker: WithRaw<UnifiedTicker, any>) => void): Promise<void>;
  
  /**
   * Subscribe to orderbook updates.
   */
  subscribeOrderBook(symbol: string, callback: (book: WithRaw<UnifiedOrderBook, any>) => void): Promise<void>;
  
  // --- Private Execution (Unified) & Other methods can be added later ---
}
