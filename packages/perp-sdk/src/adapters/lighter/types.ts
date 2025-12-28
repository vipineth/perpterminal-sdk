// ============================================================
// Primitives and Common Types
// ============================================================

export type AccountIndex = number;
export type MarketId = number;
export type L1Address = string;
export type Timestamp = number;

export type Resolution =
  | "1m"
  | "5m"
  | "15m"
  | "30m"
  | "1h"
  | "4h"
  | "12h"
  | "1d"
  | "1w";
export type OrderSide = "buy" | "sell";
export type PositionSide = "long" | "short";
export type SortOrder = "asc" | "desc";
export type QueryBy = "index" | "l1_address";
export type BlockQueryBy = "commitment" | "height";
export type TxQueryBy = "hash" | "sequence_index";
export type MarketType = "perp" | "spot" | "all";
export type ExportType = "funding" | "trade";
export type DepositStatus = "all" | "pending" | "claimable";

// ============================================================
// Response Wrapper
// ============================================================

export interface ApiResponse<T = unknown> {
  code: number;
  message?: string;
  data?: T;
}

// ============================================================
// Status API
// ============================================================

export interface StatusResponse {
  status: number;
  network_id: number;
  timestamp: number;
}

// ============================================================
// Account Types
// ============================================================

export interface Position {
  market_id: MarketId;
  ooc: number; // Open order count
  sign: 1 | -1; // 1 = Long, -1 = Short
  position: string;
  avg_entry_price: string;
  position_value: string;
  unrealized_pnl: string;
  realized_pnl: string;
}

export interface DetailedAccount {
  account_index: AccountIndex;
  status: 0 | 1; // 0 = inactive, 1 = active
  collateral: string;
  positions: Position[];
}

export interface DetailedAccountsResponse {
  code: number;
  message?: string;
  accounts: DetailedAccount[];
}

export interface SubAccount {
  account_index: AccountIndex;
  name: string;
  master_account_index?: AccountIndex;
  account_type: number;
}

export interface SubAccountsResponse {
  code: number;
  message?: string;
  sub_accounts: SubAccount[];
}

export interface AccountLimit {
  market_id: MarketId;
  max_buy_size: string;
  max_sell_size: string;
}

export interface AccountLimitsResponse {
  code: number;
  message?: string;
  limits: AccountLimit[];
}

export interface AccountMetadata {
  account_index: AccountIndex;
  l1_address: L1Address;
  name: string;
  status: number;
  master_account_index?: AccountIndex;
  account_type: number;
  referral_code?: string;
  tier?: string;
  created_at?: number;
}

export interface AccountMetadatasResponse {
  code: number;
  message?: string;
  metadatas: AccountMetadata[];
}

export interface PnLEntry {
  timestamp: number;
  trade_pnl: number;
  trade_spot_pnl: number;
  inflow: number;
  outflow: number;
  spot_outflow: number;
  spot_inflow: number;
  pool_pnl: number;
  pool_inflow: number;
  pool_outflow: number;
  pool_total_shares: number;
}

export interface AccountPnLResponse {
  code: number;
  message?: string;
  pnl: PnLEntry[];
}

export interface L1MetadataResponse {
  code: number;
  message?: string;
  l1_address: L1Address;
  account_index?: AccountIndex;
}

export interface LiquidationInfo {
  market_id: MarketId;
  timestamp: number;
  size: string;
  price: string;
  side: PositionSide;
}

export interface LiquidationInfosResponse {
  code: number;
  message?: string;
  liquidations: LiquidationInfo[];
}

export interface PositionFunding {
  timestamp: number;
  market_id: MarketId;
  funding_id: number;
  change: string;
  rate: string;
  position_size: string;
  position_side: PositionSide;
}

export interface PositionFundingsResponse {
  code: number;
  message?: string;
  position_fundings: PositionFunding[];
  next_cursor?: string;
}

// ============================================================
// Order Types
// ============================================================

export interface Order {
  order_id: number;
  account_index: AccountIndex;
  market_id: MarketId;
  side: OrderSide;
  size: string;
  remaining_size: string;
  price: string;
  status: string;
  type: string;
  time_in_force?: string;
  created_at: number;
  updated_at?: number;
}

