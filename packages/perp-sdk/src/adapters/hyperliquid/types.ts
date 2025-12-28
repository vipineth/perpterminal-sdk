// ============================================================
// Primitives
// ============================================================
export type Block = number;
export type Time = number; // ms since epoch
export type Address = string; // 0x...
export type Cloid = string; // 128-bit hex
export type Coin = string; // "BTC", "ETH", "@107" for spot
export type Decimal = string | number;
export type Hex = `0x${string}`;

// ============================================================
// Info API (Read-Only) - Request Types
// ============================================================

// --- Meta / Market Structure ---
export interface MetaRequest {
  type: "meta";
  dex?: string;
}

export interface SpotMetaRequest {
  type: "spotMeta";
}

export interface MetaAndAssetCtxsRequest {
  type: "metaAndAssetCtxs";
}

export interface SpotMetaAndAssetCtxsRequest {
  type: "spotMetaAndAssetCtxs";
}

export interface AllMidsRequest {
  type: "allMids";
  dex?: string;
}

export interface PerpDexsRequest {
  type: "perpDexs";
}

// --- Market Data ---
export interface L2BookRequest {
  type: "l2Book";
  coin: Coin;
  nSigFigs?: number; // 2, 3, 4, 5, or null
  mantissa?: number; // 1, 2, or 5 (only if nSigFigs is 5)
}

export interface CandleSnapshotRequest {
  type: "candleSnapshot";
  req: { coin: Coin; interval: CandleInterval; startTime: Time; endTime: Time };
}

export type CandleInterval =
  | "1m"
  | "3m"
  | "5m"
  | "15m"
  | "30m"
  | "1h"
  | "2h"
  | "4h"
  | "8h"
  | "12h"
  | "1d"
  | "3d"
  | "1w"
  | "1M";

// --- User Account ---
export interface ClearinghouseStateRequest {
  type: "clearinghouseState";
  user: Address;
}

export interface SpotClearinghouseStateRequest {
  type: "spotClearinghouseState";
  user: Address;
}

export interface OpenOrdersRequest {
  type: "openOrders";
  user: Address;
  dex?: string;
}

export interface FrontendOpenOrdersRequest {
  type: "frontendOpenOrders";
  user: Address;
  dex?: string;
}

export interface UserFillsRequest {
  type: "userFills";
  user: Address;
  aggregateByTime?: boolean;
}

export interface UserFillsByTimeRequest {
  type: "userFillsByTime";
  user: Address;
  startTime: Time;
  endTime?: Time;
  aggregateByTime?: boolean;
}

export interface UserRateLimitRequest {
  type: "userRateLimit";
  user: Address;
}

export interface OrderStatusRequest {
  type: "orderStatus";
  user: Address;
  oid: number | string; // oid (number) or cloid (hex string)
}

export interface HistoricalOrdersRequest {
  type: "historicalOrders";
  user: Address;
}

export interface UserTwapSliceFillsRequest {
  type: "userTwapSliceFills";
  user: Address;
}

export interface SubAccountsRequest {
  type: "subAccounts";
  user: Address;
}

export interface FundingHistoryRequest {
  type: "fundingHistory";
  coin: Coin;
  startTime: Time;
  endTime?: Time;
}

// --- Vaults ---
export interface VaultDetailsRequest {
  type: "vaultDetails";
  vaultAddress: Address;
  user?: Address;
}

export interface UserVaultEquitiesRequest {
  type: "userVaultEquities";
  user: Address;
}

// --- User Profile & Fees ---
export interface UserRoleRequest {
  type: "userRole";
  user: Address;
}

export interface PortfolioRequest {
  type: "portfolio";
  user: Address;
}

export interface ReferralRequest {
  type: "referral";
  user: Address;
}

export interface UserFeesRequest {
  type: "userFees";
  user: Address;
}

export interface MaxBuilderFeeRequest {
  type: "maxBuilderFee";
  user: Address;
  builder: Address;
}

// --- Staking ---
export interface DelegationsRequest {
  type: "delegations";
  user: Address;
}

export interface DelegatorSummaryRequest {
  type: "delegatorSummary";
  user: Address;
}

export interface DelegatorHistoryRequest {
  type: "delegatorHistory";
  user: Address;
}

export interface DelegatorRewardsRequest {
  type: "delegatorRewards";
  user: Address;
}

// --- HIP-3 & Other ---
export interface UserDexAbstractionRequest {
  type: "userDexAbstraction";
  user: Address;
}

