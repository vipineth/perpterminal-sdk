import * as v from "valibot";

export const HyperliquidLevelSchema = v.object({
  px: v.string(), // Price
  sz: v.string(), // Size
  n: v.number(), // Number of orders
});

export const HyperliquidBookSchema = v.object({
  coin: v.string(),
  time: v.number(),
  levels: v.tuple([
    v.array(HyperliquidLevelSchema),
    v.array(HyperliquidLevelSchema),
  ]),
});

export const HyperliquidMetaSchema = v.object({
  universe: v.array(
    v.object({
      name: v.string(),
      szDecimals: v.number(),
      maxLeverage: v.number(),
      onlyIsolated: v.optional(v.boolean()),
    }),
  ),
  // ... other fields like spot universe if needed
});
