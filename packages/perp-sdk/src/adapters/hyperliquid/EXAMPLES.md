# Hyperliquid API Examples

This document shows examples for all available methods in the Hyperliquid adapter.

## Setup

```typescript
import HyperliquidAdapter from "@perp-sdk/core";

// Create adapter
const hl = new HyperliquidAdapter();
// For testnet: new HyperliquidAdapter({ testnet: true })

// Connect (required for WebSocket subscriptions)
await hl.connect();
```

---

## Info API - Market Structure (6 methods)

### `getMeta(dex?)` - Get perpetual asset metadata
```typescript
const meta = await hl.getMeta();
console.log(meta.universe); // [{ name: "BTC", szDecimals: 5, maxLeverage: 50 }, ...]
```

### `getSpotMeta()` - Get spot asset metadata
```typescript
const spotMeta = await hl.getSpotMeta();
console.log(spotMeta.tokens); // [{ name: "USDC", index: 0, ... }, ...]
console.log(spotMeta.universe); // [{ name: "PURR/USDC", tokens: [2, 0], ... }]
```

### `getMetaAndAssetCtxs()` - Get meta + live asset contexts
```typescript
const [meta, assetCtxs] = await hl.getMetaAndAssetCtxs();
assetCtxs.forEach((ctx, i) => {
  console.log(`${meta.universe[i].name}: Mark $${ctx.markPx}, Funding ${ctx.funding}`);
});
```

### `getSpotMetaAndAssetCtxs()` - Get spot meta + live contexts
```typescript
const [spotMeta, spotCtxs] = await hl.getSpotMetaAndAssetCtxs();
console.log(spotCtxs[0].markPx); // "1.234"
```

### `getAllMids(dex?)` - Get all mid prices
```typescript
const mids = await hl.getAllMids();
console.log(mids["BTC"]); // "43250.5"
console.log(mids["ETH"]); // "2280.3"
```

### `getPerpDexs()` - Get HIP-3 perp dexs
```typescript
const dexs = await hl.getPerpDexs();
console.log(dexs); // [null, { name: "test", fullName: "test dex", ... }]
```

---

## Info API - Market Data (2 methods)

### `getL2Book(coin, nSigFigs?, mantissa?)` - Get order book
```typescript
const book = await hl.getL2Book("BTC");
console.log("Best bid:", book.levels[0][0]?.px);
console.log("Best ask:", book.levels[1][0]?.px);
```

### `getCandleSnapshot(coin, interval, startTime, endTime)` - Get candles
```typescript
const now = Date.now();
const hourAgo = now - 3600_000;
const candles = await hl.getCandleSnapshot("ETH", "15m", hourAgo, now);
candles.forEach(c => console.log(`O:${c.o} H:${c.h} L:${c.l} C:${c.c}`));
```

---

## Info API - User Account (12 methods)

### `getClearinghouseState(user)` - Get perp account state
```typescript
const state = await hl.getClearinghouseState("0x...");
console.log("Account value:", state.marginSummary.accountValue);
console.log("Withdrawable:", state.withdrawable);
state.assetPositions.forEach(p => {
  console.log(`${p.position.coin}: ${p.position.szi} @ ${p.position.entryPx}`);
});
```

### `getSpotClearinghouseState(user)` - Get spot balances
```typescript
const spot = await hl.getSpotClearinghouseState("0x...");
spot.balances.forEach(b => console.log(`${b.coin}: ${b.total} (hold: ${b.hold})`));
```

### `getOpenOrders(user, dex?)` - Get open orders (simple)
```typescript
const orders = await hl.getOpenOrders("0x...");
orders.forEach(o => console.log(`${o.coin} ${o.side} ${o.sz} @ ${o.limitPx}`));
```

### `getFrontendOpenOrders(user, dex?)` - Get open orders (detailed)
```typescript
const orders = await hl.getFrontendOpenOrders("0x...");
orders.forEach(o => {
  console.log(`${o.coin} ${o.orderType} ${o.side} ${o.sz}/${o.origSz} @ ${o.limitPx}`);
  if (o.children.length) console.log("  TP/SL attached:", o.children.length);
});
```

### `getUserFills(user, aggregateByTime?)` - Get recent fills
```typescript
const fills = await hl.getUserFills("0x...");
fills.forEach(f => console.log(`${f.coin} ${f.dir} ${f.sz} @ ${f.px}, PnL: ${f.closedPnl}`));
```

### `getUserFillsByTime(user, startTime, endTime?, aggregateByTime?)` - Get fills by time
```typescript
const weekAgo = Date.now() - 7 * 24 * 3600_000;
const fills = await hl.getUserFillsByTime("0x...", weekAgo);
console.log(`${fills.length} fills in the last week`);
```