export interface AlignedQuoteTokenInfoRequest {
  type: "alignedQuoteTokenInfo";
  token: number;
}

// ============================================================
// Info API (Read-Only) - Response Types
// ============================================================

// --- Meta ---
export interface MetaResponse {
  universe: Universe[];
  marginTables?: [number, MarginTable][];
}

export interface Universe {
  name: string;
  szDecimals: number;
  maxLeverage: number;
  onlyIsolated?: boolean;
  isDelisted?: boolean;
  marginMode?: "strictIsolated" | "noCross";
}

export interface MarginTable {
  description: string;
  marginTiers: MarginTier[];
}

export interface MarginTier {
  lowerBound: Decimal;
  maxLeverage: number;
}

export interface SpotMetaResponse {
  universe: SpotUniverse[];
  tokens: TokenDetails[];
}

export interface SpotUniverse {
  name: string;
  tokens: [number, number];
  index: number;
  isCanonical: boolean;
}

export interface TokenDetails {
  name: string;
  szDecimals: number;
  weiDecimals: number;
  index: number;
  tokenId: Hex;
  isCanonical: boolean;
}

export interface AssetCtx {
  dayNtlVlm: Decimal;
  funding: Decimal;
  impactPxs: [Decimal, Decimal];
  markPx: Decimal;
  midPx: Decimal;
  openInterest: Decimal;
  oraclePx: Decimal;
  premium: Decimal;
  prevDayPx: Decimal;
}

export interface SpotAssetCtx {
  dayNtlVlm: Decimal;
  markPx: Decimal;
  midPx?: Decimal;
  prevDayPx: Decimal;
  circulatingSupply: Decimal;
}

export type MetaAndAssetCtxsResponse = [MetaResponse, AssetCtx[]];

export type SpotMetaAndAssetCtxsResponse = [SpotMetaResponse, SpotAssetCtx[]];

export type AllMidsResponse = Record<string, string>;

export interface PerpDex {
  name: string;
  fullName: string;
  deployer: Address;
  oracleUpdater: Address | null;
  feeRecipient: Address | null;
  assetToStreamingOiCap: [string, Decimal][];
  assetToFundingMultiplier: [string, Decimal][];
}

export type PerpDexsResponse = (PerpDex | null)[];

// --- Market Data ---
export interface L2BookResponse {
  coin: Coin;
  time: Time;
  levels: [BookLevel[], BookLevel[]];
}

export interface BookLevel {
  px: Decimal;
  sz: Decimal;
  n: number;
}

export interface Candle {
  t: Time;
  T: Time;
  s: string;
  i: string;
  o: Decimal;
  h: Decimal;
  l: Decimal;
  c: Decimal;
  v: Decimal;
  n: number;
}

// --- User Account ---
export interface ClearinghouseStateResponse {
  marginSummary: MarginSummary;
  crossMarginSummary: MarginSummary;
  crossMaintenanceMarginUsed: Decimal;
  withdrawable: Decimal;
  assetPositions: AssetPosition[];
  time: Time;
}

export interface MarginSummary {
  accountValue: Decimal;
  totalNtlPos: Decimal;
  totalRawUsd: Decimal;
  totalMarginUsed: Decimal;
}

export interface AssetPosition {
  type: "oneWay";
  position: Position;
}

export interface Position {
  coin: Coin;
  szi: Decimal;
  leverage: Leverage;
  entryPx: Decimal;
  positionValue: Decimal;
  unrealizedPnl: Decimal;
  returnOnEquity: Decimal;
  liquidationPx: Decimal | null;
  marginUsed: Decimal;
  maxLeverage: number;
  cumFunding: {
    allTime: Decimal;
    sinceOpen: Decimal;
    sinceChange: Decimal;
  };
}

export interface Leverage {
  type: "cross" | "isolated";
  value: number;
  rawUsd?: Decimal;
}

export interface SpotClearinghouseStateResponse {
  balances: SpotBalance[];
}

export interface SpotBalance {
  coin: string;
  token: number;
  total: Decimal;
  hold: Decimal;
  entryNtl: Decimal;
}

export interface OpenOrder {
  coin: Coin;
  limitPx: Decimal;
  oid: number;
  side: "B" | "A";
  sz: Decimal;
  timestamp: Time;
}

export interface ChildOrder {
  oid: number;
  coin: Coin;
  side: "B" | "A";
  limitPx: Decimal;
  sz: Decimal;
  orderType: string;
  triggerPx?: Decimal;
  triggerCondition?: string;
  isTrigger: boolean;
  isTriggered?: boolean;
}

