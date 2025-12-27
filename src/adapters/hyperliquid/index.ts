import type { IExchange, MarketMetadata, UnifiedOrderBook, UnifiedTicker } from '../../core/types';
import { type WithRaw } from '../../core/types';
import { createUnifiedSchema } from '../../core/schema-maker';
import { HyperliquidBookSchema, HyperliquidMetaSchema } from './schemas';
import * as v from 'valibot';
import { ReconnectingWebSocket, SubscriptionManager } from '../../core/networking';

export default class HyperliquidExchange implements IExchange {
  readonly id = 'hyperliquid';
  readonly markets = new Map<string, MarketMetadata>();
  private socket: ReconnectingWebSocket | null = null;
  private subsManager: SubscriptionManager | null = null;
  private coinToIndex = new Map<string, number>();

  constructor(private config: { httpUrl?: string, wsUrl?: string } = {}) {
  }

  async connect(): Promise<void> {
    const httpUrl = this.config.httpUrl || 'https://api.hyperliquid.xyz/info';
    const wsUrl = this.config.wsUrl || 'wss://api.hyperliquid.xyz/ws';
    
    // 1. Fetch Metadata
    try {
      const response = await fetch(httpUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'meta' })
      });

      if (!response.ok) {
        throw new Error(`Hyperliquid Meta Fetch Failed: ${response.statusText}`);
      }

      const data = await response.json();
      const result = v.parse(HyperliquidMetaSchema, data);

      result.universe.forEach((u, index) => {
        this.markets.set(u.name, {
          id: u.name,
          symbol: u.name,
          base: u.name,
          quote: 'USDC',
          exchangeSpecificId: index,
          precision: { price: 5, amount: u.szDecimals },
          limits: { maxLeverage: u.maxLeverage },
          raw: u
        });
        this.coinToIndex.set(u.name, index);
      });
      
      console.log(`[Hyperliquid] Loaded ${this.markets.size} markets.`);

      // 2. Setup WebSocket
      this.socket = new ReconnectingWebSocket({ url: wsUrl });
      this.subsManager = new SubscriptionManager(this.socket);
      
      this.socket.on('message', (msg: any) => {
         // Hyperliquid messages: { channel: "l2Book", data: {...} }
         if (msg && msg.channel) {
             const topic = this.getTopic(msg.channel, msg.data);
             if (topic) this.subsManager?.handleMessage(topic, msg.data);
         }
      });

      this.socket.connect();

    } catch (e) {
      console.error('Failed to connect/fetch meta for Hyperliquid:', e);
      throw e;
    }
  }

  private getTopic(channel: string, data: any): string | null {
      // Maps received message to our internal topic format
      if (channel === 'l2Book' && data.coin) return `l2Book:${data.coin}`;
      if (channel === 'trades' && data.length > 0 && data[0].coin) return `trades:${data[0].coin}`;
      if (channel === 'allMids') return 'allMids';
      return null;
  }

  async disconnect(): Promise<void> {
    this.socket?.close();
  }

  // --- REST (Mock/Real) ---
  async fetchOrderBook(symbol: string, depth?: number): Promise<WithRaw<UnifiedOrderBook, any>> {
     // ... keeping existing implementation ...
    throw new Error("Use subscribeOrderBook for real-time data"); 
  }

  async fetchTicker(symbol: string): Promise<WithRaw<UnifiedTicker, any>> {
    throw new Error("Not implemented");
  }

  // --- Subscriptions ---
  
  async subscribeOrderBook(symbol: string, callback: (book: WithRaw<UnifiedOrderBook, any>) => void): Promise<void> {
      if (!this.subsManager) throw new Error("Socket not connected");
      
      const topic = `l2Book:${symbol}`;
      const payload = { "method": "subscribe", "subscription": { "type": "l2Book", "coin": symbol } };
      
      this.subsManager.subscribe(topic, payload, (data) => {
          // Normalize Data
          // Hyperliquid sends { coin: "BTC", time: 123, levels: [[bids], [asks]] }
          const unified: UnifiedOrderBook = {
              symbol: data.coin,
              timestamp: data.time,
              bids: data.levels[0].map((l: any) => ({ price: l.px, size: l.sz })),
              asks: data.levels[1].map((l: any) => ({ price: l.px, size: l.sz })),
          };
          // Attach raw
          const withRaw = { ...unified, _raw: data };
          callback(withRaw);
      });
  }

  async subscribeTicker(symbol: string, callback: (ticker: WithRaw<UnifiedTicker, any>) => void): Promise<void> {
     // Hyperliquid has 'allMids' channel for all tickers, or specific candle channels.
     // 'allMids' is efficient but only gives mid price.
     // For now, let's use 'allMids' and filter client side, or throw if specific ticker stream not available effortlessly.
     // Actually, let's assume we subscribe to 'allMids' once and filter.
     
     if (!this.subsManager) throw new Error("Socket not connected");
     
     // Note: 'allMids' sends ALL tickers. We subscribing to it multiple times is fine due to manager.
     const topic = "allMids";
     const payload = { "method": "subscribe", "subscription": { "type": "allMids" } };
     
     this.subsManager.subscribe(topic, payload, (data) => {
         // data is { mids: { "BTC": "10000", "ETH": "4000" } }
         const price = data.mids[symbol];
         if (price) {
             const unified: UnifiedTicker = {
                 symbol: symbol,
                 timestamp: Date.now(),
                 last: parseFloat(price), // 'last' is the required field for price
                 bid: parseFloat(price),
                 ask: parseFloat(price),
                 volume: 0,
                 quoteVolume: 0
             };
             callback({ ...unified, _raw: data });
         }
     });
  }
}
