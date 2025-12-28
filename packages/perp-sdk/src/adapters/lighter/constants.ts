// ============================================================
// Lighter API Constants
// ============================================================

// Base URLs
export const MAINNET_HTTP_URL = "https://mainnet.zklighter.elliot.ai";
export const MAINNET_WS_URL = "wss://mainnet.zklighter.elliot.ai/stream";

// API Version
export const API_VERSION = "v1";
export const API_BASE_PATH = `/api/${API_VERSION}`;

// Endpoints - Account
export const ACCOUNT_ENDPOINT = `${API_BASE_PATH}/account`;
export const ACCOUNTS_BY_L1_ENDPOINT = `${API_BASE_PATH}/accountsByL1Address`;
export const ACCOUNT_LIMITS_ENDPOINT = `${API_BASE_PATH}/accountLimits`;
export const ACCOUNT_METADATA_ENDPOINT = `${API_BASE_PATH}/accountMetadata`;
export const ACCOUNT_PNL_ENDPOINT = `${API_BASE_PATH}/pnl`;
export const L1_METADATA_ENDPOINT = `${API_BASE_PATH}/l1Metadata`;
export const LIQUIDATIONS_ENDPOINT = `${API_BASE_PATH}/liquidations`;
export const POSITION_FUNDING_ENDPOINT = `${API_BASE_PATH}/positionFunding`;

// Endpoints - Orders
export const ACTIVE_ORDERS_ENDPOINT = `${API_BASE_PATH}/accountActiveOrders`;
export const INACTIVE_ORDERS_ENDPOINT = `${API_BASE_PATH}/accountInactiveOrders`;

// Endpoints - Markets
export const ORDER_BOOKS_ENDPOINT = `${API_BASE_PATH}/orderBooks`;
export const ORDER_BOOK_DETAILS_ENDPOINT = `${API_BASE_PATH}/orderBookDetails`;
export const ORDER_BOOK_ORDERS_ENDPOINT = `${API_BASE_PATH}/orderBookOrders`;
export const ASSET_DETAILS_ENDPOINT = `${API_BASE_PATH}/assetDetails`;
export const EXCHANGE_STATS_ENDPOINT = `${API_BASE_PATH}/exchangeStats`;

// Endpoints - Trades
export const RECENT_TRADES_ENDPOINT = `${API_BASE_PATH}/recentTrades`;
export const TRADES_ENDPOINT = `${API_BASE_PATH}/trades`;

// Endpoints - Candles
export const CANDLESTICKS_ENDPOINT = `${API_BASE_PATH}/candlesticks`;
export const CANDLES_ENDPOINT = `${API_BASE_PATH}/candles`;

// Endpoints - Funding
export const FUNDING_RATES_ENDPOINT = `${API_BASE_PATH}/funding-rates`;
export const FUNDINGS_ENDPOINT = `${API_BASE_PATH}/fundings`;

// Endpoints - Transactions
export const TX_ENDPOINT = `${API_BASE_PATH}/tx`;
export const TXS_ENDPOINT = `${API_BASE_PATH}/txs`;
export const ACCOUNT_TXS_ENDPOINT = `${API_BASE_PATH}/accountTxs`;
export const TX_FROM_L1_ENDPOINT = `${API_BASE_PATH}/txFromL1TxHash`;
export const SEND_TX_ENDPOINT = `${API_BASE_PATH}/sendTx`;
export const SEND_TX_BATCH_ENDPOINT = `${API_BASE_PATH}/sendTxBatch`;

// Endpoints - Blocks
export const BLOCK_ENDPOINT = `${API_BASE_PATH}/block`;
export const BLOCKS_ENDPOINT = `${API_BASE_PATH}/blocks`;
export const BLOCK_TXS_ENDPOINT = `${API_BASE_PATH}/blockTxs`;

// Endpoints - History
export const DEPOSIT_HISTORY_ENDPOINT = `${API_BASE_PATH}/deposit/history`;
export const WITHDRAW_HISTORY_ENDPOINT = `${API_BASE_PATH}/withdraw/history`;
export const TRANSFER_HISTORY_ENDPOINT = `${API_BASE_PATH}/transfer/history`;
export const TRANSFER_FEE_INFO_ENDPOINT = `${API_BASE_PATH}/transferFeeInfo`;
export const WITHDRAWAL_DELAY_ENDPOINT = `${API_BASE_PATH}/withdrawalDelay`;