export interface FrontendOpenOrder {
  coin: Coin;
  side: "B" | "A";
  limitPx: Decimal;
  sz: Decimal;
  oid: number;
  timestamp: Time;
  origSz: Decimal;
  orderType: string;
  isPositionTpsl: boolean;
  isTrigger: boolean;
  triggerCondition: string;
  isTriggered?: boolean;
  triggerPx: Decimal;
  children: ChildOrder[];
  reduceOnly: boolean;
  tif?: string;
  cloid?: string | null;
}

export interface Fill {
  coin: Coin;
  px: Decimal;
  sz: Decimal;
  side: "B" | "A";
  time: Time;
  startPosition: Decimal;
  dir: string;
  closedPnl: Decimal;
  hash: string;
  oid: number;
  tid: number;
  fee: Decimal;
  feeToken: string;
  crossed: boolean;
  builderFee?: Decimal;
  liquidation?: FillLiquidation;
}

export interface FillLiquidation {
  liquidatedUser?: Address;
  markPx: number;
  method: "market" | "backstop";
}

export interface UserRateLimitResponse {
  cumVlm: Decimal;
  nRequestsUsed: number;
  nRequestsCap: number;
  nRequestsSurplus: number;
}

export type OrderStatusResponse =
  | { status: "order"; order: OrderStatusDetail }
  | { status: "unknownOid" };

export interface OrderStatusDetail {
  order: FrontendOpenOrder;
  status: OrderStatusType;
  statusTimestamp: Time;
}

export type OrderStatusType =
  | "open"
  | "filled"
  | "canceled"
  | "triggered"
  | "rejected"
  | "marginCanceled"
  | "vaultWithdrawalCanceled"
  | "openInterestCapCanceled"
  | "selfTradeCanceled"
  | "reduceOnlyCanceled"
  | "siblingFilledCanceled"
  | "delistedCanceled"
  | "liquidatedCanceled"
  | "scheduledCancel"
  | "tickRejected"
  | "minTradeNtlRejected"
  | "perpMarginRejected"
  | "reduceOnlyRejected"
  | "badAloPxRejected"
  | "iocCancelRejected"
  | "badTriggerPxRejected"
  | "marketOrderNoLiquidityRejected"
  | "positionIncreaseAtOpenInterestCapRejected"
  | "positionFlipAtOpenInterestCapRejected"
  | "tooAggressiveAtOpenInterestCapRejected"
  | "openInterestIncreaseRejected"
  | "insufficientSpotBalanceRejected"
  | "oracleRejected"
  | "perpMaxPositionRejected";

export interface HistoricalOrder {
  order: FrontendOpenOrder;
  status: OrderStatusType;
  statusTimestamp: Time;
}

export interface TwapSliceFill {
  fill: Fill;
  twapId: number;
}

export interface SubAccount {
  name: string;
  subAccountUser: Address;
  master: Address;
  clearinghouseState: ClearinghouseStateResponse;
  spotState: SpotClearinghouseStateResponse;
}

export interface FundingHistoryEntry {
  coin: Coin;
  fundingRate: Decimal;
  premium: Decimal;
  time: Time;
}

// --- Vaults ---
export interface VaultDetailsResponse {
  name: string;
  vaultAddress: Address;
  leader: Address;
  description: string;
  portfolio: [string, PortfolioData][];
  apr: number;
  followerState: FollowerState | null;
  leaderFraction: number;
  leaderCommission: number;
  followers: VaultFollower[];
  maxDistributable: number;
  maxWithdrawable: number;
  isClosed: boolean;
  relationship: VaultRelationship;
  allowDeposits: boolean;
  alwaysCloseOnWithdraw: boolean;
}

export interface PortfolioData {
  accountValueHistory: [Time, Decimal][];
  pnlHistory: [Time, Decimal][];
  vlm: Decimal;
}

export interface FollowerState {
  vaultEquity: Decimal;
  pnl: Decimal;
  allTimePnl: Decimal;
  daysFollowing: number;
  vaultEntryTime: Time;
  lockupUntil: Time;
}

export interface VaultFollower {
  user: Address;
  vaultEquity: Decimal;
  pnl: Decimal;
  allTimePnl: Decimal;
  daysFollowing: number;
  vaultEntryTime: Time;
  lockupUntil: Time;
}

export interface VaultRelationship {
  type: "parent" | "child";
  data: { childAddresses?: Address[]; parent?: Address };
}

