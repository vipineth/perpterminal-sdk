Technical Knowledge Base: High-Performance Crypto Aggregator SDKTarget Runtime: Bun (v1.x+)Validation Library: Valibot (v0.30.0+)Core Design: Adapter Pattern, Abstract Factory, Dual-Layer Data (Normalized + Raw).1. Core Architecture & Design Patterns1.1 The Dual-Layer Data ModelRequirement: All normalized data objects returned by the SDK must contain the original raw data from the exchange for debugging and reference.Implementation Strategy:Use Valibot's v.pipe and v.transform to validate the raw input and then map it to the unified structure while embedding the original input.Generic Schema Factory Pattern:TypeScriptimport * as v from 'valibot';

// Generic type for the Dual-Layer Wrapper
export type WithRaw<TNormalized, TRaw> = TNormalized & { _raw: TRaw };

/**
 * Creates a pipeline that validates raw data, normalizes it, 
 * and attaches the raw data to the '_raw' property.
 */
export function createUnifiedSchema<TRaw extends v.BaseSchema<any, any, any>, TNormalized extends object>(
  rawSchema: TRaw,
  normalizer: (input: v.Output<TRaw>) => TNormalized
) {
  return v.pipe(
    rawSchema,
    v.transform((input) => {
      const normalized = normalizer(input);
      // Non-enumerable _raw to prevent cluttering console logs but allow programmatic access
      Object.defineProperty(normalized, '_raw', {
        value: input,
        enumerable: false, 
        writable: false,
        configurable: false
      });
      return normalized as WithRaw<TNormalized, v.Output<TRaw>>;
    })
  );
}
1.2 The Adapter Interface (IExchange)Every exchange module must implement this interface.TypeScriptexport interface IExchange {
  /** Unique identifier (e.g., 'hyperliquid', 'lighter') */
  readonly id: string;
  
  /** Dictionary of loaded markets (Symbol -> ID/Metadata) */
  readonly markets: Map<string, MarketMetadata>;

  // --- Lifecycle ---
  connect(): Promise<void>;
  disconnect(): Promise<void>;

  // --- Public Data (Unified) ---
  fetchOrderBook(symbol: string, depth?: number): Promise<WithRaw<UnifiedOrderBook, any>>;
  fetchTicker(symbol: string): Promise<WithRaw<UnifiedTicker, any>>;
  
  // --- Private Execution (Unified) ---
  createOrder(order: UnifiedOrderRequest): Promise<WithRaw<UnifiedOrderResponse, any>>;
  cancelOrder(id: string, symbol: string): Promise<WithRaw<UnifiedCancelResponse, any>>;
}
1.3 The Factory & RegistryUse dynamic imports to keep the bundle size small and load only requested exchanges.TypeScript// registry.ts
type AdapterConstructor = new (config: any) => IExchange;
const registry = new Map<string, () => Promise<{ default: AdapterConstructor }>>();

export const registerExchange = (id: string, loader: () => Promise<any>) => {
  registry.set(id, loader);
};

export const createExchange = async (id: string, config: any): Promise<IExchange> => {
  const loader = registry.get(id);
  if (!loader) throw new Error(`Exchange ${id} not supported`);
  const module = await loader();
  return new module.default(config);
};

