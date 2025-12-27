# Lighter API Examples

This document shows examples for all available methods in the Lighter adapter.

## Setup

```typescript
import { LighterAdapter } from "@perp-sdk/core";

// Create adapter
const lighter = new LighterAdapter();

// Connect (loads markets and establishes WebSocket)
await lighter.connect();
```

---

## Status API

### `getStatus()` - Get exchange status
```typescript
const status = await lighter.getStatus();
console.log(`Network: ${status.network_id}, Timestamp: ${status.timestamp}`);
```

---

## Account API (11 methods)

### `getAccount(by, value)` - Get account details
```typescript
// By account index
const account = await lighter.getAccount("index", "123");

// By L1 address
const account2 = await lighter.getAccount("l1_address", "0x...");
```

### `getAccountByIndex(index)` - Get account by index
```typescript
const account = await lighter.getAccountByIndex(123);
console.log(`Collateral: ${account.accounts[0].collateral}`);
account.accounts[0].positions.forEach(p => {
  console.log(`Market ${p.market_id}: ${p.position} @ ${p.avg_entry_price}`);
});
```

### `getAccountsByL1Address(address)` - Get all accounts for L1 address
```typescript
const subs = await lighter.getAccountsByL1Address("0x...");
subs.sub_accounts.forEach(s => console.log(`${s.name}: Index ${s.account_index}`));
```

### `getAccountLimits(accountIndex, auth?)` - Get trading limits
```typescript
const limits = await lighter.getAccountLimits(123);
limits.limits.forEach(l => {
  console.log(`Market ${l.market_id}: Max buy ${l.max_buy_size}, Max sell ${l.max_sell_size}`);
});
```

### `getAccountMetadata(by, value)` - Get account metadata
```typescript
const meta = await lighter.getAccountMetadata("index", "123");
console.log(`Tier: ${meta.metadatas[0].tier}, Referral: ${meta.metadatas[0].referral_code}`);
```

### `getAccountPnL(accountIndex, resolution, start, end, countBack)` - Get PnL history
```typescript
const now = Date.now();
const dayAgo = now - 24 * 3600_000;
const pnl = await lighter.getAccountPnL(123, "1h", dayAgo, now, 24);
pnl.pnl.forEach(p => console.log(`${new Date(p.timestamp).toISOString()}: ${p.trade_pnl}`));
```

### `getLiquidations(accountIndex)` - Get liquidation history
```typescript
const liqs = await lighter.getLiquidations(123);
liqs.liquidations.forEach(l => {
  console.log(`Market ${l.market_id}: ${l.size} @ ${l.price} (${l.side})`);
});
```

### `getPositionFunding(accountIndex, side?)` - Get position funding
```typescript
const funding = await lighter.getPositionFunding(123, "long");
funding.position_fundings.forEach(f => {
  console.log(`Market ${f.market_id}: ${f.change} (rate: ${f.rate})`);
});
```

### `changeAccountTier(accountIndex, newTier, authorization)` - Change tier
```typescript
const result = await lighter.changeAccountTier(123, "vip", "Bearer token...");
console.log(`Success: ${result.success}`);
```

---

## Order API (2 methods)

### `getAccountActiveOrders(accountIndex, marketId)` - Get active orders
```typescript
const orders = await lighter.getAccountActiveOrders(123, 0);
orders.orders.forEach(o => {
  console.log(`${o.side} ${o.remaining_size}/${o.size} @ ${o.price}`);
});
```

### `getAccountInactiveOrders(accountIndex, limit)` - Get order history
```typescript
const history = await lighter.getAccountInactiveOrders(123, 50);
history.orders.forEach(o => {
  console.log(`${o.side} ${o.size} @ ${o.price} - ${o.status}`);
});
```

---

## Market / OrderBook API (5 methods)

### `getOrderBooks()` - Get all order books
```typescript
const books = await lighter.getOrderBooks();
books.order_books.forEach(b => {
  console.log(`Market ${b.market_id}: ${b.bids.length} bids, ${b.asks.length} asks`);
});
```

### `getOrderBookDetails(marketId?, type?)` - Get market details
```typescript
const details = await lighter.getOrderBookDetails();
details.order_book_details.forEach(d => {
  console.log(`${d.symbol}: Last ${d.last_trade_price}, OI: ${d.open_interest}`);
  console.log(`  Fees: Maker ${d.maker_fee}, Taker ${d.taker_fee}`);
});
```

### `getOrderBookOrders(marketId, side?)` - Get orders in book
```typescript
const buyOrders = await lighter.getOrderBookOrders(0, "buy");
buyOrders.orders.forEach(o => console.log(`${o.size} @ ${o.price}`));
```

### `getAssetDetails(assetId?)` - Get asset info
```typescript
const assets = await lighter.getAssetDetails();
assets.assets.forEach(a => console.log(`${a.symbol}: ${a.decimals} decimals`));
```

### `getExchangeStats()` - Get exchange statistics
```typescript
const stats = await lighter.getExchangeStats();
console.log(`24h Volume: ${stats.total_volume_24h}`);
console.log(`24h Trades: ${stats.total_trades_24h}`);
console.log(`Total Users: ${stats.total_users}`);
```