export interface UserVaultEquity {
  vaultAddress: Address;
  equity: Decimal;
}

// --- User Profile & Fees ---
export type UserRoleResponse =
  | { role: "missing" }
  | { role: "user" }
  | { role: "agent"; data: { user: Address } }
  | { role: "vault" }
  | { role: "subAccount"; data: { master: Address } };

export interface PortfolioResponse {
  [0]: ["day", PortfolioData];
  [1]: ["week", PortfolioData];
  [2]: ["month", PortfolioData];
  [3]: ["allTime", PortfolioData];
  [4]: ["perpDay", PortfolioData];
  [5]: ["perpWeek", PortfolioData];
  [6]: ["perpMonth", PortfolioData];
  [7]: ["perpAllTime", PortfolioData];
}

export interface ReferralResponse {
  referredBy: { referrer: Address; code: string } | null;
  cumVlm: Decimal;
  unclaimedRewards: Decimal;
  claimedRewards: Decimal;
  builderRewards: Decimal;
  tokenToState: [number, ReferralState][];
  referrerState: ReferrerState | null;
  rewardHistory: unknown[];
}

export interface ReferralState {
  cumVlm: Decimal;
  unclaimedRewards: Decimal;
  claimedRewards: Decimal;
  builderRewards: Decimal;
}

export interface ReferrerState {
  stage: "ready" | "pending";
  data: {
    code: string;
    referralStates: ReferralUserState[];
  };
}

export interface ReferralUserState {
  cumVlm: Decimal;
  cumRewardedFeesSinceReferred: Decimal;
  cumFeesRewardedToReferrer: Decimal;
  timeJoined: Time;
  user: Address;
}

export interface UserFeesResponse {
  dailyUserVlm: DailyUserVlm[];
  feeSchedule: FeeSchedule;
  userCrossRate: Decimal;
  userAddRate: Decimal;
  userSpotCrossRate: Decimal;
  userSpotAddRate: Decimal;
  activeReferralDiscount: Decimal;
  trial: unknown | null;
  feeTrialReward: Decimal;
  nextTrialAvailableTimestamp: Time | null;
  stakingLink: StakingLink;
  activeStakingDiscount: StakingDiscount;
}

export interface DailyUserVlm {
  date: string;
  userCross: Decimal;
  userAdd: Decimal;
  exchange: Decimal;
}

export interface FeeSchedule {
  cross: Decimal;
  add: Decimal;
  spotCross: Decimal;
  spotAdd: Decimal;
  tiers: {
    vip: FeeTier[];
    mm: MmTier[];
  };
  referralDiscount: Decimal;
  stakingDiscountTiers: StakingDiscountTier[];
}

export interface FeeTier {
  ntlCutoff: Decimal;
  cross: Decimal;
  add: Decimal;
  spotCross: Decimal;
  spotAdd: Decimal;
}

export interface MmTier {
  makerFractionCutoff: Decimal;
  add: Decimal;
}

export interface StakingDiscountTier {
  bpsOfMaxSupply: Decimal;
  discount: Decimal;
}

export interface StakingLink {
  type: "tradingUser" | "none";
  stakingUser?: Address;
}

export interface StakingDiscount {
  bpsOfMaxSupply: Decimal;
  discount: Decimal;
}

// --- Staking ---
export interface Delegation {
  validator: Address;
  amount: Decimal;
  lockedUntilTimestamp: Time;
}

export interface DelegatorSummaryResponse {
  delegated: Decimal;
  undelegated: Decimal;
  totalPendingWithdrawal: Decimal;
  nPendingWithdrawals: number;
}

export interface DelegatorHistoryEntry {
  time: Time;
  hash: string;
  delta: DelegatorDelta;
}

export interface DelegatorDelta {
  delegate?: {
    validator: Address;
    amount: Decimal;
    isUndelegate: boolean;
  };
}

export interface DelegatorReward {
  time: Time;
  source: "delegation" | "commission";
  totalAmount: Decimal;
}

// --- HIP-3 ---
export interface AlignedQuoteTokenInfoResponse {
  isAligned: boolean;
  firstAlignedTime: Time | null;
  evmMintedSupply: Decimal;
  dailyAmountOwed: [string, Decimal][];
  predictedRate: Decimal;
}

// ============================================================
// Exchange API (Write) - Request Types
// ============================================================

