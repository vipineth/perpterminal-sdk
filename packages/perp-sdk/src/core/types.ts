import * as v from "valibot";

// --- Error Types ---

export class SDKError extends Error {
  public readonly code: string;

  constructor(message: string, code: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
    this.name = "SDKError";
  }
}

export class ConnectionError extends SDKError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, "CONNECTION_ERROR", options);
    this.name = "ConnectionError";
  }
}

export class SubscriptionError extends SDKError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, "SUBSCRIPTION_ERROR", options);
    this.name = "SubscriptionError";
  }
}

export class RequestError extends SDKError {
  constructor(
    message: string,
    public readonly status?: number,
    options?: ErrorOptions,
  ) {
    super(message, "REQUEST_ERROR", options);
    this.name = "RequestError";
  }
}

// --- Generic Types ---

export type WithRaw<TNormalized, TRaw> = TNormalized & { _raw: TRaw };

// --- Exchange IDs ---

export type ExchangeId = "hyperliquid" | "lighter";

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
  id: string | number; // Unified ID (symbol or internal ID)
  symbol: string; // "BTC-USD"
  base: string; // "BTC"
  quote: string; // "USD"
  exchangeSpecificId: string | number; // e.g., 4 (HL index) or 100 (Lighter ID)
  precision: {
    price: number; // Decimal places (e.g., 2 for 0.01)
    amount: number; // Decimal places (e.g., 4 for 0.0001)
  };
  limits?: {
    minSize?: number;
    minCost?: number; // Min notional
    maxLeverage?: number;
    tickSize?: number; // e.g., 0.5
    stepSize?: number; // e.g., 0.001
  };
  raw?: unknown; // Store original exchange metadata
}

// --- Interface ---

export interface IExchange {
  readonly id: ExchangeId;
  readonly markets: Map<string, MarketMetadata>;
  readonly isConnected: boolean;

  connect(): Promise<void>;
  disconnect(): Promise<void>;

  fetchOrderBook(
    symbol: string,
    depth?: number,
  ): Promise<WithRaw<UnifiedOrderBook, unknown>>;
  fetchTicker(symbol: string): Promise<WithRaw<UnifiedTicker, unknown>>;

  subscribeTicker(
    symbol: string,
    callback: (ticker: WithRaw<UnifiedTicker, unknown>) => void,
  ): Promise<void>;

  subscribeOrderBook(
    symbol: string,
    callback: (book: WithRaw<UnifiedOrderBook, unknown>) => void,
  ): Promise<void>;
}
