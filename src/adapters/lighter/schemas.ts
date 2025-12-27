import * as v from 'valibot';

export const LighterLevelSchema = v.tuple([v.string(), v.string()]);

export const LighterBookSchema = v.object({
  symbol_id: v.number(),
  block_height: v.number(),
  bids: v.array(LighterLevelSchema),
  asks: v.array(LighterLevelSchema)
});

export const LighterMarketSchema = v.object({
  market_id: v.number(),
  symbol: v.string(), // e.g. "BTC-USDC"
  base_asset_id: v.number(),
  quote_asset_id: v.number(),
  // Add other fields as loose object if needed
});

export const LighterMarketsResponseSchema = v.array(LighterMarketSchema);