// --- Orders ---
export interface OrderRequest {
  type: "order";
  orders: PlaceOrderParams[];
  grouping: "na" | "normalTpsl" | "positionTpsl";
  builder?: { b: Address; f: number };
}

export interface PlaceOrderParams {
  a: number;
  b: boolean;
  p: Decimal;
  s: Decimal;
  r: boolean;
  t: OrderType;
  c?: Cloid;
}

export type OrderType =
  | { limit: { tif: "Gtc" | "Ioc" | "Alo" } }
  | { trigger: { isMarket: boolean; triggerPx: Decimal; tpsl: "tp" | "sl" } };

export interface CancelRequest {
  type: "cancel";
  cancels: { a: number; o: number }[];
}

export interface CancelByCloidRequest {
  type: "cancelByCloid";
  cancels: { asset: number; cloid: Cloid }[];
}

export interface ScheduleCancelRequest {
  type: "scheduleCancel";
  time?: Time;
}

export interface ModifyRequest {
  type: "modify";
  oid: number | Cloid;
  order: PlaceOrderParams;
}

export interface BatchModifyRequest {
  type: "batchModify";
  modifies: { oid: number | Cloid; order: PlaceOrderParams }[];
}

export interface UpdateLeverageRequest {
  type: "updateLeverage";
  asset: number;
  isCross: boolean;
  leverage: number;
}

export interface UpdateIsolatedMarginRequest {
  type: "updateIsolatedMargin";
  asset: number;
  isBuy: boolean;
  ntli: number;
}

// --- TWAP ---
export interface TwapOrderRequest {
  type: "twapOrder";
  twap: {
    a: number;
    b: boolean;
    s: Decimal;
    r: boolean;
    m: number;
    t: boolean;
  };
}

export interface TwapCancelRequest {
  type: "twapCancel";
  a: number;
  t: number;
}

// --- Transfers ---
export interface UsdSendRequest {
  type: "usdSend";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  destination: Address;
  amount: Decimal;
  time: Time;
}

export interface SpotSendRequest {
  type: "spotSend";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  destination: Address;
  token: string;
  amount: Decimal;
  time: Time;
}

export interface Withdraw3Request {
  type: "withdraw3";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  amount: Decimal;
  time: Time;
  destination: Address;
}

export interface UsdClassTransferRequest {
  type: "usdClassTransfer";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  amount: Decimal;
  toPerp: boolean;
  nonce: Time;
}

export interface SendAssetRequest {
  type: "sendAsset";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  destination: Address;
  sourceDex: string;
  destinationDex: string;
  token: string;
  amount: Decimal;
  fromSubAccount: Address | "";
  nonce: Time;
}

// --- Staking ---
export interface CDepositRequest {
  type: "cDeposit";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  wei: number;
  nonce: Time;
}

export interface CWithdrawRequest {
  type: "cWithdraw";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  wei: number;
  nonce: Time;
}

export interface TokenDelegateRequest {
  type: "tokenDelegate";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  validator: Address;
  isUndelegate: boolean;
  wei: number;
  nonce: Time;
}

// --- Vaults ---
export interface VaultTransferRequest {
  type: "vaultTransfer";
  vaultAddress: Address;
  isDeposit: boolean;
  usd: number;
}

// --- Agent & Builder ---
export interface ApproveAgentRequest {
  type: "approveAgent";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  agentAddress: Address;
  agentName?: string;
  nonce: Time;
}

export interface ApproveBuilderFeeRequest {
  type: "approveBuilderFee";
  hyperliquidChain: "Mainnet" | "Testnet";
  signatureChainId: Hex;
  maxFeeRate: string;
  builder: Address;
  nonce: Time;
}

// --- Other ---
export interface ReserveRequestWeightRequest {
  type: "reserveRequestWeight";
  weight: number;
}

export interface NoopRequest {
  type: "noop";
}

// ============================================================
// Exchange API (Write) - Response Types
// ============================================================

export interface OrderResponse {
  status: "ok";
  response: {
    type: "order";
    data: { statuses: OrderResultStatus[] };
  };
}

export type OrderResultStatus =
  | { resting: { oid: number; cloid?: Cloid } }
  | { filled: { totalSz: Decimal; avgPx: Decimal; oid: number; cloid?: Cloid } }
  | { error: string };

export interface CancelResponse {
  status: "ok";
  response: {
    type: "cancel";
    data: { statuses: ("success" | { error: string })[] };
  };
}

export interface ModifyResponse {
  status: "ok";
  response: {
    type: "modify";
    data: { oid: number } | { error: string };
  };
}

