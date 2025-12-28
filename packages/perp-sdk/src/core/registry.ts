import type {
  IExchange,
  MarketMetadata,
  UnifiedTicker,
  WithRaw,
} from "./types";

/** Base config interface for exchange adapters */
export interface ExchangeConfig {
  httpUrl?: string;
  wsUrl?: string;
}

type AdapterConstructor = new (config: ExchangeConfig) => IExchange;

/** Market metadata extended with exchange ID */
export interface MarketMetadataWithExchange
  extends Omit<MarketMetadata, "raw"> {
  exchange: string;
}

export class DexAggregator {
  public exchanges = new Map<string, IExchange>();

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
      Array.from(this.exchanges.values()).map((ex) => ex.connect()),
    );
    console.log(
      `[DexAggregator] Connected to ${this.exchanges.size} exchanges.`,
    );
  }

  getExchange(id: string): IExchange | undefined {
    return this.exchanges.get(id);
  }

  getAllMarkets(): MarketMetadataWithExchange[] {
    const all: MarketMetadataWithExchange[] = [];
    this.exchanges.forEach((ex) => {
      ex.markets.forEach((m) => {
        const { raw: _raw, ...rest } = m;
        all.push({ ...rest, exchange: ex.id });
      });
    });
    return all;
  }

  /**
   * Subscribe to a ticker on all supported exchanges.
   * @param symbol Unified Symbol (e.g. "BTC-USD")
   * @param callback Function called on update
   */
  async subscribe(
    symbol: string,
    callback: (
      ticker: WithRaw<UnifiedTicker, unknown> & { exchange: string },
    ) => void,
  ) {
    const promises: Promise<void>[] = [];

    this.exchanges.forEach((ex) => {
      const hasMarket =
        ex.markets.has(symbol) ||
        Array.from(ex.markets.values()).some((m) => m.base === symbol);

      if (hasMarket) {
        const exchangeSymbol = ex.markets.has(symbol)
          ? symbol
          : Array.from(ex.markets.values()).find((m) => m.base === symbol)
              ?.symbol;

        if (exchangeSymbol) {
          console.log(
            `[DexAggregator] Subscribing to ${exchangeSymbol} on ${ex.id}`,
          );
          promises.push(
            ex.subscribeTicker(exchangeSymbol, (ticker) => {
              callback({ ...ticker, exchange: ex.id });
            }),
          );
        }
      }
    });

    if (promises.length === 0) {
      console.warn(`[DexAggregator] No exchanges found for symbol ${symbol}`);
    }

    await Promise.all(promises);
  }
}
