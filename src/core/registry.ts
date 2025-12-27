import type { IExchange, MarketMetadata } from './types';

type AdapterConstructor = new (config: any) => IExchange;

export class DexAggregator {
  // Active instantiated exchanges
  public exchanges = new Map<string, IExchange>();

  constructor() {}

  /**
   * Register an exchange adapter instance.
   * @param adapter The initialized adapter instance
   */
  register(adapter: IExchange) {
    this.exchanges.set(adapter.id, adapter);
    console.log(`[DexAggregator] Registered ${adapter.id}`);
  }

  /**
   * Connect to all registered exchanges.
   */
  async connect() {
    await Promise.all(
      Array.from(this.exchanges.values()).map(ex => ex.connect())
    );
    console.log(`[DexAggregator] Connected to ${this.exchanges.size} exchanges.`);
  }

  getExchange(id: string): IExchange | undefined {
    return this.exchanges.get(id);
  }

  getAllMarkets(): MarketMetadata[] {
    const all: MarketMetadata[] = [];
    this.exchanges.forEach(ex => {
      ex.markets.forEach(m => {
        // Enrich metadata with exchangeId for easier filtering/debugging
        all.push({ ...m, raw: undefined, exchange: ex.id } as any); 
      });
    });
    return all;
  }

  /**
   * Subscribe to a ticker on all supported exchanges.
   * @param symbol Unified Symbol (e.g. "BTC-USD")
   * @param callback Function called on update
   */
  async subscribe(symbol: string, callback: (ticker: any) => void) {
     const promises: Promise<void>[] = [];

     this.exchanges.forEach(ex => {
         // Check if exchange supports this symbol
         // Simple check: does market map have it?
         // Note: Users might pass "BTC" but exchanges use "BTC-USD".
         // The aggregator ideally should have a "Symbol Mapper" or "Universe".
         // For now, we iterate and check if the exchange has a market with this symbol alias.
         
         const hasMarket = ex.markets.has(symbol) || Array.from(ex.markets.values()).some(m => m.base === symbol);

         if (hasMarket) {
             const exchangeSymbol = ex.markets.has(symbol) ? symbol : Array.from(ex.markets.values()).find(m => m.base === symbol)?.symbol;
             
             if (exchangeSymbol) {
                console.log(`[DexAggregator] Subscribing to ${exchangeSymbol} on ${ex.id}`);
                promises.push(ex.subscribeTicker(exchangeSymbol, (ticker) => {
                    // Enrich with exchangeId just in case
                    callback({ ...ticker, exchange: ex.id });
                }));
             }
         }
     });

     if (promises.length === 0) {
         console.warn(`[DexAggregator] No exchanges found for symbol ${symbol}`);
     }
     
     await Promise.all(promises);
  }
}

