import type { IExchange, MarketMetadata, UnifiedOrderBook, UnifiedTicker } from '../../core/types';
import { type WithRaw } from '../../core/types'; // Import type separately to avoid runtime issues
import { createUnifiedSchema } from '../../core/schema-maker';
import { LighterBookSchema, LighterMarketsResponseSchema } from './schemas';
import * as v from 'valibot';
import { ReconnectingWebSocket, SubscriptionManager } from '../../core/networking';

export default class LighterExchange implements IExchange {
  readonly id = 'lighter';
  readonly markets = new Map<string, MarketMetadata>();
  private socket: ReconnectingWebSocket | null = null;
  private subsManager: SubscriptionManager | null = null;
  private marketIdToSymbol = new Map<number, string>();

  constructor(private config: { httpUrl?: string, wsUrl?: string } = {}) {
  }

  async connect(): Promise<void> {
    const httpUrl = this.config.httpUrl || 'https://mainnet.zklighter.elliot.ai'; // Using base URL
    const wsUrl = this.config.wsUrl || 'wss://mainnet.zklighter.elliot.ai/stream';

    try {
      // Per docs: GET /api/v1/orderBooks returns array of order books which implies active markets
      const response = await fetch(`${httpUrl}/api/v1/orderBooks`);
      
      if (!response.ok) {
        throw new Error(`Lighter Fetch Markets Failed: ${response.statusText}`);
      }

      const data = await response.json();
      // We assume data is [ { symbol: "BTC-USDC", market_id: 10, ... }, ... ] based on previous code & docs
      // Note: we might need to adjust LighterMarketsResponseSchema if real API differs
      const result = v.parse(LighterMarketsResponseSchema, data);
      
      result.forEach(m => {
        this.markets.set(m.symbol, { 
          id: m.symbol, // Unified ID is symbol
          symbol: m.symbol,
          base: m.symbol.split('-')[0] || 'UNK',
          quote: m.symbol.split('-')[1] || 'UNK',
          exchangeSpecificId: m.market_id,
          precision: { price: 2, amount: 4 }, // Defaults, ideally comes from API
          raw: m
        });
        this.marketIdToSymbol.set(m.market_id, m.symbol);
      });
      
      console.log(`[Lighter] Loaded ${this.markets.size} markets.`);
      
      // 2. Setup WebSocket
      this.socket = new ReconnectingWebSocket({ url: wsUrl });
      this.subsManager = new SubscriptionManager(this.socket);
      
      this.socket.on('message', (msg: any) => {
          // Lighter Messages often look like: { type: "order_book", topic: "...", data: ... }
          // Need to verify exact format from docs. Assuming { type: "order_book", market_id: 10 }
          
          if (msg && msg.type === 'order_book_update' && msg.market_id !== undefined) {
             // Derive symbol from market_id
             const symbol = this.marketIdToSymbol.get(msg.market_id);
             if (symbol) {
                 this.subsManager?.handleMessage(`orderbook:${symbol}`, msg);
             }
          }
      });
      
      this.socket.connect();

    } catch (e) {
      console.error('Failed to connect/fetch meta for Lighter:', e);
      throw e;
    }
  }

  async disconnect(): Promise<void> {
    this.socket?.close();
  }

  async fetchOrderBook(symbol: string, depth?: number): Promise<WithRaw<UnifiedOrderBook, any>> {
    const rawMock = {
      symbol_id: 10,
      block_height: 123456,
      bids: [["20000", "1.5"], ["19999", "2.0"]],
      asks: [["20001", "1.1"], ["20002", "3.0"]]
    };

    // 3. Process via pipeline
    const pipeline = createUnifiedSchema(
      LighterBookSchema,
      (input) => ({
        symbol: symbol,
        timestamp: Date.now(), // approximates as Lighter might not give generic timestamp in snapshot
        bids: input.bids.map(([p, s]) => ({ price: p, size: s })),
        asks: input.asks.map(([p, s]) => ({ price: p, size: s }))
      })
    );

    return v.parse(pipeline, rawMock);
  }

  async fetchTicker(symbol: string): Promise<WithRaw<UnifiedTicker, any>> {
     throw new Error("Not implemented");
  }

  // Helper methods
}