export interface BatchModifyResponse {
  status: "ok";
  response: {
    type: "batchModify";
    data: { statuses: ({ oid: number } | { error: string })[] };
  };
}

export interface UpdateLeverageResponse {
  status: "ok";
  response: {
    type: "updateLeverage";
    data: Record<string, never>;
  };
}

export interface TwapOrderResponse {
  status: "ok";
  response: {
    type: "twapOrder";
    data: { running: { state: TwapState } } | { error: string };
  };
}

export interface TwapCancelResponse {
  status: "ok";
  response: {
    type: "twapCancel";
    data: "success" | { error: string };
  };
}

export interface ErrorResponse {
  status: "err";
  response: string;
}

// ============================================================
// WebSocket API - Subscriptions
// ============================================================

export type WsSubscriptionType =
  | "allMids"
  | "notification"
  | "webData3"
  | "twapStates"
  | "clearinghouseState"
  | "openOrders"
  | "candle"
  | "l2Book"
  | "trades"
  | "orderUpdates"
  | "userEvents"
  | "userFills"
  | "userFundings"
  | "userNonFundingLedgerUpdates"
  | "activeAssetCtx"
  | "activeAssetData"
  | "userTwapSliceFills"
  | "userTwapHistory"
  | "bbo";

export interface WsSubscription {
  method: "subscribe" | "unsubscribe";
  subscription: WsSubscriptionParam;
}

export type WsSubscriptionParam =
  | { type: "allMids"; dex?: string }
  | { type: "notification"; user: Address }
  | { type: "webData3"; user: Address }
  | { type: "twapStates"; user: Address }
  | { type: "clearinghouseState"; user: Address }
  | { type: "openOrders"; user: Address }
  | { type: "candle"; coin: Coin; interval: CandleInterval }
  | { type: "l2Book"; coin: Coin; nSigFigs?: number; mantissa?: number }
  | { type: "trades"; coin: Coin }
  | { type: "orderUpdates"; user: Address }
  | { type: "userEvents"; user: Address }
  | { type: "userFills"; user: Address; aggregateByTime?: boolean }
  | { type: "userFundings"; user: Address }
  | { type: "userNonFundingLedgerUpdates"; user: Address }
  | { type: "activeAssetCtx"; coin: Coin }
  | { type: "activeAssetData"; user: Address; coin: Coin }
  | { type: "userTwapSliceFills"; user: Address }
  | { type: "userTwapHistory"; user: Address }
  | { type: "bbo"; coin: Coin };

// ============================================================
// WebSocket API - Message Types
// ============================================================

export type WsMessage =
  | { channel: "allMids"; data: WsAllMids }
  | { channel: "notification"; data: WsNotification }
  | { channel: "webData3"; data: WsWebData3 }
  | { channel: "twapStates"; data: WsTwapStates }
  | { channel: "clearinghouseState"; data: ClearinghouseStateResponse }
  | { channel: "openOrders"; data: WsOpenOrders }
  | { channel: "candle"; data: WsCandle[] }
  | { channel: "l2Book"; data: L2BookResponse }
  | { channel: "trades"; data: WsTrade[] }
  | { channel: "orderUpdates"; data: WsOrderUpdate[] }
  | { channel: "userEvents"; data: WsUserEvent }
  | { channel: "userFills"; data: WsUserFills }
  | { channel: "userFundings"; data: WsUserFundings }
  | {
      channel: "userNonFundingLedgerUpdates";
      data: WsUserNonFundingLedgerUpdates;
    }
  | { channel: "activeAssetCtx"; data: WsActiveAssetCtx }
  | { channel: "activeAssetData"; data: WsActiveAssetData }
  | { channel: "userTwapSliceFills"; data: WsUserTwapSliceFills }
  | { channel: "userTwapHistory"; data: WsUserTwapHistory }
  | { channel: "bbo"; data: WsBbo }
  | { channel: "subscriptionResponse"; data: WsSubscriptionResponse }
  | { channel: "error"; data: string };

// ============================================================
// WebSocket API - Event Data Types
// ============================================================

export interface WsAllMids {
  mids: Record<string, string>;
}

export interface WsNotification {
  notification: string;
}

export interface WsWebData3 {
  userState: {
    agentAddress: Address | null;
    agentValidUntil: Time | null;
    serverTime: Time;
    cumLedger: number;
    isVault: boolean;
    user: Address;
    optOutOfSpotDusting?: boolean;
    dexAbstractionEnabled?: boolean;
  };
  perpDexStates: PerpDexState[];
}

