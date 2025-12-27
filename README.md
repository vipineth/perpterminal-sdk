# perp-sdk

A unified Multi-DEX Aggregator SDK for accessing Hyperliquid, Lighter, and other on-chain perpetual exchanges through a single, normalized interface.

## Quick Start

To install dependencies:

```bash
bun install
```

To run the example:

```bash
bun run index.ts
```

---

## 🏗 Architecture Design

The goal is to build a unified interface (`DexAggregator`) that sits above individual exchange adapters. This aggregator provides:
- **Single Entry Point**: One class to instantiate to access whole market data.
- **Normalized Data**: All prices/sizes returned in a standard format using `string` to avoid floating point errors.
- **Efficient Networking**: Robust management of HTTP and WebSocket resources using a connection pool pattern.

### Component Architecture

1.  **`DexAggregator`**
    -   **Registry**: Holds instances of `IExchange`.
    -   **Routing**: Determines which exchanges to query for a given symbol.
    -   **Aggregation**: Unifies data from multiple sources (e.g., getting the global best bid).

2.  **`IExchange` Interface (Enhanced)**
    -   Standardized methods for both Request/Response and Event Subscriptions.
    -   Methods: `subscribeOrderBook(symbol)`, `subscribeTrades(symbol)`.

3.  **`WebSocketManager` (ReconnectingWebSocket)**
    -   **Heartbeat Controller**: Centralized ping/pong logic (Active vs Passive).
    -   **Reconnection Backoff**: Check health and linearly/exponentially backoff on disconnects.
    -   **Subscription Deduping**: Maps logical requests to one physical frame.

### Visual Diagram

```mermaid
graph TD
    User[User Application] --> Aggregator[DexAggregator]
    
    subgraph "Aggregator Layer"
        Aggregator --> CM[Connection Pool]
        Aggregator --> Normalizer[Data Normalizer]
    end
    
    subgraph "Adapter Layer"
        hl[Hyperliquid Adapter]
        li[Lighter Adapter]
    end
    
    CM --> hl
    CM --> li
    
    hl -- Raw Data --> Normalizer
    li -- Raw Data --> Normalizer
    
    Normalizer -- Unified Objects --> User
```

### Data Normalization Strategy

-   **Internal**: Use `string` or `bigint` (scaled integers).
-   **Public API**: Return `string` (safest for widest compatibility).
-   **Exchange Specifics**:
    -   **Hyperliquid**: L1 chain. Uses indices for assets.
    -   **Lighter**: ZK-Rollup. Uses market IDs.
    -   **SDK**: Maps `BTC-USD` -> HL Index `4` / Lighter ID `10`.

### Efficient Connection Management

#### The "Connection Pool" Pattern
Since we cannot multiplex different DEX protocols onto one TCP socket, the Aggregator manages a **Pool of Adapter Instances**.
-   **Initialization**: Parallel connection initiation (`Promise.all`).
-   **Health Check**: Background loop monitoring socket health.

#### WebSocket Strategy
-   **Physical Connection**: Keep 1 active WS connection per Exchange.
-   **Logical Subscriptions**:
    -   User calls `aggregator.subscribe('BTC-PERP')`.
    -   Aggregator calls `hl.subscribe('BTC')` and `lighter.subscribe('BTC-USD')`.
    -   Stream updates are normalized and re-emitted.


---

## 📚 SDK Specification & Usage

### 1. Unified Data Models

All data is normalized to these types in `src/core/types.ts`:

```typescript
// Price Feed
interface UnifiedTicker {
  symbol: string;      // "BTC-USD"
  price: string;       // "100000.50"
  bid: string;         // "100000.40"
  ask: string;         // "100000.60"
  timestamp: number;   // Unix ms
}

// OrderBook
interface UnifiedOrderBook {
  symbol: string;
  bids: [price: string, size: string][]; // Sorted desc
  asks: [price: string, size: string][]; // Sorted asc
  timestamp: number;
}
```

### 2. Supported Exchanges

| Exchange | HTTP Endpoint | WebSocket Endpoint |
|----------|---------------|--------------------|
| **Hyperliquid** | `https://api.hyperliquid.xyz/info` | `wss://api.hyperliquid.xyz/ws` |
| **Lighter** | `https://mainnet.zklighter.elliot.ai` | `wss://mainnet.zklighter.elliot.ai/stream` |

### 3. Usage Guide

#### Installation
```bash
npm install perp-sdk
```

#### Basic Implementation

```typescript
import { DexAggregator, HyperliquidAdapter, LighterAdapter } from './src/index';

async function main() {
  // 1. Initialize Aggregator
  const agg = new DexAggregator();
  
  // 2. Register Adapters
  // You can pass configuration to the adapters here
  agg.register(new HyperliquidAdapter({ httpUrl: 'https://api.hyperliquid.xyz/info' }));
  agg.register(new LighterAdapter());
  
  // 3. Connect (Auto-manages Websockets)
  await agg.connect();
  
  // 4. Access Aggregated Data
  // The aggregator automatically normalizes data from all registered sources
  await agg.subscribe('BTC', (ticker) => {
    console.log(`[${ticker.exchange}] ${ticker.symbol}: $${ticker.price}`);
    // Output:
    // [hyperliquid] BTC: $100050.00
    // [lighter] BTC: $100045.00
  });
}

main().catch(console.error);
```

---

## 🛠 Local Development

This project was created using `bun init` in bun v1.2.16. [Bun](https://bun.sh) is a fast all-in-one JavaScript runtime.