export interface OrdersResponse {
  code: number;
  message?: string;
  orders: Order[];
  next_cursor?: string;
}

// ============================================================
// Market / OrderBook Types
// ============================================================

export interface PriceLevel {
  price: string;
  size: string;
}

// OrderBook from /api/v1/orderBooks returns market metadata, NOT bids/asks
export interface OrderBook {
  symbol: string;
  market_id: MarketId;
  market_type: "perp" | "spot";
  base_asset_id: number;
  quote_asset_id: number;
  status: string;
  taker_fee: string;
  maker_fee: string;
  liquidation_fee?: string;
  min_base_amount: string;
  min_quote_amount: string;
  order_quote_limit: string;
  supported_size_decimals: number;
  supported_price_decimals: number;
  supported_quote_decimals: number;
}

export interface OrderBooksResponse {
  code: number;
  message?: string;
  order_books: OrderBook[];
}

// SimpleOrder from /api/v1/orderBookOrders - the actual order book depth
export interface SimpleOrder {
  order_index: number;
  order_id: string;
  owner_account_index: number;
  initial_base_amount: string;
  remaining_base_amount: string;
  price: string;
  order_expiry: number;
}

// OrderBookDepth from /api/v1/orderBookOrders - contains actual bids/asks
export interface OrderBookDepthResponse {
  code: number;
  message?: string;
  total_asks: number;
  asks: SimpleOrder[];
  total_bids: number;
  bids: SimpleOrder[];
}

export interface MarketConfig {
  max_leverage: number;
  funding_interval_seconds: number;
}

export interface OrderBookDetail {
  symbol: string;
  market_id: MarketId;
  market_type: "perp" | "spot";
  base_asset_id: number;
  quote_asset_id: number;
  status: number;
  taker_fee: string;
  maker_fee: string;
  liquidation_fee?: string;
  min_base_amount: string;
  min_quote_amount: string;
  order_quote_limit: string;
  supported_size_decimals: number;
  supported_price_decimals: number;
  supported_quote_decimals: number;
  size_decimals: number;
  price_decimals: number;
  quote_multiplier: number;
  default_initial_margin_fraction?: number;
  min_initial_margin_fraction?: number;
  maintenance_margin_fraction?: number;
  closeout_margin_fraction?: number;
  last_trade_price: number;
  daily_trades_count: number;
  daily_base_token_volume: number;
  daily_quote_token_volume: number;
  daily_price_low: number;
  daily_price_high: number;
  daily_price_change: number;
  open_interest?: number;
  daily_chart?: Record<string, number>;
  market_config?: MarketConfig;
}

export interface OrderBookDetailsResponse {
  code: number;
  message?: string;
  order_book_details: OrderBookDetail[];
}

export interface AssetDetail {
  asset_id: number;
  symbol: string;
  decimals: number;
  l1_address?: L1Address;
}

export interface AssetDetailsResponse {
  code: number;
  message?: string;
  assets: AssetDetail[];
}

// ============================================================
// Trade Types
// ============================================================

export interface Trade {
  trade_id: number;
  market_id: MarketId;
  price: string;
  size: string;
  side: OrderSide;
  maker_account_index: AccountIndex;
  taker_account_index: AccountIndex;
  maker_fee: string;
  taker_fee: string;
  timestamp: number;
  block_height?: number;
}

export interface TradesResponse {
  code: number;
  message?: string;
  trades: Trade[];
}

// ============================================================
// Candlestick Types
// ============================================================

export interface Candlestick {
  timestamp: number;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  quote_volume?: string;
}

export interface CandlesticksResponse {
  code: number;
  message?: string;
  candlesticks: Candlestick[];
}

// ============================================================
// Funding Types
// ============================================================

export interface FundingRate {
  market_id: MarketId;
  funding_rate: string;
  premium: string;
  index_price: string;
  mark_price: string;
  next_funding_time: number;
}

export interface FundingRatesResponse {
  code: number;
  message?: string;
  funding_rates: FundingRate[];
}

export interface FundingEntry {
  timestamp: number;
  market_id: MarketId;
  funding_rate: string;
  premium: string;
  index_price: string;
  mark_price: string;
}