---

## Trade API (2 methods)

### `getRecentTrades(marketId, limit?)` - Get recent trades
```typescript
const trades = await lighter.getRecentTrades(0, 20);
trades.trades.forEach(t => {
  console.log(`${t.side} ${t.size} @ ${t.price}`);
});
```

### `getTrades(marketId, options?)` - Get trades with filters
```typescript
const yesterday = Date.now() - 24 * 3600_000;
const trades = await lighter.getTrades(0, {
  sortBy: "timestamp",
  order: "desc",
  startTimestamp: yesterday,
  limit: 100,
});
```

---

## Candlestick API (2 methods)

### `getCandlesticks(marketId, resolution, start, end, countBack)` - Get OHLCV
```typescript
const now = Date.now();
const dayAgo = now - 24 * 3600_000;
const candles = await lighter.getCandlesticks(0, "1h", dayAgo, now, 24);
candles.candlesticks.forEach(c => {
  console.log(`O:${c.open} H:${c.high} L:${c.low} C:${c.close} V:${c.volume}`);
});
```

### `getCandles(marketId, resolution, options?)` - Alternative candle fetch
```typescript
const candles = await lighter.getCandles(0, "15m", {
  countBack: 100,
  setTimestampToEnd: true,
});
```

---

## Funding API (2 methods)

### `getFundingRates(marketId?)` - Get current funding rates
```typescript
const rates = await lighter.getFundingRates();
rates.funding_rates.forEach(r => {
  console.log(`Market ${r.market_id}: ${r.funding_rate} (next: ${new Date(r.next_funding_time)})`);
});
```

### `getFundings(marketId, start, end, countBack)` - Get funding history
```typescript
const funding = await lighter.getFundings(0, dayAgo, now, 24);
funding.fundings.forEach(f => {
  console.log(`${new Date(f.timestamp).toISOString()}: ${f.funding_rate}`);
});
```

---

## Transaction API (6 methods)

### `getTransaction(by, value)` - Get transaction
```typescript
const tx = await lighter.getTransaction("hash", "0x...");
console.log(`Type: ${tx.type}, Status: ${tx.status}`);
```

### `getAccountTransactions(accountIndex, limit)` - Get account transactions
```typescript
const txs = await lighter.getAccountTransactions(123, 50);
txs.txs.forEach(t => console.log(`${t.tx_hash}: Type ${t.type}`));
```

### `sendTx(tx, waitForConfirmation?)` - Send transaction
```typescript
const result = await lighter.sendTx(
  { /* transaction data */ },
  true, // wait for confirmation
  "Bearer token..."
);
console.log(`TX Hash: ${result.tx_hash}`);
```

### `sendTxBatch(txs)` - Send batch transactions
```typescript
const results = await lighter.sendTxBatch([tx1, tx2, tx3], "Bearer token...");
results.results.forEach(r => console.log(r.tx_hash || r.error));
```

---

## Block API (3 methods)

### `getBlock(by, value)` - Get block
```typescript
const block = await lighter.getBlock("height", "12345");
console.log(`Height: ${block.blocks[0].block_height}, TXs: ${block.blocks[0].tx_count}`);
```

### `getBlocks(limit, index?, sort?)` - Get blocks
```typescript
const blocks = await lighter.getBlocks(10, undefined, "desc");
blocks.blocks.forEach(b => console.log(`Block ${b.block_height}: ${b.tx_count} txs`));
```

---

## Deposit / Withdrawal / Transfer (5 methods)

### `getDepositHistory(accountIndex, status?)` - Get deposits
```typescript
const deposits = await lighter.getDepositHistory(123);
deposits.deposits.forEach(d => console.log(`${d.amount} - ${d.status}`));
```

### `getWithdrawHistory(accountIndex, status?)` - Get withdrawals
```typescript
const withdrawals = await lighter.getWithdrawHistory(123);
withdrawals.withdrawals.forEach(w => console.log(`${w.amount} to ${w.destination}`));
```

### `getTransferHistory(accountIndex)` - Get transfers
```typescript
const transfers = await lighter.getTransferHistory(123);
transfers.transfers.forEach(t => {
  console.log(`${t.amount} from ${t.from_account_index} to ${t.to_account_index}`);
});
```

### `getTransferFeeInfo(accountIndex, toAccountIndex?)` - Get transfer fees
```typescript
const feeInfo = await lighter.getTransferFeeInfo(123, 456);
console.log(`Fee: ${feeInfo.fee}, Min: ${feeInfo.min_amount}`);
```

### `getWithdrawalDelay()` - Get withdrawal delay
```typescript
const delay = await lighter.getWithdrawalDelay();
console.log(`Delay: ${delay.delay_seconds} seconds`);
```

---

## API Keys / Tokens (5 methods)

### `getApiKeys(accountIndex)` - Get API keys
```typescript
const keys = await lighter.getApiKeys(123);
keys.api_keys.forEach(k => console.log(`Key ${k.api_key_index}: ${k.public_key}`));
```

