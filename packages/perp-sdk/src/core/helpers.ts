// ============================================================
// Trading Helpers
// ============================================================
// Provides utilities for slippage protection, price calculations,
// and grouped order management (OTO, OCO, OTOCO).

// ============================================================
// Slippage Protection
// ============================================================

export interface SlippageConfig {
  /** Maximum allowed slippage as a decimal (0.01 = 1%) */
  maxSlippage: number;
  /** Reference price for slippage calculation */
  referencePrice: number;
}

/**
 * Calculate the acceptable execution price with slippage protection.
 * @param referencePrice - The ideal price (e.g., current mid price)
 * @param maxSlippage - Maximum slippage as decimal (0.01 = 1%)
 * @param isSell - True if selling (will get lower price), false if buying (will pay higher)
 * @returns The worst acceptable price
 */
export function calculateSlippagePrice(
  referencePrice: number,
  maxSlippage: number,
  isSell: boolean,
): number {
  const multiplier = isSell ? 1 - maxSlippage : 1 + maxSlippage;
  return referencePrice * multiplier;
}

/**
 * Check if an execution price is within acceptable slippage.
 */
export function isWithinSlippage(
  executionPrice: number,
  referencePrice: number,
  maxSlippage: number,
  isSell: boolean,
): boolean {
  const worstPrice = calculateSlippagePrice(
    referencePrice,
    maxSlippage,
    isSell,
  );
  return isSell ? executionPrice >= worstPrice : executionPrice <= worstPrice;
}

// ============================================================
// Order Book Analysis
// ============================================================

export interface OrderBookLevel {
  price: number;
  size: number;
}

export interface OrderBook {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
}

/**
 * Simulate market order execution against an order book.
 * @returns The average execution price and filled size
 */
export function simulateMarketOrder(
  orderBook: OrderBook,
  size: number,
  isSell: boolean,
): { avgPrice: number; filledSize: number; levels: number } {
  const levels = isSell ? orderBook.bids : orderBook.asks;

  let remainingSize = size;
  let totalValue = 0;
  let levelsUsed = 0;

  for (const level of levels) {
    if (remainingSize <= 0) break;

    const fillSize = Math.min(remainingSize, level.size);
    totalValue += fillSize * level.price;
    remainingSize -= fillSize;
    levelsUsed++;
  }

  const filledSize = size - remainingSize;
  const avgPrice = filledSize > 0 ? totalValue / filledSize : 0;

  return { avgPrice, filledSize, levels: levelsUsed };
}

/**
 * Check if a market order can be executed within slippage constraints.
 */
export function canExecuteWithinSlippage(
  orderBook: OrderBook,
  size: number,
  isSell: boolean,
  referencePrice: number,
  maxSlippage: number,
): {
  canExecute: boolean;
  expectedPrice: number;
  expectedSlippage: number;
  reason?: string;
} {
  const { avgPrice, filledSize } = simulateMarketOrder(orderBook, size, isSell);

  if (filledSize < size) {
    return {
      canExecute: false,
      expectedPrice: avgPrice,
      expectedSlippage: 0,
      reason: `Insufficient liquidity: only ${filledSize} / ${size} available`,
    };
  }

  const actualSlippage = Math.abs(avgPrice - referencePrice) / referencePrice;
  const withinSlippage = isWithinSlippage(
    avgPrice,
    referencePrice,
    maxSlippage,
    isSell,
  );

  return {
    canExecute: withinSlippage,
    expectedPrice: avgPrice,
    expectedSlippage: actualSlippage,
    reason: withinSlippage
      ? undefined
      : `Slippage too high: ${(actualSlippage * 100).toFixed(2)}%`,
  };
}

// ============================================================
// Grouped Orders
// ============================================================

export enum OrderGroupType {
  /** One Triggers the Other: First order triggers second */
  OTO = "OTO",
  /** One Cancels the Other: Both placed, one cancels the other when filled */
  OCO = "OCO",
  /** One Triggers A One Cancels the Other: First triggers an OCO */
  OTOCO = "OTOCO",
}

export interface GroupedOrderConfig {
  type: OrderGroupType;
  orders: OrderParams[];
}

export interface OrderParams {
  side: "buy" | "sell";
  size: number;
  price?: number; // undefined for market orders
  orderType:
    | "limit"
    | "market"
    | "stopLoss"
    | "takeProfit"
    | "stopLossLimit"
    | "takeProfitLimit";
  triggerPrice?: number;
  reduceOnly?: boolean;
  timeInForce?: "GTC" | "IOC" | "FOK" | "ALO";
}

/**
 * Validate a grouped order configuration.
 */
export function validateGroupedOrder(config: GroupedOrderConfig): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  switch (config.type) {
    case OrderGroupType.OTO:
      if (config.orders.length !== 2) {
        errors.push("OTO requires exactly 2 orders");
      }
      break;

    case OrderGroupType.OCO:
      if (config.orders.length !== 2) {
        errors.push("OCO requires exactly 2 orders");
      }
      // OCO typically has one take profit and one stop loss
      break;

    case OrderGroupType.OTOCO:
      if (config.orders.length !== 3) {
        errors.push("OTOCO requires exactly 3 orders");
      }
      break;
  }

  // Validate each order
  config.orders.forEach((order, i) => {
    if (order.size <= 0) {
      errors.push(`Order ${i + 1}: size must be positive`);
    }
    if (order.orderType === "limit" && order.price === undefined) {
      errors.push(`Order ${i + 1}: limit orders require a price`);
    }
    if (
      (order.orderType === "stopLoss" || order.orderType === "takeProfit") &&
      order.triggerPrice === undefined
    ) {
      errors.push(
        `Order ${i + 1}: stop/take profit orders require a trigger price`,
      );
    }
  });

  return { valid: errors.length === 0, errors };
}

// ============================================================
// Position Sizing
// ============================================================

export interface PositionSizeParams {
  accountEquity: number;
  riskPercentage: number; // e.g., 0.02 = 2% risk per trade
  entryPrice: number;
  stopLossPrice: number;
}

/**
 * Calculate position size based on risk percentage.
 */
export function calculatePositionSize(params: PositionSizeParams): {
  size: number;
  riskAmount: number;
  stopLossDistance: number;
} {
  const { accountEquity, riskPercentage, entryPrice, stopLossPrice } = params;

  const riskAmount = accountEquity * riskPercentage;
  const stopLossDistance = Math.abs(entryPrice - stopLossPrice);
  const size = stopLossDistance > 0 ? riskAmount / stopLossDistance : 0;

  return { size, riskAmount, stopLossDistance };
}

// ============================================================
// Price Formatting
// ============================================================

/**
 * Round price to tick size.
 */
export function roundToTickSize(price: number, tickSize: number): number {
  return Math.round(price / tickSize) * tickSize;
}

/**
 * Round size to step size.
 */
export function roundToStepSize(size: number, stepSize: number): number {
  return Math.floor(size / stepSize) * stepSize;
}

/**
 * Format price with specified decimals.
 */
export function formatPrice(price: number, decimals: number): string {
  return price.toFixed(decimals);
}

/**
 * Parse price string to number.
 */
export function parsePrice(priceStr: string): number {
  const price = parseFloat(priceStr);
  if (Number.isNaN(price)) {
    throw new Error(`Invalid price: ${priceStr}`);
  }
  return price;
}
