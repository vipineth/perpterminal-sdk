import * as v from "valibot";
import { ReconnectingWebSocket, SubscriptionManager } from "@/core/networking";
import { createUnifiedSchema } from "@/core/schema-maker";
import type {
	IExchange,
	MarketMetadata,
	UnifiedOrderBook,
	UnifiedTicker,
	WithRaw,
} from "@/core/types";
import {
	LighterBookSchema,
	LighterMarketsResponseSchema,
	type LighterBook,
	type LighterOrderBookMessage,
	type LighterTradesMessage,
	type LighterWsMessage,
} from "./schemas";

export default class LighterExchange implements IExchange {
	readonly id = "lighter";
	readonly markets = new Map<string, MarketMetadata>();
	private socket: ReconnectingWebSocket | null = null;
	private subsManager: SubscriptionManager | null = null;
	private marketIdToSymbol = new Map<number, string>();

	constructor(private config: { httpUrl?: string; wsUrl?: string } = {}) {}

	async connect(): Promise<void> {
		const httpUrl =
			this.config.httpUrl || "https://mainnet.zklighter.elliot.ai";
		const wsUrl =
			this.config.wsUrl || "wss://mainnet.zklighter.elliot.ai/stream";

		try {
			const response = await fetch(`${httpUrl}/api/v1/orderBooks`);

			if (!response.ok) {
				throw new Error(`Lighter Fetch Markets Failed: ${response.statusText}`);
			}

			const data = await response.json();
			const result = v.parse(LighterMarketsResponseSchema, data);

			result.order_books.forEach((m) => {
				this.markets.set(m.symbol, {
					id: m.symbol,
					symbol: m.symbol,
					base: m.symbol.split("-")[0] || "UNK",
					quote: m.symbol.split("-")[1] || "UNK",
					exchangeSpecificId: m.market_id,
					precision: { price: 2, amount: 4 },
					raw: m,
				});
				this.marketIdToSymbol.set(m.market_id, m.symbol);
			});

			console.log(`[Lighter] Loaded ${this.markets.size} markets.`);

			this.socket = new ReconnectingWebSocket({ url: wsUrl });
			this.subsManager = new SubscriptionManager(this.socket);

			this.socket.on("message", (rawMsg: unknown) => {
				const msg = rawMsg as LighterWsMessage;
				if (!msg || !msg.market_id) return;

				const symbol = this.marketIdToSymbol.get(msg.market_id);
				if (!symbol) return;

				if (msg.type === "order_book_update" || msg.type === "snapshot") {
					try {
						const unified = this.normalizeOrderBook(msg, symbol);
						this.subsManager?.handleMessage(`orderbook:${symbol}`, unified);
					} catch (err) {
						console.error(
							`[Lighter] Failed to parse OB update for ${symbol}`,
							err,
						);
					}
				} else if (msg.type === "trades_update") {
					try {
						const unified = this.normalizeTicker(msg, symbol);
						this.subsManager?.handleMessage(`ticker:${symbol}`, unified);
					} catch (_err) {}
				}
			});

			this.socket.connect();
		} catch (e) {
			console.error("Failed to connect/fetch meta for Lighter:", e);
			throw e;
		}
	}

	async disconnect(): Promise<void> {
		this.socket?.close();
	}

	async fetchOrderBook(
		symbol: string,
		_depth?: number,
	): Promise<WithRaw<UnifiedOrderBook, LighterBook>> {
		const rawMock: LighterBook = {
			symbol_id: 10,
			block_height: 123456,
			bids: [
				["20000", "1.5"],
				["19999", "2.0"],
			],
			asks: [
				["20001", "1.1"],
				["20002", "3.0"],
			],
		};
		return this.normalizeOrderBook(rawMock, symbol);
	}

	async fetchTicker(
		symbol: string,
	): Promise<WithRaw<UnifiedTicker, Record<string, never>>> {
		return {
			_raw: {},
			symbol,
			timestamp: Date.now(),
			last: 0,
			bid: 0,
			ask: 0,
			volume: 0,
			quoteVolume: 0,
		};
	}

	async subscribeTicker(
		symbol: string,
		callback: (ticker: WithRaw<UnifiedTicker, LighterTradesMessage>) => void,
	): Promise<void> {
		const market = this.markets.get(symbol);
		if (!market) throw new Error(`[Lighter] Unknown symbol: ${symbol}`);

		const topic = `ticker:${symbol}`;
		const payload = {
			type: "subscribe",
			channel: "trades",
			market_id: market.exchangeSpecificId,
		};

		this.subsManager?.subscribe(topic, payload, (rawData: unknown) => {
			callback(rawData as WithRaw<UnifiedTicker, LighterTradesMessage>);
		});
	}

	async subscribeOrderBook(
		symbol: string,
		callback: (
			book: WithRaw<UnifiedOrderBook, LighterOrderBookMessage>,
		) => void,
	): Promise<void> {
		const market = this.markets.get(symbol);
		if (!market) throw new Error(`[Lighter] Unknown symbol: ${symbol}`);

		const topic = `orderbook:${symbol}`;
		const payload = {
			type: "subscribe",
			channel: "orderbook",
			market_id: market.exchangeSpecificId,
		};

		this.subsManager?.subscribe(topic, payload, (rawData: unknown) => {
			callback(rawData as WithRaw<UnifiedOrderBook, LighterOrderBookMessage>);
		});
	}

	private normalizeOrderBook(
		raw: LighterBook | LighterOrderBookMessage,
		symbol: string,
	): WithRaw<UnifiedOrderBook, LighterBook> {
		const pipeline = createUnifiedSchema(LighterBookSchema, (input) => ({
			symbol: symbol,
			timestamp: Date.now(),
			bids: input.bids.map(([p, s]) => ({ price: p, size: s })),
			asks: input.asks.map(([p, s]) => ({ price: p, size: s })),
		}));
		return v.parse(pipeline, raw);
	}

	private normalizeTicker(
		raw: LighterTradesMessage,
		symbol: string,
	): WithRaw<UnifiedTicker, LighterTradesMessage> {
		return {
			_raw: raw,
			symbol,
			timestamp: Date.now(),
			last: parseFloat(raw.price || "0"),
			bid: 0,
			ask: 0,
			volume: 0,
			quoteVolume: 0,
		};
	}
}
