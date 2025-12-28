# Lighter API Reference

This document provides a comprehensive reference for all Lighter API endpoints and WebSocket subscriptions.

## Table of Contents

- [Configuration](#configuration)
- [REST API](#rest-api)
  - [Status](#status)
  - [Account](#account)
  - [Orders](#orders)
  - [Markets / OrderBooks](#markets--orderbooks)
  - [Trades](#trades)
  - [Candlesticks](#candlesticks)
  - [Funding](#funding)
  - [Transactions](#transactions)
  - [Blocks](#blocks)
  - [Deposits / Withdrawals / Transfers](#deposits--withdrawals--transfers)
  - [API Keys / Tokens](#api-keys--tokens)
  - [Bridge](#bridge)
  - [Referrals](#referrals)
  - [Public Pools](#public-pools)
  - [Announcements & Notifications](#announcements--notifications)
  - [Export](#export)
- [WebSocket Subscriptions](#websocket-subscriptions)

---

## Configuration

```typescript
import LighterAdapter from "@perp-sdk/core";

// Mainnet (default)
const exchange = new LighterAdapter();

// Custom URLs
const custom = new LighterAdapter({
  httpUrl: "https://mainnet.zklighter.elliot.ai",
  wsUrl: "wss://mainnet.zklighter.elliot.ai/stream",
});

// Connect
await exchange.connect();
```

---

## REST API

### Status

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getStatus()` | Get exchange status | `StatusResponse` |

---

### Account

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getAccount(by, value)` | Get account by index or L1 address | `DetailedAccountsResponse` |
| `getAccountByIndex(index)` | Get account by index | `DetailedAccountsResponse` |
| `getAccountByL1Address(address)` | Get account by L1 address | `DetailedAccountsResponse` |
| `getAccountsByL1Address(l1Address)` | Get all accounts for L1 address | `SubAccountsResponse` |
| `getAccountLimits(accountIndex, auth?)` | Get account trading limits | `AccountLimitsResponse` |
| `getAccountMetadata(by, value, auth?)` | Get account metadata | `AccountMetadatasResponse` |
| `getAccountPnL(accountIndex, resolution, start, end, countBack, auth?)` | Get PnL history | `AccountPnLResponse` |
| `getL1Metadata(l1Address?)` | Get L1 metadata | `L1MetadataResponse` |
| `getLiquidations(accountIndex, auth?)` | Get liquidation history | `LiquidationInfosResponse` |
| `getPositionFunding(accountIndex, side?, auth?)` | Get position funding | `PositionFundingsResponse` |
| `changeAccountTier(accountIndex, newTier, authorization)` | Change account tier | `ChangeAccountTierResponse` |

---

### Orders

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getAccountActiveOrders(accountIndex, marketId, auth?)` | Get active orders | `OrdersResponse` |
| `getAccountInactiveOrders(accountIndex, limit, marketId?, auth?, cursor?)` | Get inactive/historical orders | `OrdersResponse` |

---

### Markets / OrderBooks

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getOrderBooks()` | Get all market metadata | `OrderBooksResponse` |
| `getOrderBookDetails(marketId?, type?)` | Get market details | `OrderBookDetailsResponse` |
| `getOrderBookOrders(marketId, limit?)` | Get orderbook depth (bids/asks) | `OrderBookDepthResponse` |
| `getAssetDetails(assetId?)` | Get asset info | `AssetDetailsResponse` |
| `getExchangeStats()` | Get exchange statistics | `ExchangeStatsResponse` |

---

### Trades

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getRecentTrades(marketId, limit?)` | Get recent trades | `TradesResponse` |
| `getTrades(marketId, options?)` | Get trades with filters | `TradesResponse` |

---

### Candlesticks

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getCandlesticks(marketId, resolution, start, end, countBack, setToEnd?)` | Get candles | `CandlesticksResponse` |
| `getCandles(marketId, resolution, options?)` | Get candles (alt) | `CandlesticksResponse` |

**Resolutions:** `"1m"`, `"5m"`, `"15m"`, `"30m"`, `"1h"`, `"4h"`, `"12h"`, `"1d"`, `"1w"`

---

### Funding

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getFundingRates(marketId?)` | Get current funding rates | `FundingRatesResponse` |
| `getFundings(marketId, start, end, countBack, resolution?)` | Get funding history | `FundingsResponse` |

---

### Transactions

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getTransaction(by, value)` | Get tx by hash or sequence | `Transaction` |
| `getTransactions(txHashes)` | Get multiple transactions | `TxsResponse` |
| `getAccountTransactions(accountIndex, limit, types?, auth?)` | Get account txs | `TxsResponse` |
| `getTxFromL1TxHash(l1TxHash)` | Get tx from L1 hash | `Transaction` |
| `sendTx(tx, waitForConfirmation?, authorization?)` | Send transaction | `SendTxResponse` |
| `sendTxBatch(txs, authorization?)` | Send batch transactions | `SendTxBatchResponse` |

---

### Blocks

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getBlock(by, value)` | Get block by height/commitment | `BlocksResponse` |
| `getBlocks(limit, index?, sort?)` | Get blocks | `BlocksResponse` |
| `getBlockTransactions(by, value)` | Get block transactions | `TxsResponse` |

---

### Deposits / Withdrawals / Transfers

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getDepositHistory(accountIndex, status?, auth?)` | Get deposit history | `DepositHistoryResponse` |
| `getWithdrawHistory(accountIndex, status?, auth?)` | Get withdrawal history | `WithdrawHistoryResponse` |
| `getTransferHistory(accountIndex, auth?)` | Get transfer history | `TransferHistoryResponse` |
| `getTransferFeeInfo(accountIndex, toAccountIndex?, auth?)` | Get transfer fees | `TransferFeeInfoResponse` |
| `getWithdrawalDelay()` | Get withdrawal delay | `WithdrawalDelayResponse` |

---

### API Keys / Tokens

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getApiKeys(accountIndex)` | Get API keys | `AccountApiKeysResponse` |
| `getNextNonce(accountIndex)` | Get next nonce | `NextNonceResponse` |
| `createToken(accountIndex, expiry, auth, subAccess?, scopes?)` | Create API token | `CreateTokenResponse` |
| `getTokens(accountIndex, authorization)` | List tokens | `TokensResponse` |
| `revokeToken(accountIndex, token, authorization)` | Revoke token | `{ success: boolean }` |

---

### Bridge

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getBridges(l1Address)` | Get bridge history | `BridgesResponse` |
| `getIsNextBridgeFast(l1Address)` | Check if next bridge is fast | `IsNextBridgeFastResponse` |
| `getFastBridgeInfo()` | Get fast bridge info | `FastBridgeInfoResponse` |

---

### Referrals

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getReferralPoints(accountIndex, auth?)` | Get referral points | `ReferralPointsResponse` |
| `useReferralCode(accountIndex, code, authorization)` | Use referral code | `UseReferralResponse` |

---

### Public Pools

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getPublicPoolsMetadata(type?, accountIndex?)` | Get pool metadata | `PublicPoolsMetadataResponse` |

---

### Announcements & Notifications

| Method | Description | Return Type |
|--------|-------------|-------------|
| `getAnnouncements()` | Get announcements | `AnnouncementsResponse` |
| `ackNotification(accountIndex, notifId, auth?)` | Ack notification | `AckNotificationResponse` |

---

### Export

| Method | Description | Return Type |
|--------|-------------|-------------|
| `exportData(accountIndex, type, auth?)` | Export funding/trade data | `ExportDataResponse` |

---

## WebSocket Subscriptions

### Connection

```typescript
await exchange.connect();
// WebSocket is now connected
```

### Order Book Subscription

```typescript
await exchange.subscribeOrderBook("BTC-USD", (book) => {
  console.log(`Bids: ${book.bids.length}, Asks: ${book.asks.length}`);
});
```

### Account Subscription

```typescript
await exchange.subscribeAccount(123, (account) => {
  console.log(`Collateral: ${account.collateral}`);
  console.log(`Positions: ${account.positions.length}`);
  console.log(`Orders: ${account.orders.length}`);
});
```

---

## Summary: All 50+ Methods

| Category | Count | Methods |
|----------|-------|---------|
| **Status** | 1 | getStatus |
| **Account** | 11 | getAccount, getAccountByIndex, getAccountByL1Address, getAccountsByL1Address, getAccountLimits, getAccountMetadata, getAccountPnL, getL1Metadata, getLiquidations, getPositionFunding, changeAccountTier |
| **Orders** | 2 | getAccountActiveOrders, getAccountInactiveOrders |
| **Markets** | 5 | getOrderBooks, getOrderBookDetails, getOrderBookOrders, getAssetDetails, getExchangeStats |
| **Trades** | 2 | getRecentTrades, getTrades |
| **Candles** | 2 | getCandlesticks, getCandles |
| **Funding** | 2 | getFundingRates, getFundings |
| **Transactions** | 6 | getTransaction, getTransactions, getAccountTransactions, getTxFromL1TxHash, sendTx, sendTxBatch |
| **Blocks** | 3 | getBlock, getBlocks, getBlockTransactions |
| **Deposits/Withdrawals** | 5 | getDepositHistory, getWithdrawHistory, getTransferHistory, getTransferFeeInfo, getWithdrawalDelay |
| **API Keys/Tokens** | 5 | getApiKeys, getNextNonce, createToken, getTokens, revokeToken |
| **Bridge** | 3 | getBridges, getIsNextBridgeFast, getFastBridgeInfo |
| **Referrals** | 2 | getReferralPoints, useReferralCode |
| **Pools** | 1 | getPublicPoolsMetadata |
| **Announcements** | 2 | getAnnouncements, ackNotification |
| **Export** | 1 | exportData |
| **WebSocket** | 2 | subscribeOrderBook, subscribeAccount |
| **IExchange** | 4 | connect, disconnect, fetchOrderBook, fetchTicker |

**Total: 59 methods**
