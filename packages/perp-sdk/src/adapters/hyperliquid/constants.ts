// ============================================================
// Hyperliquid API Constants
// ============================================================

// Base URLs
export const MAINNET_HTTP_URL = "https://api.hyperliquid.xyz";
export const MAINNET_WS_URL = "wss://api.hyperliquid.xyz/ws";
export const TESTNET_HTTP_URL = "https://api.hyperliquid-testnet.xyz";
export const TESTNET_WS_URL = "wss://api.hyperliquid-testnet.xyz/ws";

// API Endpoints
export const INFO_ENDPOINT = "/info";
export const EXCHANGE_ENDPOINT = "/exchange";

// Chain IDs
export const MAINNET_CHAIN_ID = "0xa4b1"; // Arbitrum One
export const TESTNET_CHAIN_ID = "0x66eee"; // Arbitrum Sepolia

// Rate Limits
export const MAX_WS_CONNECTIONS = 100;
export const MAX_WS_SUBSCRIPTIONS = 1000;
export const MAX_UNIQUE_USERS = 10;
export const MAX_MESSAGES_PER_MINUTE = 2000;
export const MAX_INFLIGHT_POST_MESSAGES = 100;

// WebSocket
export const WS_HEARTBEAT_INTERVAL_MS = 30_000;
export const WS_RECONNECT_DELAY_MS = 1_000;
export const WS_MAX_RECONNECT_DELAY_MS = 30_000;

// Timeouts
export const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;
export const SUBSCRIPTION_WAIT_MS = 5_000;

// Candle Intervals
export const CANDLE_INTERVALS = [
  "1m",
  "3m",
  "5m",
  "15m",
  "30m",
  "1h",
  "2h",
  "4h",
  "8h",
  "12h",
  "1d",
  "3d",
  "1w",
  "1M",
] as const;

// Order Types
export const ORDER_TYPES = {
  LIMIT: "Limit",
  TRIGGER: "Trigger",
  STOP_MARKET: "Stop Market",
  STOP_LIMIT: "Stop Limit",
  TAKE_PROFIT_MARKET: "Take Profit Market",
  TAKE_PROFIT_LIMIT: "Take Profit Limit",
} as const;

// Time in Force
export const TIME_IN_FORCE = {
  GTC: "Gtc", // Good Till Cancel
  IOC: "Ioc", // Immediate or Cancel
  ALO: "Alo", // Add Liquidity Only (Post Only)
} as const;

// Order Grouping
export const ORDER_GROUPING = {
  NA: "na",
  NORMAL_TP_SL: "normalTpsl",
  POSITION_TP_SL: "positionTpsl",
} as const;

// Order Status
export const ORDER_STATUS = {
  OPEN: "open",
  FILLED: "filled",
  CANCELED: "canceled",
  TRIGGERED: "triggered",
  REJECTED: "rejected",
  MARGIN_CANCELED: "marginCanceled",
} as const;

// Position Modes
export const MARGIN_MODES = {
  CROSS: "cross",
  ISOLATED: "isolated",
} as const;

// Defaults
export const DEFAULT_LEVERAGE = 10;
export const DEFAULT_SLIPPAGE_BPS = 50; // 0.5%
export const MAX_LEVERAGE = 50;

// Precision
export const DEFAULT_PRICE_PRECISION = 5;
export const DEFAULT_SIZE_PRECISION = 4;

// Builder Fee
export const MAX_BUILDER_FEE = 0.001; // 0.1%