// Endpoints - API Keys/Tokens
export const API_KEYS_ENDPOINT = `${API_BASE_PATH}/apikeys`;
export const NEXT_NONCE_ENDPOINT = `${API_BASE_PATH}/nextNonce`;
export const TOKENS_ENDPOINT = `${API_BASE_PATH}/tokens`;
export const CREATE_TOKEN_ENDPOINT = `${API_BASE_PATH}/tokens/create`;
export const REVOKE_TOKEN_ENDPOINT = `${API_BASE_PATH}/tokens/revoke`;

// Endpoints - Bridge
export const BRIDGES_ENDPOINT = `${API_BASE_PATH}/bridges`;
export const IS_NEXT_BRIDGE_FAST_ENDPOINT = `${API_BASE_PATH}/bridges/isNextBridgeFast`;
export const FAST_BRIDGE_INFO_ENDPOINT = `${API_BASE_PATH}/fastbridge/info`;

// Endpoints - Referral
export const REFERRAL_POINTS_ENDPOINT = `${API_BASE_PATH}/referral/points`;
export const USE_REFERRAL_ENDPOINT = `${API_BASE_PATH}/referral/use`;

// Endpoints - Other
export const ANNOUNCEMENT_ENDPOINT = `${API_BASE_PATH}/announcement`;
export const ACK_NOTIFICATION_ENDPOINT = `${API_BASE_PATH}/notification/ack`;
export const PUBLIC_POOLS_ENDPOINT = `${API_BASE_PATH}/publicPoolsMetadata`;
export const EXPORT_ENDPOINT = `${API_BASE_PATH}/export`;
export const CHANGE_TIER_ENDPOINT = `${API_BASE_PATH}/changeAccountTier`;

// Resolutions
export const RESOLUTIONS = [
  "1m",
  "5m",
  "15m",
  "30m",
  "1h",
  "4h",
  "12h",
  "1d",
  "1w",
] as const;

// WebSocket Channels
export const WS_CHANNELS = {
  ORDER_BOOK: "order_book",
  ACCOUNT_ALL: "account_all",
} as const;

// WebSocket Message Types
export const WS_MESSAGE_TYPES = {
  CONNECTED: "connected",
  PING: "ping",
  PONG: "pong",
  SUBSCRIBE: "subscribe",
  UNSUBSCRIBE: "unsubscribe",
  SUBSCRIBED_ORDER_BOOK: "subscribed/order_book",
  UPDATE_ORDER_BOOK: "update/order_book",
  SUBSCRIBED_ACCOUNT: "subscribed/account_all",
  UPDATE_ACCOUNT: "update/account_all",
  ERROR: "error",
} as const;

// Rate Limits
export const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;
export const WS_HEARTBEAT_INTERVAL_MS = 30_000;
export const WS_RECONNECT_DELAY_MS = 1_000;
export const WS_MAX_RECONNECT_DELAY_MS = 30_000;

// Pagination
export const DEFAULT_PAGE_LIMIT = 50;
export const MAX_PAGE_LIMIT = 100;
export const MAX_CANDLES_PER_REQUEST = 2000;

// Precision
export const DEFAULT_PRICE_PRECISION = 2;
export const DEFAULT_SIZE_PRECISION = 4;

// Position Side Constants
export const POSITION_SIDE = {
  LONG: "long",
  SHORT: "short",
} as const;

// Order Side Constants
export const ORDER_SIDE = {
  BUY: "buy",
  SELL: "sell",
} as const;

// Sort Order Constants
export const SORT_ORDER = {
  ASC: "asc",
  DESC: "desc",
} as const;

// Market Type Constants
export const MARKET_TYPE = {
  PERP: "perp",
  SPOT: "spot",
  ALL: "all",
} as const;

// Export Type Constants
export const EXPORT_TYPE = {
  FUNDING: "funding",
  TRADE: "trade",
} as const;

// Deposit Status Constants
export const DEPOSIT_STATUS = {
  ALL: "all",
  PENDING: "pending",
  CLAIMABLE: "claimable",
} as const;

// Account Status
export const ACCOUNT_STATUS = {
  INACTIVE: 0,
  ACTIVE: 1,
} as const;