export interface PerpDexState {
  totalVaultEquity: number;
  perpsAtOpenInterestCap?: string[];
  leadingVaults?: LeadingVault[];
}

export interface LeadingVault {
  address: Address;
  name: string;
}

export interface WsTwapStates {
  dex: string;
  user: Address;
  states: [number, TwapState][];
}

export interface TwapState {
  coin: Coin;
  user: Address;
  side: "B" | "A";
  sz: number;
  executedSz: number;
  executedNtl: number;
  minutes: number;
  reduceOnly: boolean;
  randomize: boolean;
  timestamp: Time;
}

export interface WsOpenOrders {
  dex: string;
  user: Address;
  orders: OpenOrder[];
}

export interface WsCandle extends Candle {}

export interface WsTrade {
  coin: Coin;
  side: "B" | "A";
  px: Decimal;
  sz: Decimal;
  hash: string;
  time: Time;
  tid: number;
  users: [Address, Address];
}

export interface WsOrderUpdate {
  order: WsBasicOrder;
  status: OrderStatusType;
  statusTimestamp: Time;
}

export interface WsBasicOrder {
  coin: Coin;
  side: "B" | "A";
  limitPx: Decimal;
  sz: Decimal;
  oid: number;
  timestamp: Time;
  origSz: Decimal;
  cloid?: string;
}

export type WsUserEvent =
  | { fills: WsFill[] }
  | { funding: WsUserFunding }
  | { liquidation: WsLiquidation }
  | { nonUserCancel: WsNonUserCancel[] };

export interface WsFill {
  coin: Coin;
  px: Decimal;
  sz: Decimal;
  side: "B" | "A";
  time: Time;
  startPosition: Decimal;
  dir: string;
  closedPnl: Decimal;
  hash: string;
  oid: number;
  crossed: boolean;
  fee: Decimal;
  tid: number;
  feeToken: string;
  builderFee?: Decimal;
  liquidation?: FillLiquidation;
}

export interface WsUserFunding {
  time: Time;
  coin: Coin;
  usdc: Decimal;
  szi: Decimal;
  fundingRate: Decimal;
}

export interface WsLiquidation {
  lid: number;
  liquidator: Address;
  liquidated_user: Address;
  liquidated_ntl_pos: Decimal;
  liquidated_account_value: Decimal;
}

export interface WsNonUserCancel {
  coin: Coin;
  oid: number;
}

export interface WsUserFills {
  isSnapshot?: boolean;
  user: Address;
  fills: WsFill[];
}

export interface WsUserFundings {
  isSnapshot?: boolean;
  user: Address;
  fundings: WsUserFunding[];
}

export interface WsUserNonFundingLedgerUpdates {
  isSnapshot?: boolean;
  user: Address;
  updates: WsNonFundingLedgerUpdate[];
}

export interface WsNonFundingLedgerUpdate {
  time: Time;
  hash: string;
  delta: WsLedgerUpdate;
}

export type WsLedgerUpdate =
  | WsDeposit
  | WsWithdraw
  | WsInternalTransfer
  | WsSubAccountTransfer
  | WsLedgerLiquidation
  | WsVaultDelta
  | WsVaultWithdrawal
  | WsVaultLeaderCommission
  | WsSpotTransfer
  | WsAccountClassTransfer
  | WsSpotGenesis
  | WsRewardsClaim;

export interface WsDeposit {
  type: "deposit";
  usdc: number;
}

export interface WsWithdraw {
  type: "withdraw";
  usdc: number;
  nonce: number;
  fee: number;
}

export interface WsInternalTransfer {
  type: "internalTransfer";
  usdc: number;
  user: Address;
  destination: Address;
  fee: number;
}

export interface WsSubAccountTransfer {
  type: "subAccountTransfer";
  usdc: number;
  user: Address;
  destination: Address;
}

export interface WsLedgerLiquidation {
  type: "liquidation";
  accountValue: number;
  leverageType: "Cross" | "Isolated";
  liquidatedPositions: LiquidatedPosition[];
}

export interface LiquidatedPosition {
  coin: Coin;
  szi: number;
}

export interface WsVaultDelta {
  type: "vaultCreate" | "vaultDeposit" | "vaultDistribution";
  vault: Address;
  usdc: number;
}

export interface WsVaultWithdrawal {
  type: "vaultWithdraw";
  vault: Address;
  user: Address;
  requestedUsd: number;
  commission: number;
  closingCost: number;
  basis: number;
  netWithdrawnUsd: number;
}

