import * as v from "valibot";

export const LighterLevelSchema = v.tuple([v.string(), v.string()]);

export const LighterBookSchema = v.object({
  symbol_id: v.number(),
  block_height: v.number(),
  bids: v.array(LighterLevelSchema),
  asks: v.array(LighterLevelSchema),
});

export const LighterMarketSchema = v.object({
  market_id: v.number(),
  symbol: v.string(), // e.g. "BTC-USDC"
  base_asset_id: v.number(),
  quote_asset_id: v.number(),
  // Add other fields as loose object if needed
});

export const LighterMarketsResponseSchema = v.object({
  code: v.number(),
  order_books: v.array(LighterMarketSchema),
});

// Inferred types
export type LighterBook = v.InferOutput<typeof LighterBookSchema>;
export type LighterMarket = v.InferOutput<typeof LighterMarketSchema>;

/** Lighter WebSocket message types */
export interface LighterOrderBookMessage {
  type: "order_book_update" | "snapshot";
  market_id: number;
  bids: [string, string][];
  asks: [string, string][];
}

export interface LighterTradesMessage {
  type: "trades_update";
  market_id: number;
  price: string;
  size: string;
  side: "buy" | "sell";
  timestamp: number;
}

export type LighterWsMessage = LighterOrderBookMessage | LighterTradesMessage;
