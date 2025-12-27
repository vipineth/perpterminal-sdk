# Hyperliquid API Reference

This document provides a comprehensive reference for all Hyperliquid API endpoints and WebSocket subscriptions implemented in this SDK.

## Table of Contents

- [Configuration](#configuration)
- [Info API (Read-Only)](#info-api-read-only)
  - [Meta / Market Structure](#meta--market-structure)
  - [Market Data](#market-data)
  - [User Account](#user-account)
  - [Vaults](#vaults)
  - [User Profile & Fees](#user-profile--fees)
  - [Staking](#staking)
  - [HIP-3 & Other](#hip-3--other)
- [Exchange API (Write)](#exchange-api-write)
  - [Orders](#orders)
  - [TWAP](#twap)
  - [Transfers](#transfers)
  - [Staking](#staking-1)
  - [Vaults](#vaults-1)
  - [Agent & Builder](#agent--builder)
  - [Other](#other)
- [WebSocket Subscriptions](#websocket-subscriptions)
  - [Market Data Subscriptions](#market-data-subscriptions)
  - [User Data Subscriptions](#user-data-subscriptions)

---

## Configuration

```typescript
import HyperliquidExchange from "@/adapters/hyperliquid";

// Mainnet (default)
const exchange = new HyperliquidExchange();

// Testnet
const testnet = new HyperliquidExchange({ testnet: true });

// Custom URLs
const custom = new HyperliquidExchange({
  httpUrl: "https://api.hyperliquid.xyz/info",
  wsUrl: "wss://api.hyperliquid.xyz/ws",
});

// Connect
await exchange.connect();
```

---

## Info API (Read-Only)

All Info API methods are read-only and don't require authentication.

### Meta / Market Structure

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getMeta(dex?)` | Retrieve perpetual asset metadata | `MetaResponse` |
| `getSpotMeta()` | Retrieve spot asset metadata | `SpotMetaResponse` |
| `getMetaAndAssetCtxs()` | Get meta + asset contexts (mark price, funding, OI) | `MetaAndAssetCtxsResponse` |
| `getSpotMetaAndAssetCtxs()` | Get spot meta + asset contexts | `SpotMetaAndAssetCtxsResponse` |
| `getAllMids(dex?)` | Get all mid prices | `AllMidsResponse` |
| `getPerpDexs()` | Get all HIP-3 perp dexs | `PerpDexsResponse` |

```typescript
// Examples
const meta = await exchange.getMeta();
const [metaData, assetCtxs] = await exchange.getMetaAndAssetCtxs();
const mids = await exchange.getAllMids();
```

### Market Data

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getL2Book(coin, nSigFigs?, mantissa?)` | L2 order book snapshot | `L2BookResponse` |
| `getCandleSnapshot(coin, interval, startTime, endTime)` | Historical candles | `Candle[]` |

**Candle Intervals:** `"1m"`, `"3m"`, `"5m"`, `"15m"`, `"30m"`, `"1h"`, `"2h"`, `"4h"`, `"8h"`, `"12h"`, `"1d"`, `"3d"`, `"1w"`, `"1M"`

```typescript
const book = await exchange.getL2Book("BTC");
const candles = await exchange.getCandleSnapshot("ETH", "1h", startTime, endTime);
```

### User Account

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getClearinghouseState(user)` | User's perp margin state | `ClearinghouseStateResponse` |
| `getSpotClearinghouseState(user)` | User's spot balances | `SpotClearinghouseStateResponse` |
| `getOpenOrders(user, dex?)` | User's open orders (simple) | `OpenOrder[]` |
| `getFrontendOpenOrders(user, dex?)` | Open orders with frontend info | `FrontendOpenOrder[]` |
| `getUserFills(user, aggregateByTime?)` | User's recent fills | `Fill[]` |
| `getUserFillsByTime(user, startTime, endTime?, aggregateByTime?)` | Fills by time range | `Fill[]` |
| `getUserRateLimit(user)` | User's rate limit status | `UserRateLimitResponse` |
| `getOrderStatus(user, oid)` | Query order by oid or cloid | `OrderStatusResponse` |
| `getHistoricalOrders(user)` | User's historical orders | `HistoricalOrder[]` |
| `getUserTwapSliceFills(user)` | TWAP slice fills | `TwapSliceFill[]` |
| `getSubAccounts(user)` | User's subaccounts | `SubAccount[]` |
| `getFundingHistory(coin, startTime, endTime?)` | Funding rate history | `FundingHistoryEntry[]` |

```typescript
const state = await exchange.getClearinghouseState("0x...");
const orders = await exchange.getFrontendOpenOrders("0x...");
const fills = await exchange.getUserFills("0x...");
```

### Vaults

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getVaultDetails(vaultAddress, user?)` | Vault details | `VaultDetailsResponse` |
| `getUserVaultEquities(user)` | User's vault deposits | `UserVaultEquity[]` |

### User Profile & Fees

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getUserRole(user)` | Check if user/agent/vault/subaccount | `UserRoleResponse` |
| `getPortfolio(user)` | User's portfolio history | `PortfolioResponse` |
| `getReferral(user)` | Referral information | `ReferralResponse` |
| `getUserFees(user)` | User's fee schedule | `UserFeesResponse` |
| `getMaxBuilderFee(user, builder)` | Max approved builder fee | `number` |

### Staking

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getDelegations(user)` | User's staking delegations | `Delegation[]` |
| `getDelegatorSummary(user)` | Staking summary | `DelegatorSummaryResponse` |
| `getDelegatorHistory(user)` | Staking history | `DelegatorHistoryEntry[]` |
| `getDelegatorRewards(user)` | Staking rewards | `DelegatorReward[]` |

### HIP-3 & Other

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getUserDexAbstraction(user)` | HIP-3 dex abstraction status | `boolean` |
| `getAlignedQuoteTokenInfo(token)` | Aligned quote token info | `AlignedQuoteTokenInfoResponse` |

---

## Exchange API (Write)

Exchange API methods require signed requests. The SDK provides the method signatures - you need to handle signing separately.

### Orders

| Method | Description | Return Type |
|--------|-------------|-------------|
| `placeOrder(request)` | Place one or more orders | `OrderResponse` |
| `cancelOrder(request)` | Cancel orders by oid | `CancelResponse` |
| `cancelByCloid(request)` | Cancel orders by cloid | `CancelResponse` |
| `scheduleCancel(time?)` | Schedule cancel (dead man's switch) | `CancelResponse` |
| `modifyOrder(request)` | Modify an order | `ModifyResponse` |
| `batchModify(request)` | Batch modify orders | `BatchModifyResponse` |
| `updateLeverage(request)` | Update leverage | `UpdateLeverageResponse` |
| `updateIsolatedMargin(request)` | Update isolated margin | `UpdateLeverageResponse` |

```typescript
// Place order example
const response = await exchange.placeOrder({
  type: "order",
  orders: [{
    a: 0,        // asset index
    b: true,     // buy
    p: "30000",  // price
    s: "0.001",  // size
    r: false,    // reduce only
    t: { limit: { tif: "Gtc" } }
  }],
  grouping: "na"
});
```

### TWAP

| Method | Description | Return Type |
|--------|-------------|-------------|
| `placeTwapOrder(request)` | Place TWAP order | `TwapOrderResponse` |
| `cancelTwapOrder(request)` | Cancel TWAP order | `TwapCancelResponse` |

### Transfers

| Method | Description | Return Type |
|--------|-------------|-------------|
| `usdSend(request)` | Internal USD transfer | `unknown` |
| `spotSend(request)` | Internal spot transfer | `unknown` |
| `withdraw(request)` | Withdraw to Arbitrum | `unknown` |
| `usdClassTransfer(request)` | Transfer between perps/spot | `unknown` |
| `sendAsset(request)` | Cross-dex asset transfer | `unknown` |

### Staking

| Method | Description | Return Type |
|--------|-------------|-------------|
| `cDeposit(request)` | Deposit to staking | `unknown` |
| `cWithdraw(request)` | Withdraw from staking | `unknown` |
| `tokenDelegate(request)` | Delegate/undelegate tokens | `unknown` |

### Vaults

| Method | Description | Return Type |
|--------|-------------|-------------|
| `vaultTransfer(request)` | Deposit/withdraw from vault | `unknown` |

### Agent & Builder

| Method | Description | Return Type |
|--------|-------------|-------------|
| `approveAgent(request)` | Approve API wallet | `unknown` |
| `approveBuilderFee(request)` | Approve builder fee | `unknown` |

### Other

| Method | Description | Return Type |
|--------|-------------|-------------|
| `reserveRequestWeight(weight)` | Reserve rate limit capacity | `unknown` |
| `noop()` | No-op (test connection) | `unknown` |

---

## WebSocket Subscriptions

### Connection

```typescript
await exchange.connect();
// Now you can subscribe to streams
```

### Market Data Subscriptions

| Method | Description | Data Type |
|--------|-------------|-----------|
| `subscribeOrderBook(symbol, callback)` | L2 order book updates | `WithRaw<UnifiedOrderBook, L2BookResponse>` |
| `subscribeTicker(symbol, callback)` | Price updates via allMids | `WithRaw<UnifiedTicker, WsAllMids>` |
| `subscribeTrades(symbol, callback)` | Trade stream | `WsTrade[]` |
| `subscribeCandle(symbol, interval, callback)` | Candle updates | `WsCandle[]` |
| `subscribeBbo(symbol, callback)` | Best bid/offer updates | `WsBbo` |
| `subscribeActiveAssetCtx(symbol, callback)` | Asset context (funding, OI, etc.) | `WsActiveAssetCtx` |
| `subscribeAllMids(callback, dex?)` | All mid prices | `WsAllMids` |

```typescript
// Subscribe to order book
await exchange.subscribeOrderBook("BTC", (book) => {
  console.log("Bids:", book.bids.length, "Asks:", book.asks.length);
});

// Subscribe to trades
await exchange.subscribeTrades("ETH", (trades) => {
  trades.forEach(t => console.log(`${t.side} ${t.sz} @ ${t.px}`));
});
```

### User Data Subscriptions

| Method | Description | Data Type |
|--------|-------------|-----------|
| `subscribeUserFills(user, callback, aggregateByTime?)` | User fills stream | `WsUserFills` |
| `subscribeUserFundings(user, callback)` | User funding payments | `WsUserFundings` |
| `subscribeOrderUpdates(user, callback)` | Order status updates | `WsOrderUpdate[]` |
| `subscribeUserEvents(user, callback)` | User events (fills, funding, liquidation) | `WsUserEvent` |
| `subscribeOpenOrders(user, callback)` | Open orders stream | `WsOpenOrders` |
| `subscribeClearinghouseState(user, callback)` | Margin state updates | `ClearinghouseStateResponse` |
| `subscribeNotification(user, callback)` | User notifications | `WsNotification` |
| `subscribeWebData3(user, callback)` | Frontend aggregate data | `WsWebData3` |
| `subscribeTwapStates(user, callback)` | TWAP state updates | `WsTwapStates` |
| `subscribeUserTwapSliceFills(user, callback)` | TWAP slice fills | `WsUserTwapSliceFills` |
| `subscribeUserTwapHistory(user, callback)` | TWAP history | `WsUserTwapHistory` |
| `subscribeUserNonFundingLedgerUpdates(user, callback)` | Ledger updates (deposits, withdrawals, etc.) | `WsUserNonFundingLedgerUpdates` |
| `subscribeActiveAssetData(user, coin, callback)` | User's asset-specific data | `WsActiveAssetData` |

```typescript
// Subscribe to user fills
await exchange.subscribeUserFills("0x...", (fills) => {
  if (fills.isSnapshot) {
    console.log("Initial snapshot:", fills.fills.length, "fills");
  } else {
    fills.fills.forEach(f => console.log("New fill:", f.coin, f.sz, f.px));
  }
});

// Subscribe to order updates
await exchange.subscribeOrderUpdates("0x...", (orders) => {
  orders.forEach(o => console.log(`Order ${o.order.oid}: ${o.status}`));
});
```

---

## Rate Limits

- Maximum 100 WebSocket connections per IP
- Maximum 1000 WebSocket subscriptions per IP
- Maximum 10 unique users across user-specific subscriptions
- Maximum 2000 messages per minute across all WebSocket connections
- Maximum 100 simultaneous inflight POST messages

---

## Order Status Types

Orders can have the following statuses:

| Status | Description |
|--------|-------------|
| `open` | Order is resting on the book |
| `filled` | Order was filled |
| `canceled` | Order was canceled by user |
| `triggered` | Trigger order was triggered |
| `rejected` | Order was rejected at placement |
| `marginCanceled` | Canceled due to insufficient margin |
| `liquidatedCanceled` | Canceled due to liquidation |
| `scheduledCancel` | Canceled by dead man's switch |
| ... | See `OrderStatusType` in types.ts for full list |

---

## Asset IDs

- **Perpetuals**: Use the coin name from `meta` response (e.g., `"BTC"`, `"ETH"`)
- **Spot**: Use `"@{index}"` format (e.g., `"@107"` for HYPE)
- **Asset Index**: For order placement, use the numeric index from `meta.universe`

---

## Error Handling

```typescript
try {
  const result = await exchange.placeOrder(request);
  if (result.status === "ok") {
    result.response.data.statuses.forEach(status => {
      if ("error" in status) {
        console.error("Order error:", status.error);
      } else if ("resting" in status) {
        console.log("Order placed:", status.resting.oid);
      } else if ("filled" in status) {
        console.log("Order filled:", status.filled.avgPx);
      }
    });
  }
} catch (e) {
  console.error("API error:", e);
}
```