export interface WsVaultLeaderCommission {
  type: "vaultLeaderCommission";
  user: Address;
  usdc: number;
}

export interface WsSpotTransfer {
  type: "spotTransfer";
  token: string;
  amount: number;
  usdcValue: number;
  user: Address;
  destination: Address;
  fee: number;
}

export interface WsAccountClassTransfer {
  type: "accountClassTransfer";
  usdc: number;
  toPerp: boolean;
}

export interface WsSpotGenesis {
  type: "spotGenesis";
  token: string;
  amount: number;
}

export interface WsRewardsClaim {
  type: "rewardsClaim";
  amount: number;
}

export interface WsActiveAssetCtx {
  coin: Coin;
  ctx: AssetCtx | SpotAssetCtx;
}

export interface WsActiveAssetData {
  user: Address;
  coin: Coin;
  leverage: Leverage;
  maxTradeSzs: [number, number];
  availableToTrade: [number, number];
}

export interface WsUserTwapSliceFills {
  isSnapshot?: boolean;
  user: Address;
  twapSliceFills: TwapSliceFill[];
}

export interface WsUserTwapHistory {
  isSnapshot?: boolean;
  user: Address;
  history: WsTwapHistory[];
}

export interface WsTwapHistory {
  state: TwapState;
  status: {
    status: TwapStatus;
    description: string;
  };
  time: Time;
}

export type TwapStatus = "activated" | "terminated" | "finished" | "error";

export interface WsBbo {
  coin: Coin;
  time: Time;
  bbo: [BookLevel | null, BookLevel | null];
}

export interface WsSubscriptionResponse {
  method: "subscribe" | "unsubscribe";
  subscription: Record<string, unknown>;
}

// ============================================================
// Legacy / Compatibility aliases
// ============================================================

export type TradesEvent = WsTrade[];
export type AllMidsEvent = WsAllMids;
export type NotificationEvent = WsNotification;
export type OrderUpdatesEvent = WsOrderUpdate[];
export type CandleEvent = WsCandle;
export type UserEvent = WsUserEvent;
export type UserFunding = WsUserFunding;
export type UserLiquidation = WsLiquidation;
export type NonUserCancel = WsNonUserCancel;
export type Trade = WsTrade;
export type WebData2Event = WsWebData3;
export type SubscriptionResponseEvent = WsSubscriptionResponse;

// ============================================================
// Union type for all Info requests
// ============================================================

export type InfoRequest =
  | MetaRequest
  | SpotMetaRequest
  | MetaAndAssetCtxsRequest
  | SpotMetaAndAssetCtxsRequest
  | AllMidsRequest
  | PerpDexsRequest
  | L2BookRequest
  | CandleSnapshotRequest
  | ClearinghouseStateRequest
  | SpotClearinghouseStateRequest
  | OpenOrdersRequest
  | FrontendOpenOrdersRequest
  | UserFillsRequest
  | UserFillsByTimeRequest
  | UserRateLimitRequest
  | OrderStatusRequest
  | HistoricalOrdersRequest
  | UserTwapSliceFillsRequest
  | SubAccountsRequest
  | FundingHistoryRequest
  | VaultDetailsRequest
  | UserVaultEquitiesRequest
  | UserRoleRequest
  | PortfolioRequest
  | ReferralRequest
  | UserFeesRequest
  | MaxBuilderFeeRequest
  | DelegationsRequest
  | DelegatorSummaryRequest
  | DelegatorHistoryRequest
  | DelegatorRewardsRequest
  | UserDexAbstractionRequest
  | AlignedQuoteTokenInfoRequest;

// ============================================================
// Union type for all Exchange requests
// ============================================================

export type ExchangeRequest =
  | OrderRequest
  | CancelRequest
  | CancelByCloidRequest
  | ScheduleCancelRequest
  | ModifyRequest
  | BatchModifyRequest
  | UpdateLeverageRequest
  | UpdateIsolatedMarginRequest
  | TwapOrderRequest
  | TwapCancelRequest
  | UsdSendRequest
  | SpotSendRequest
  | Withdraw3Request
  | UsdClassTransferRequest
  | SendAssetRequest
  | CDepositRequest
  | CWithdrawRequest
  | TokenDelegateRequest
  | VaultTransferRequest
  | ApproveAgentRequest
  | ApproveBuilderFeeRequest
  | ReserveRequestWeightRequest
  | NoopRequest;