export interface FundingsResponse {
  code: number;
  message?: string;
  fundings: FundingEntry[];
}

// ============================================================
// Transaction Types
// ============================================================

export interface Transaction {
  tx_hash: string;
  sequence_index: number;
  type: number;
  account_index?: AccountIndex;
  status: number;
  block_height: number;
  timestamp: number;
  l1_tx_hash?: string;
  data?: unknown;
}

export interface TxsResponse {
  code: number;
  message?: string;
  txs: Transaction[];
  next_cursor?: string;
}

// ============================================================
// Block Types
// ============================================================

export interface Block {
  block_height: number;
  commitment: string;
  timestamp: number;
  tx_count: number;
}

export interface BlocksResponse {
  code: number;
  message?: string;
  blocks: Block[];
}

// ============================================================
// Deposit / Withdrawal / Transfer History
// ============================================================

export interface DepositRecord {
  l1_tx_hash: string;
  account_index: AccountIndex;
  amount: string;
  status: string;
  timestamp: number;
  claimed_at?: number;
}

export interface DepositHistoryResponse {
  code: number;
  message?: string;
  deposits: DepositRecord[];
}

export interface WithdrawalRecord {
  tx_hash: string;
  account_index: AccountIndex;
  amount: string;
  destination: L1Address;
  status: string;
  timestamp: number;
  claimed_at?: number;
}

export interface WithdrawHistoryResponse {
  code: number;
  message?: string;
  withdrawals: WithdrawalRecord[];
}

export interface TransferRecord {
  tx_hash: string;
  from_account_index: AccountIndex;
  to_account_index: AccountIndex;
  amount: string;
  timestamp: number;
}

export interface TransferHistoryResponse {
  code: number;
  message?: string;
  transfers: TransferRecord[];
}

export interface TransferFeeInfoResponse {
  code: number;
  message?: string;
  fee: string;
  min_amount: string;
}

export interface WithdrawalDelayResponse {
  code: number;
  message?: string;
  delay_seconds: number;
}

// ============================================================
// API Keys / Tokens
// ============================================================

export interface ApiKey {
  api_key_index: number;
  account_index: AccountIndex;
  public_key: string;
  created_at: number;
  last_used_at?: number;
}

export interface AccountApiKeysResponse {
  code: number;
  message?: string;
  api_keys: ApiKey[];
}

export interface TokenInfo {
  token_id: string;
  account_index: AccountIndex;
  scopes: string[];
  expiry: number;
  created_at: number;
  sub_account_access: boolean;
}

export interface TokensResponse {
  code: number;
  message?: string;
  tokens: TokenInfo[];
}

export interface CreateTokenResponse {
  code: number;
  message?: string;
  api_token: string;
}

// ============================================================
// Bridge Types
// ============================================================

export interface BridgeInfo {
  bridge_id: number;
  l1_address: L1Address;
  amount: string;
  status: string;
  is_fast: boolean;
  timestamp: number;
}

export interface BridgesResponse {
  code: number;
  message?: string;
  bridges: BridgeInfo[];
}

export interface IsNextBridgeFastResponse {
  code: number;
  message?: string;
  is_fast: boolean;
}

export interface FastBridgeInfoResponse {
  code: number;
  message?: string;
  available_liquidity: string;
  fee_percentage: string;
  min_amount: string;
  max_amount: string;
}

// ============================================================
// Referral Types
// ============================================================

export interface ReferralPointEntry {
  l1_address: L1Address;
  total_points: number;
  week_points: number;
  total_reward_points: number;
  week_reward_points: number;
  reward_point_multiplier: string;
}

export interface ReferralPointsResponse {
  code: number;
  message?: string;
  referrals: ReferralPointEntry[];
  user_total_points: number;
  user_last_week_points: number;
  user_total_referral_reward_points: number;
  user_last_week_referral_reward_points: number;
  reward_point_multiplier: string;
}

export interface UseReferralResponse {
  code: number;
  message?: string;
  success: boolean;
}

// ============================================================
// Exchange Stats
// ============================================================

export interface ExchangeStatsResponse {
  code: number;
  message?: string;
  total_volume_24h: string;
  total_trades_24h: number;
  total_users: number;
  total_open_interest: string;
}