### `getUserRateLimit(user)` - Get rate limit status
```typescript
const limit = await hl.getUserRateLimit("0x...");
console.log(`Used: ${limit.nRequestsUsed}/${limit.nRequestsCap}`);
```

### `getOrderStatus(user, oid)` - Get order status by oid or cloid
```typescript
const status = await hl.getOrderStatus("0x...", 123456789);
if (status.status === "order") {
  console.log("Status:", status.order.status); // "open", "filled", "canceled", etc.
}
```

### `getHistoricalOrders(user)` - Get order history
```typescript
const history = await hl.getHistoricalOrders("0x...");
history.forEach(h => console.log(`${h.order.coin}: ${h.status}`));
```

### `getUserTwapSliceFills(user)` - Get TWAP fills
```typescript
const twapFills = await hl.getUserTwapSliceFills("0x...");
twapFills.forEach(f => console.log(`TWAP #${f.twapId}: ${f.fill.sz} @ ${f.fill.px}`));
```

### `getSubAccounts(user)` - Get subaccounts
```typescript
const subs = await hl.getSubAccounts("0x...");
subs.forEach(s => console.log(`${s.name}: ${s.subAccountUser}`));
```

### `getFundingHistory(coin, startTime, endTime?)` - Get funding history
```typescript
const dayAgo = Date.now() - 24 * 3600_000;
const funding = await hl.getFundingHistory("BTC", dayAgo);
funding.forEach(f => console.log(`${new Date(f.time).toISOString()}: ${f.fundingRate}`));
```

---

## Info API - Vaults (2 methods)

### `getVaultDetails(vaultAddress, user?)` - Get vault info
```typescript
const vault = await hl.getVaultDetails("0xVaultAddress...");
console.log(`${vault.name}: APR ${vault.apr}%, ${vault.followers.length} followers`);
```

### `getUserVaultEquities(user)` - Get user's vault deposits
```typescript
const equities = await hl.getUserVaultEquities("0x...");
equities.forEach(e => console.log(`${e.vaultAddress}: $${e.equity}`));
```

---

## Info API - User Profile & Fees (5 methods)

### `getUserRole(user)` - Check account type
```typescript
const role = await hl.getUserRole("0x...");
console.log(role.role); // "user", "agent", "vault", "subAccount", "missing"
```

### `getPortfolio(user)` - Get portfolio history
```typescript
const portfolio = await hl.getPortfolio("0x...");
console.log(portfolio); // [["day", {...}], ["week", {...}], ...]
```

### `getReferral(user)` - Get referral info
```typescript
const ref = await hl.getReferral("0x...");
console.log(`Unclaimed rewards: ${ref.unclaimedRewards}`);
```

### `getUserFees(user)` - Get fee schedule
```typescript
const fees = await hl.getUserFees("0x...");
console.log(`Taker: ${fees.userCrossRate}, Maker: ${fees.userAddRate}`);
```

### `getMaxBuilderFee(user, builder)` - Get approved builder fee
```typescript
const fee = await hl.getMaxBuilderFee("0x...", "0xBuilder...");
console.log(`Max builder fee: ${fee}`);
```

---

## Info API - Staking (4 methods)

### `getDelegations(user)` - Get staking delegations
```typescript
const delegations = await hl.getDelegations("0x...");
delegations.forEach(d => console.log(`${d.validator}: ${d.amount} HYPE`));
```

### `getDelegatorSummary(user)` - Get staking summary
```typescript
const summary = await hl.getDelegatorSummary("0x...");
console.log(`Delegated: ${summary.delegated}, Pending withdrawal: ${summary.totalPendingWithdrawal}`);
```

### `getDelegatorHistory(user)` - Get staking history
```typescript
const history = await hl.getDelegatorHistory("0x...");
history.forEach(h => console.log(`${new Date(h.time).toISOString()}: ${JSON.stringify(h.delta)}`));
```

### `getDelegatorRewards(user)` - Get staking rewards
```typescript
const rewards = await hl.getDelegatorRewards("0x...");
rewards.forEach(r => console.log(`${r.source}: ${r.totalAmount}`));
```

---

## Info API - Other (2 methods)

### `getUserDexAbstraction(user)` - Check HIP-3 status
```typescript
const enabled = await hl.getUserDexAbstraction("0x...");
console.log(`HIP-3 enabled: ${enabled}`);
```

### `getAlignedQuoteTokenInfo(token)` - Get aligned token info
```typescript
const info = await hl.getAlignedQuoteTokenInfo(150); // HYPE token index
console.log(`Aligned: ${info.isAligned}, Rate: ${info.predictedRate}`);
```

---

## Exchange API - Orders (8 methods)

> ⚠️ Exchange methods require signed payloads. See Hyperliquid docs for signing.

### `placeOrder(request)` - Place orders
```typescript
const response = await hl.placeOrder({
  type: "order",
  orders: [{
    a: 0,           // BTC (asset index)
    b: true,        // buy
    p: "42000",     // price
    s: "0.001",     // size
    r: false,       // reduce only
    t: { limit: { tif: "Gtc" } }
  }],
  grouping: "na"
});
console.log(response.response.data.statuses);
```

### `cancelOrder(request)` - Cancel by oid
```typescript
await hl.cancelOrder({
  type: "cancel",
  cancels: [{ a: 0, o: 123456789 }] // asset index, order id
});
```

### `cancelByCloid(request)` - Cancel by client order id
```typescript
await hl.cancelByCloid({
  type: "cancelByCloid",
  cancels: [{ asset: 0, cloid: "0x..." }]
});
```

### `scheduleCancel(time?)` - Dead man's switch
```typescript
// Cancel all orders if no heartbeat for 1 minute
await hl.scheduleCancel(Date.now() + 60_000);
// Remove schedule
await hl.scheduleCancel();
```

### `modifyOrder(request)` - Modify order
```typescript
await hl.modifyOrder({
  type: "modify",
  oid: 123456789,
  order: { a: 0, b: true, p: "42500", s: "0.001", r: false, t: { limit: { tif: "Gtc" } } }
});
```

### `batchModify(request)` - Batch modify
```typescript
await hl.batchModify({
  type: "batchModify",
  modifies: [
    { oid: 123, order: { ... } },
    { oid: 456, order: { ... } }
  ]
});
```

### `updateLeverage(request)` - Update leverage
```typescript
await hl.updateLeverage({
  type: "updateLeverage",
  asset: 0,
  isCross: true,
  leverage: 10
});
```

### `updateIsolatedMargin(request)` - Adjust isolated margin
```typescript
await hl.updateIsolatedMargin({
  type: "updateIsolatedMargin",
  asset: 0,
  isBuy: true,
  ntli: 100
});
```

---

## Exchange API - TWAP (2 methods)

### `placeTwapOrder(request)` - Place TWAP order
```typescript
await hl.placeTwapOrder({
  type: "twapOrder",
  twap: {
    a: 0,           // asset
    b: true,        // buy
    s: "1.0",       // size
    r: false,       // reduce only
    m: 60,          // minutes
    t: true         // randomize
  }
});
```

### `cancelTwapOrder(request)` - Cancel TWAP
```typescript
await hl.cancelTwapOrder({
  type: "twapCancel",
  a: 0,
  t: 123456 // twap id
});
```

---

## Exchange API - Transfers (5 methods)

### `usdSend(request)` - Internal USD transfer
```typescript
await hl.usdSend({
  type: "usdSend",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  destination: "0xRecipient...",
  amount: "100",
  time: Date.now()
});
```

### `spotSend(request)` - Internal spot transfer
```typescript
await hl.spotSend({
  type: "spotSend",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  destination: "0xRecipient...",
  token: "HYPE",
  amount: "10",
  time: Date.now()
});
```

### `withdraw(request)` - Withdraw to Arbitrum
```typescript
await hl.withdraw({
  type: "withdraw3",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  amount: "100",
  destination: "0xArbitrumAddress...",
  time: Date.now()
});
```

### `usdClassTransfer(request)` - Transfer between perps/spot
```typescript
await hl.usdClassTransfer({
  type: "usdClassTransfer",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  amount: "100",
  toPerp: true,
  nonce: Date.now()
});
```

### `sendAsset(request)` - Cross-dex asset transfer
```typescript
await hl.sendAsset({
  type: "sendAsset",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  destination: "0x...",
  sourceDex: "",
  destinationDex: "test",
  token: "USDC",
  amount: "100",
  fromSubAccount: "",
  nonce: Date.now()
});
```

---

## Exchange API - Staking (3 methods)

### `cDeposit(request)` - Deposit to staking
```typescript
await hl.cDeposit({
  type: "cDeposit",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  wei: 1000000000000000000, // 1 HYPE in wei
  nonce: Date.now()
});
```

### `cWithdraw(request)` - Withdraw from staking
```typescript
await hl.cWithdraw({
  type: "cWithdraw",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  wei: 1000000000000000000,
  nonce: Date.now()
});
```

### `tokenDelegate(request)` - Delegate/undelegate
```typescript
await hl.tokenDelegate({
  type: "tokenDelegate",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  validator: "0xValidator...",
  isUndelegate: false,
  wei: 1000000000000000000,
  nonce: Date.now()
});
```

---

## Exchange API - Vaults & Other (5 methods)

### `vaultTransfer(request)` - Vault deposit/withdraw
```typescript
await hl.vaultTransfer({
  type: "vaultTransfer",
  vaultAddress: "0xVault...",
  isDeposit: true,
  usd: 1000
});
```

### `approveAgent(request)` - Approve API wallet
```typescript
await hl.approveAgent({
  type: "approveAgent",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  agentAddress: "0xAgent...",
  nonce: Date.now()
});
```

### `approveBuilderFee(request)` - Approve builder fee
```typescript
await hl.approveBuilderFee({
  type: "approveBuilderFee",
  hyperliquidChain: "Mainnet",
  signatureChainId: "0xa4b1",
  maxFeeRate: "0.001",
  builder: "0xBuilder...",
  nonce: Date.now()
});
```

### `reserveRequestWeight(weight)` - Reserve rate limit
```typescript
await hl.reserveRequestWeight(100);
```

### `noop()` - Test connection
```typescript
await hl.noop();
```

---

## WebSocket Subscriptions - Market Data (7 methods)

### `subscribeOrderBook(symbol, callback)` - L2 book stream
```typescript
await hl.subscribeOrderBook("BTC", (book) => {
  console.log(`Bids: ${book.bids.length}, Asks: ${book.asks.length}`);
});
```

### `subscribeTicker(symbol, callback)` - Price stream
```typescript
await hl.subscribeTicker("ETH", (ticker) => {
  console.log(`ETH: $${ticker.last}`);
});
```

### `subscribeTrades(symbol, callback)` - Trade stream
```typescript
await hl.subscribeTrades("BTC", (trades) => {
  trades.forEach(t => console.log(`${t.side} ${t.sz} @ ${t.px}`));
});
```

### `subscribeCandle(symbol, interval, callback)` - Candle stream
```typescript
await hl.subscribeCandle("ETH", "1m", (candles) => {
  candles.forEach(c => console.log(`Close: ${c.c}`));
});
```

### `subscribeBbo(symbol, callback)` - Best bid/offer stream
```typescript
await hl.subscribeBbo("BTC", (bbo) => {
  console.log(`Bid: ${bbo.bbo[0]?.px}, Ask: ${bbo.bbo[1]?.px}`);
});
```

### `subscribeActiveAssetCtx(symbol, callback)` - Asset context stream
```typescript
await hl.subscribeActiveAssetCtx("BTC", (ctx) => {
  console.log(`Funding: ${ctx.ctx.funding}, OI: ${ctx.ctx.openInterest}`);
});
```

### `subscribeAllMids(callback, dex?)` - All mid prices stream
```typescript
await hl.subscribeAllMids((mids) => {
  console.log(`BTC: ${mids.mids["BTC"]}, ETH: ${mids.mids["ETH"]}`);
});
```

---

## WebSocket Subscriptions - User Data (13 methods)

### `subscribeUserFills(user, callback, aggregateByTime?)` - Fill stream
```typescript
await hl.subscribeUserFills("0x...", (fills) => {
  if (fills.isSnapshot) console.log("Initial fills:", fills.fills.length);
  else fills.fills.forEach(f => console.log(`New fill: ${f.coin} ${f.sz} @ ${f.px}`));
});
```

### `subscribeUserFundings(user, callback)` - Funding stream
```typescript
await hl.subscribeUserFundings("0x...", (fundings) => {
  fundings.fundings.forEach(f => console.log(`${f.coin}: ${f.usdc} USDC`));
});
```

### `subscribeOrderUpdates(user, callback)` - Order update stream
```typescript
await hl.subscribeOrderUpdates("0x...", (orders) => {
  orders.forEach(o => console.log(`Order ${o.order.oid}: ${o.status}`));
});
```

### `subscribeUserEvents(user, callback)` - All user events stream
```typescript
await hl.subscribeUserEvents("0x...", (event) => {
  if ("fills" in event) console.log("Fill event");
  if ("funding" in event) console.log("Funding event");
  if ("liquidation" in event) console.log("Liquidation!");
});
```

### `subscribeOpenOrders(user, callback)` - Open orders stream
```typescript
await hl.subscribeOpenOrders("0x...", (orders) => {
  console.log(`${orders.orders.length} open orders`);
});
```

### `subscribeClearinghouseState(user, callback)` - Account state stream
```typescript
await hl.subscribeClearinghouseState("0x...", (state) => {
  console.log(`Account value: ${state.marginSummary.accountValue}`);
});
```

### `subscribeNotification(user, callback)` - Notification stream
```typescript
await hl.subscribeNotification("0x...", (notif) => {
  console.log(`Notification: ${notif.notification}`);
});
```

### `subscribeWebData3(user, callback)` - Aggregate data stream
```typescript
await hl.subscribeWebData3("0x...", (data) => {
  console.log(`Server time: ${data.userState.serverTime}`);
});
```

### `subscribeTwapStates(user, callback)` - TWAP state stream
```typescript
await hl.subscribeTwapStates("0x...", (states) => {
  states.states.forEach(([id, s]) => console.log(`TWAP ${id}: ${s.executedSz}/${s.sz}`));
});
```

### `subscribeUserTwapSliceFills(user, callback)` - TWAP fill stream
```typescript
await hl.subscribeUserTwapSliceFills("0x...", (fills) => {
  fills.twapSliceFills.forEach(f => console.log(`TWAP slice: ${f.fill.sz} @ ${f.fill.px}`));
});
```

### `subscribeUserTwapHistory(user, callback)` - TWAP history stream
```typescript
await hl.subscribeUserTwapHistory("0x...", (history) => {
  history.history.forEach(h => console.log(`TWAP: ${h.status.status}`));
});
```

### `subscribeUserNonFundingLedgerUpdates(user, callback)` - Ledger stream
```typescript
await hl.subscribeUserNonFundingLedgerUpdates("0x...", (updates) => {
  updates.updates.forEach(u => console.log(`${u.delta.type}: ${JSON.stringify(u.delta)}`));
});
```

### `subscribeActiveAssetData(user, coin, callback)` - User asset data stream
```typescript
await hl.subscribeActiveAssetData("0x...", "BTC", (data) => {
  console.log(`Leverage: ${data.leverage.value}, Max trade: ${data.maxTradeSzs}`);
});
```

---

## Summary: All 67 Methods

| Category | Count | Methods |
|----------|-------|---------|
| **Info - Market Structure** | 6 | getMeta, getSpotMeta, getMetaAndAssetCtxs, getSpotMetaAndAssetCtxs, getAllMids, getPerpDexs |
| **Info - Market Data** | 2 | getL2Book, getCandleSnapshot |
| **Info - User Account** | 12 | getClearinghouseState, getSpotClearinghouseState, getOpenOrders, getFrontendOpenOrders, getUserFills, getUserFillsByTime, getUserRateLimit, getOrderStatus, getHistoricalOrders, getUserTwapSliceFills, getSubAccounts, getFundingHistory |
| **Info - Vaults** | 2 | getVaultDetails, getUserVaultEquities |
| **Info - Profile/Fees** | 5 | getUserRole, getPortfolio, getReferral, getUserFees, getMaxBuilderFee |
| **Info - Staking** | 4 | getDelegations, getDelegatorSummary, getDelegatorHistory, getDelegatorRewards |
| **Info - Other** | 2 | getUserDexAbstraction, getAlignedQuoteTokenInfo |
| **Exchange - Orders** | 8 | placeOrder, cancelOrder, cancelByCloid, scheduleCancel, modifyOrder, batchModify, updateLeverage, updateIsolatedMargin |
| **Exchange - TWAP** | 2 | placeTwapOrder, cancelTwapOrder |
| **Exchange - Transfers** | 5 | usdSend, spotSend, withdraw, usdClassTransfer, sendAsset |
| **Exchange - Staking** | 3 | cDeposit, cWithdraw, tokenDelegate |
| **Exchange - Other** | 5 | vaultTransfer, approveAgent, approveBuilderFee, reserveRequestWeight, noop |
| **WS - Market Data** | 7 | subscribeOrderBook, subscribeTicker, subscribeTrades, subscribeCandle, subscribeBbo, subscribeActiveAssetCtx, subscribeAllMids |
| **WS - User Data** | 13 | subscribeUserFills, subscribeUserFundings, subscribeOrderUpdates, subscribeUserEvents, subscribeOpenOrders, subscribeClearinghouseState, subscribeNotification, subscribeWebData3, subscribeTwapStates, subscribeUserTwapSliceFills, subscribeUserTwapHistory, subscribeUserNonFundingLedgerUpdates, subscribeActiveAssetData |
| **Core** | 2 | connect, disconnect |

**Total: 78 methods (including IExchange interface methods fetchOrderBook, fetchTicker)**