// Usage in main entry
registerExchange('hyperliquid', () => import('./adapters/hyperliquid'));
registerExchange('lighter', () => import('./adapters/lighter'));
2. Exchange Implementation Specs2.1 Hyperliquid (L1 App-Chain)Protocol Overview:Type: Layer 1 Blockchain (HyperBFT).API Transport: HTTP (POST /info, POST /exchange) and WebSocket (wss://api.hyperliquid.xyz/ws).Serialization: JSON for Read/Info, MessagePack (preferred) or JSON for Write/Exchange.Signing: Custom EIP-712 flavor signed by an "Agent Wallet".Endpoint Mapping:ActionMethodURL / PayloadSnapshotPOSThttps://api.hyperliquid.xyz/info Body: {"type": "l2Book", "coin": "BTC"}ExecutePOSThttps://api.hyperliquid.xyz/exchange Body: {"action": {...}, "signature": {...}}StreamWS{"method": "subscribe", "subscription": {"type": "l2Book", "coin": "BTC"}}Data Quirks & Normalization:Symbols: Uses string identifiers (e.g., "BTC", "ETH") for Perps, but universe indices for Spot.Strategy: On connect(), fetch meta (Perps) and spotMeta (Spot) to build a Symbol <-> Index map.Prices: Returned as strings to preserve precision.Order Book: Returns levels array. levels = Bids, levels[1] = Asks.Raw Schema: v.object({ coin: v.string(), levels: v.tuple([v.array(v.object({ px: v.string(), sz: v.string(), n: v.number() })), v.array(...)]) })Hyperliquid Adapter Logic (Bun Specifics):Use bun:ffi isn't strictly necessary as Hyperliquid signing is JS-friendly (elliptic/ethers), but MessagePack encoding is required.Heartbeat: Active. Send {"method": "ping"} every 50s. Expect {"channel": "pong"}.2.2 Lighter.xyz (ZK-Rollup)Protocol Overview:Type: ZK-Rollup (on Ethereum).API Transport: REST (GET /api/v1/...) and WebSocket.Serialization: JSON.Signing: Requires Poseidon Hash signature (ZK-friendly). This is computationally heavy in pure JS.Endpoint Mapping:ActionMethodURL / PayloadSnapshotGEThttps://api.lighter.xyz/api/v1/orderBookDetails?symbol_id=XStreamWSwss://api.lighter.xyz/wsAuthHeaderLighter-Signature:...Data Quirks & Normalization:Symbols: Strictly Integer IDs (e.g., 10 = USDC/ETH).Strategy: connect() must fetch GET /api/v1/markets to map BTC-USDC -> 42.Order Book: Returns bids and asks arrays of [price_int, size_int].Normalization: Prices are often raw integers (e.g., 200000000). Must multiply by 10^-decimals.Signing:Recommendation: Use Bun FFI to call a Rust/Go shared library for Poseidon hashing if native JS performance is too slow.3. Valibot Schema Definitions (The Knowledge Base)Use these schemas to enforce type safety and data extraction.3.1 Unified Ticker SchemaTypeScriptimport * as v from 'valibot';

export const UnifiedTickerSchema = v.object({
  symbol: v.string(),
  timestamp: v.number(),
  last: v.number(),
  bid: v.number(),
  ask: v.number(),
  volume: v.number(), // 24h volume
  quoteVolume: v.number(), // 24h quote volume
  // _raw is attached automatically by the factory
});

export type UnifiedTicker = v.Output<typeof UnifiedTickerSchema>;
3.2 Hyperliquid Raw OrderBook SchemaTypeScriptconst Level = v.object({
  px: v.string(), // Price
  sz: v.string(), // Size
  n: v.number(),  // Number of orders
});

export const HyperliquidBookSchema = v.object({
  coin: v.string(),
  time: v.number(),
  levels: v.tuple([v.array(Level), v.array(Level)]) //
});
3.3 Lighter Raw OrderBook SchemaTypeScript// Lighter returns arrays of strings/numbers: [ "price", "amount" ]
const LighterLevel = v.tuple([v.string(), v.string()]);

export const LighterBookSchema = v.object({
  symbol_id: v.number(),
  block_height: v.number(),
  bids: v.array(LighterLevel),
  asks: v.array(LighterLevel)
});
4. Bun Native NetworkingThe SDK should wrap Bun's native WebSocket for maximum throughput.4.1 BunWebSocket Wrapper ClassTypeScriptexport class BunSocket {
  private ws: WebSocket | null = null;
  private url: string;
  private heartbeatInterval: Timer | null = null;

  constructor(url: string) {
    this.url = url;
  }

  connect() {
    this.ws = new WebSocket(this.url);
    
    this.ws.onopen = () => {
      this.startHeartbeat();
      this.resubscribe(); // Handle auto-reconnect logic
    };

    this.ws.onmessage = (event) => {
      const data = typeof event.data === 'string' 
       ? JSON.parse(event.data) 
        : event.data; // Binary/MsgPack handling needed here
      this.handleMessage(data);
    };

    this.ws.onclose = () => {
      this.stopHeartbeat();
      setTimeout(() => this.connect(), 1000); // Exponential backoff logic goes here
    };
  }

  // Hyperliquid requires explicit pings
  private startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ method: "ping" }));
      }
    }, 50000);
  }
}
5. Development Roadmap for AgentPhase 1: Core: Implement IExchange, Registry, and the Valibot createUnifiedSchema helper.Phase 2: Lighter Adapter:Implement GET /markets to build the ID map.Implement fetchOrderBook using Valibot normalization.Stub the signing logic (allow read-only first).Phase 3: Hyperliquid Adapter:Implement POST /info wrapper.Implement WebSocket streaming for L2 books.Phase 4: Aggregator:Create the main Aggregator class that accepts a list of exchange IDs.Implement subscribeAll(symbol) which iterates over active adapters.