// ============================================================
// Public Pools
// ============================================================

export interface PublicPoolShare {
  public_pool_index: number;
  shares_amount: number;
  entry_usdc: string;
}

export interface DailyReturn {
  timestamp: number;
  return_percentage: number;
}

export interface SharePrice {
  timestamp: number;
  price: string;
}

export interface PublicPoolMetadata {
  code: number;
  message?: string;
  account_index: AccountIndex;
  created_at: number;
  master_account_index: AccountIndex;
  account_type: number;
  name: string;
  l1_address: L1Address;
  annual_percentage_yield: number;
  sharpe_ratio: number;
  status: number;
  operator_fee: string;
  total_asset_value: string;
  total_shares: number;
  account_share?: PublicPoolShare;
}

export interface PublicPoolsMetadataResponse {
  code: number;
  message?: string;
  pools: PublicPoolMetadata[];
}

// ============================================================
// Announcements
// ============================================================

export interface Announcement {
  id: string;
  title: string;
  content: string;
  type: string;
  created_at: number;
  expires_at?: number;
}

export interface AnnouncementsResponse {
  code: number;
  message?: string;
  announcements: Announcement[];
}

// ============================================================
// Next Nonce
// ============================================================

export interface NextNonceResponse {
  code: number;
  message?: string;
  next_nonce: number;
}

// ============================================================
// Export Data
// ============================================================

export interface ExportDataResponse {
  code: number;
  message?: string;
  data: string; // CSV or JSON string
}

// ============================================================
// Transaction Sending
// ============================================================

export interface SendTxRequest {
  type: string;
  tx: unknown;
  wait_for_confirmation?: boolean;
}

export interface SendTxResponse {
  code: number;
  message?: string;
  tx_hash: string;
  sequence_index?: number;
}

export interface SendTxBatchRequest {
  txs: unknown[];
}

export interface SendTxBatchResponse {
  code: number;
  message?: string;
  results: Array<{
    tx_hash: string;
    sequence_index?: number;
    error?: string;
  }>;
}

// ============================================================
// Notification
// ============================================================

export interface AckNotificationRequest {
  notif_id: string;
  account_index: AccountIndex;
}

export interface AckNotificationResponse {
  code: number;
  message?: string;
  success: boolean;
}

// ============================================================
// Change Account Tier
// ============================================================

export interface ChangeAccountTierRequest {
  account_index: AccountIndex;
  new_tier: string;
}

export interface ChangeAccountTierResponse {
  code: number;
  message?: string;
  success: boolean;
}

// ============================================================
// WebSocket Types
// ============================================================

export interface WsSubscription {
  type: "subscribe" | "unsubscribe";
  channel: string;
}

export interface WsOrderBookSubscription extends WsSubscription {
  channel: `order_book/${MarketId}`;
}

export interface WsAccountSubscription extends WsSubscription {
  channel: `account_all/${AccountIndex}`;
}

export interface WsPriceLevel {
  price: string;
  size: string;
}

export interface WsOrderBook {
  asks: WsPriceLevel[];
  bids: WsPriceLevel[];
}

export interface WsOrderBookSnapshot {
  type: "subscribed/order_book";
  channel: string;
  order_book: WsOrderBook;
}

export interface WsOrderBookUpdate {
  type: "update/order_book";
  channel: string;
  order_book: WsOrderBook;
}

export interface WsAccountState {
  account_index: AccountIndex;
  collateral: string;
  positions: Position[];
  orders: Order[];
}

export interface WsAccountSnapshot {
  type: "subscribed/account_all";
  channel: string;
  account: WsAccountState;
}

export interface WsAccountUpdate {
  type: "update/account_all";
  channel: string;
  account: WsAccountState;
}

export interface WsConnected {
  type: "connected";
}

export interface WsPing {
  type: "ping";
}

export interface WsPong {
  type: "pong";
}

export type WsMessage =
  | WsConnected
  | WsPing
  | WsPong
  | WsOrderBookSnapshot
  | WsOrderBookUpdate
  | WsAccountSnapshot
  | WsAccountUpdate
  | { type: "error"; message: string };