### `getNextNonce(accountIndex)` - Get next nonce
```typescript
const nonce = await lighter.getNextNonce(123);
console.log(`Next nonce: ${nonce.next_nonce}`);
```

### `createToken(accountIndex, expiry, auth)` - Create API token
```typescript
const token = await lighter.createToken(
  123,
  Date.now() + 365 * 24 * 3600_000, // 1 year
  "Bearer signature...",
  true, // sub account access
);
console.log(`Token: ${token.api_token}`); // Only shown once!
```

### `getTokens(accountIndex, authorization)` - List tokens
```typescript
const tokens = await lighter.getTokens(123, "Bearer token...");
tokens.tokens.forEach(t => console.log(`Expires: ${new Date(t.expiry)}`));
```

### `revokeToken(accountIndex, token, authorization)` - Revoke token
```typescript
await lighter.revokeToken(123, "ro:123:...", "Bearer token...");
```

---

## Bridge API (3 methods)

### `getBridges(l1Address)` - Get bridge history
```typescript
const bridges = await lighter.getBridges("0x...");
bridges.bridges.forEach(b => console.log(`${b.amount} - ${b.status} (fast: ${b.is_fast})`));
```

### `getIsNextBridgeFast(l1Address)` - Check if next bridge is fast
```typescript
const result = await lighter.getIsNextBridgeFast("0x...");
console.log(`Next bridge fast: ${result.is_fast}`);
```

### `getFastBridgeInfo()` - Get fast bridge info
```typescript
const info = await lighter.getFastBridgeInfo();
console.log(`Liquidity: ${info.available_liquidity}, Fee: ${info.fee_percentage}%`);
```

---

## Referral API (2 methods)

### `getReferralPoints(accountIndex)` - Get referral points
```typescript
const points = await lighter.getReferralPoints(123);
console.log(`Total: ${points.user_total_points}, This week: ${points.user_last_week_points}`);
```

### `useReferralCode(accountIndex, code, authorization)` - Use referral
```typescript
await lighter.useReferralCode(123, "REFER123", "Bearer token...");
```

---

## Public Pools (1 method)

### `getPublicPoolsMetadata(type?)` - Get pool metadata
```typescript
const pools = await lighter.getPublicPoolsMetadata("all");
pools.pools.forEach(p => {
  console.log(`${p.name}: APY ${p.annual_percentage_yield}%, Sharpe ${p.sharpe_ratio}`);
});
```

---

## Announcements & Notifications (2 methods)

### `getAnnouncements()` - Get announcements
```typescript
const announcements = await lighter.getAnnouncements();
announcements.announcements.forEach(a => console.log(`${a.title}: ${a.content}`));
```

### `ackNotification(accountIndex, notifId)` - Acknowledge notification
```typescript
await lighter.ackNotification(123, "liq:17:5898");
```

---

## Export (1 method)

### `exportData(accountIndex, type)` - Export data
```typescript
const csv = await lighter.exportData(123, "trade");
console.log(csv.data); // CSV string
```

---

## WebSocket Subscriptions (2 methods)

### `subscribeOrderBook(symbol, callback)` - Order book stream
```typescript
await lighter.subscribeOrderBook("BTC-USD", (book) => {
  console.log(`Best bid: ${book.bids[0]?.price}, Best ask: ${book.asks[0]?.price}`);
});
```

### `subscribeAccount(accountIndex, callback)` - Account state stream
```typescript
await lighter.subscribeAccount(123, (account) => {
  console.log(`Collateral: ${account.collateral}`);
  console.log(`Positions: ${account.positions.length}`);
  console.log(`Open orders: ${account.orders.length}`);
});
```

---

## Unified IExchange Methods (4 methods)

### `connect()` - Connect to exchange
```typescript
await lighter.connect();
console.log(`Loaded ${lighter.markets.size} markets`);
```

### `disconnect()` - Disconnect
```typescript
await lighter.disconnect();
```

### `fetchOrderBook(symbol)` - Fetch order book
```typescript
const book = await lighter.fetchOrderBook("BTC-USD");
console.log(`Bids: ${book.bids.length}, Asks: ${book.asks.length}`);
```

### `fetchTicker(symbol)` - Fetch ticker
```typescript
const ticker = await lighter.fetchTicker("BTC-USD");
console.log(`Last: ${ticker.last}, Volume: ${ticker.volume}`);
```

---

## Summary: All 59 Methods

| Category | Count |
|----------|-------|
| Status | 1 |
| Account | 11 |
| Orders | 2 |
| Markets | 5 |
| Trades | 2 |
| Candles | 2 |
| Funding | 2 |
| Transactions | 6 |
| Blocks | 3 |
| Deposits/Withdrawals | 5 |
| API Keys/Tokens | 5 |
| Bridge | 3 |
| Referrals | 2 |
| Pools | 1 |
| Announcements | 2 |
| Export | 1 |
| WebSocket | 2 |
| IExchange | 4 |
| **Total** | **59** |
