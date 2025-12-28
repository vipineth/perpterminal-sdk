import { ReconnectingWebSocket, SubscriptionManager } from "@/core/networking";
import type {
  IExchange,
  MarketMetadata,
  UnifiedOrderBook,
  UnifiedTicker,
  WithRaw,
} from "@/core/types";
import * as C from "./constants";
import type * as T from "./types";

export default class LighterExchange implements IExchange {
  readonly id = "lighter";
  readonly markets = new Map<string, MarketMetadata>();

  get isConnected(): boolean {
    return this.socket?.readyState === 1;
  }

  private socket: ReconnectingWebSocket | null = null;
  private subsManager: SubscriptionManager | null = null;
  private marketIdToSymbol = new Map<number, string>();

  private readonly httpUrl: string;
  private readonly wsUrl: string;

  constructor(private config: { httpUrl?: string; wsUrl?: string } = {}) {
    this.httpUrl = config.httpUrl || C.MAINNET_HTTP_URL;
    this.wsUrl = config.wsUrl || C.MAINNET_WS_URL;
  }

  // ============================================================
  // Core / Helpers
  // ============================================================

  private async get<Response>(
    endpoint: string,
    params?: Record<string, string | number | boolean | undefined>,
  ): Promise<Response> {
    const url = new URL(`${this.httpUrl}${endpoint}`);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      });
    }

    const response = await fetch(url.toString());
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Lighter API Error: ${response.statusText} - ${text}`);
    }

    return (await response.json()) as Response;
  }

  private async post<Response>(
    endpoint: string,
    body: unknown,
    authorization?: string,
  ): Promise<Response> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (authorization) {
      headers.Authorization = authorization;
    }

    const response = await fetch(`${this.httpUrl}${endpoint}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Lighter API Error: ${response.statusText} - ${text}`);
    }

    return (await response.json()) as Response;
  }

  // ============================================================
  // Status API
  // ============================================================

  async getStatus(): Promise<T.StatusResponse> {
    return this.get<T.StatusResponse>("/");
  }

  // ============================================================
  // Account API
  // ============================================================

  async getAccount(
    by: T.QueryBy,
    value: string,
  ): Promise<T.DetailedAccountsResponse> {
    return this.get<T.DetailedAccountsResponse>("/api/v1/account", {
      by,
      value,
    });
  }

  async getAccountByIndex(
    index: T.AccountIndex,
  ): Promise<T.DetailedAccountsResponse> {
    return this.getAccount("index", String(index));
  }

  async getAccountByL1Address(
    address: T.L1Address,
  ): Promise<T.DetailedAccountsResponse> {
    return this.getAccount("l1_address", address);
  }

  async getAccountsByL1Address(
    l1Address: T.L1Address,
  ): Promise<T.SubAccountsResponse> {
    return this.get<T.SubAccountsResponse>("/api/v1/accountsByL1Address", {
      l1_address: l1Address,
    });
  }

  async getAccountLimits(
    accountIndex: T.AccountIndex,
    auth?: string,
  ): Promise<T.AccountLimitsResponse> {
    return this.get<T.AccountLimitsResponse>("/api/v1/accountLimits", {
      account_index: accountIndex,
      auth,
    });
  }

  async getAccountMetadata(
    by: T.QueryBy,
    value: string,
    auth?: string,
  ): Promise<T.AccountMetadatasResponse> {
    return this.get<T.AccountMetadatasResponse>("/api/v1/accountMetadata", {
      by,
      value,
      auth,
    });
  }

  async getAccountPnL(
    accountIndex: T.AccountIndex,
    resolution: T.Resolution,
    startTimestamp: T.Timestamp,
    endTimestamp: T.Timestamp,
    countBack: number,
    auth?: string,
  ): Promise<T.AccountPnLResponse> {
    return this.get<T.AccountPnLResponse>("/api/v1/pnl", {
      by: "index",
      value: String(accountIndex),
      resolution,
      start_timestamp: startTimestamp,
      end_timestamp: endTimestamp,
      count_back: countBack,
      auth,
    });
  }

  async getL1Metadata(l1Address?: T.L1Address): Promise<T.L1MetadataResponse> {
    return this.get<T.L1MetadataResponse>("/api/v1/l1Metadata", {
      l1_address: l1Address,
    });
  }

  async getLiquidations(
    accountIndex: T.AccountIndex,
    auth?: string,
  ): Promise<T.LiquidationInfosResponse> {
    return this.get<T.LiquidationInfosResponse>("/api/v1/liquidations", {
      account_index: accountIndex,
      auth,
    });
  }

  async getPositionFunding(
    accountIndex: T.AccountIndex,
    side?: "long" | "short" | "all",
    auth?: string,
  ): Promise<T.PositionFundingsResponse> {
    return this.get<T.PositionFundingsResponse>("/api/v1/positionFunding", {
      account_index: accountIndex,
      side,
      auth,
    });
  }

  async changeAccountTier(
    accountIndex: T.AccountIndex,
    newTier: string,
    authorization: string,
  ): Promise<T.ChangeAccountTierResponse> {
    return this.post<T.ChangeAccountTierResponse>(
      "/api/v1/changeAccountTier",
      { account_index: accountIndex, new_tier: newTier },
      authorization,
    );
  }

  // ============================================================
  // Order API
  // ============================================================

  async getAccountActiveOrders(
    accountIndex: T.AccountIndex,
    marketId: T.MarketId,
    auth?: string,
  ): Promise<T.OrdersResponse> {
    return this.get<T.OrdersResponse>("/api/v1/accountActiveOrders", {
      account_index: accountIndex,
      market_id: marketId,
      auth,
    });
  }

  async getAccountInactiveOrders(
    accountIndex: T.AccountIndex,
    limit: number,
    marketId?: T.MarketId,
    auth?: string,
    cursor?: string,
  ): Promise<T.OrdersResponse> {
    return this.get<T.OrdersResponse>("/api/v1/accountInactiveOrders", {
      account_index: accountIndex,
      market_id: marketId,
      limit,
      auth,
      cursor,
    });
  }

  // ============================================================
  // Market / OrderBook API
  // ============================================================

  async getOrderBooks(): Promise<T.OrderBooksResponse> {
    return this.get<T.OrderBooksResponse>("/api/v1/orderBooks");
  }

  async getOrderBookDetails(
    marketId?: T.MarketId,
    type?: T.MarketType,
  ): Promise<T.OrderBookDetailsResponse> {
    return this.get<T.OrderBookDetailsResponse>("/api/v1/orderBookDetails", {
      market_id: marketId,
      type,
    });
  }

  async getOrderBookOrders(
    marketId: T.MarketId,
    side?: T.OrderSide,
  ): Promise<T.OrderBookOrdersResponse> {
    return this.get<T.OrderBookOrdersResponse>("/api/v1/orderBookOrders", {
      market_id: marketId,
      side,
    });
  }

  async getAssetDetails(assetId?: number): Promise<T.AssetDetailsResponse> {
    return this.get<T.AssetDetailsResponse>("/api/v1/assetDetails", {
      asset_id: assetId,
    });
  }

  async getExchangeStats(): Promise<T.ExchangeStatsResponse> {
    return this.get<T.ExchangeStatsResponse>("/api/v1/exchangeStats");
  }

  // ============================================================
  // Trade API
  // ============================================================

  async getRecentTrades(
    marketId: T.MarketId,
    limit?: number,
  ): Promise<T.TradesResponse> {
    return this.get<T.TradesResponse>("/api/v1/recentTrades", {
      market_id: marketId,
      limit,
    });
  }

  async getTrades(
    marketId: T.MarketId,
    options?: {
      sortBy?: "block_height" | "timestamp" | "trade_id";
      order?: T.SortOrder;
      startTimestamp?: T.Timestamp;
      endTimestamp?: T.Timestamp;
      limit?: number;
    },
  ): Promise<T.TradesResponse> {
    return this.get<T.TradesResponse>("/api/v1/trades", {
      market_id: marketId,
      sort_by: options?.sortBy,
      order: options?.order,
      start_timestamp: options?.startTimestamp,
      end_timestamp: options?.endTimestamp,
      limit: options?.limit,
    });
  }

  // ============================================================
  // Candlestick API
  // ============================================================

  async getCandlesticks(
    marketId: T.MarketId,
    resolution: T.Resolution,
    startTimestamp: T.Timestamp,
    endTimestamp: T.Timestamp,
    countBack: number,
    setTimestampToEnd?: boolean,
  ): Promise<T.CandlesticksResponse> {
    return this.get<T.CandlesticksResponse>("/api/v1/candlesticks", {
      market_id: marketId,
      resolution,
      start_timestamp: startTimestamp,
      end_timestamp: endTimestamp,
      count_back: countBack,
      set_timestamp_to_end: setTimestampToEnd,
    });
  }

  async getCandles(
    marketId: T.MarketId,
    resolution: T.Resolution,
    options?: {
      startTimestamp?: T.Timestamp;
      endTimestamp?: T.Timestamp;
      countBack?: number;
      setTimestampToEnd?: boolean;
    },
  ): Promise<T.CandlesticksResponse> {
    return this.get<T.CandlesticksResponse>("/api/v1/candles", {
      market_id: marketId,
      resolution,
      start_timestamp: options?.startTimestamp,
      end_timestamp: options?.endTimestamp,
      count_back: options?.countBack,
      set_timestamp_to_end: options?.setTimestampToEnd,
    });
  }

  // ============================================================
  // Funding API
  // ============================================================

  async getFundingRates(
    marketId?: T.MarketId,
  ): Promise<T.FundingRatesResponse> {
    return this.get<T.FundingRatesResponse>("/api/v1/funding-rates", {
      market_id: marketId,
    });
  }

  async getFundings(
    marketId: T.MarketId,
    startTimestamp: T.Timestamp,
    endTimestamp: T.Timestamp,
    countBack: number,
    resolution?: T.Resolution,
  ): Promise<T.FundingsResponse> {
    return this.get<T.FundingsResponse>("/api/v1/fundings", {
      market_id: marketId,
      resolution,
      start_timestamp: startTimestamp,
      end_timestamp: endTimestamp,
      count_back: countBack,
    });
  }

  // ============================================================
  // Transaction API
  // ============================================================

  async getTransaction(by: T.TxQueryBy, value: string): Promise<T.Transaction> {
    const response = await this.get<{ tx: T.Transaction }>("/api/v1/tx", {
      by,
      value,
    });
    return response.tx;
  }

  async getTransactions(txHashes: string[]): Promise<T.TxsResponse> {
    return this.get<T.TxsResponse>("/api/v1/txs", {
      tx_hashes: txHashes.join(","),
    });
  }

  async getAccountTransactions(
    accountIndex: T.AccountIndex,
    limit: number,
    types?: number[],
    auth?: string,
  ): Promise<T.TxsResponse> {
    return this.get<T.TxsResponse>("/api/v1/accountTxs", {
      by: "account_index",
      value: String(accountIndex),
      limit,
      types: types?.join(","),
      auth,
    });
  }

  async getTxFromL1TxHash(l1TxHash: string): Promise<T.Transaction> {
    const response = await this.get<{ tx: T.Transaction }>(
      "/api/v1/txFromL1TxHash",
      {
        l1_tx_hash: l1TxHash,
      },
    );
    return response.tx;
  }

  async sendTx(
    tx: unknown,
    waitForConfirmation?: boolean,
    authorization?: string,
  ): Promise<T.SendTxResponse> {
    return this.post<T.SendTxResponse>(
      "/api/v1/sendTx",
      { tx, wait_for_confirmation: waitForConfirmation },
      authorization,
    );
  }

  async sendTxBatch(
    txs: unknown[],
    authorization?: string,
  ): Promise<T.SendTxBatchResponse> {
    return this.post<T.SendTxBatchResponse>(
      "/api/v1/sendTxBatch",
      { txs },
      authorization,
    );
  }

  // ============================================================
  // Block API
  // ============================================================

  async getBlock(by: T.BlockQueryBy, value: string): Promise<T.BlocksResponse> {
    return this.get<T.BlocksResponse>("/api/v1/block", { by, value });
  }

  async getBlocks(
    limit: number,
    index?: number,
    sort?: T.SortOrder,
  ): Promise<T.BlocksResponse> {
    return this.get<T.BlocksResponse>("/api/v1/blocks", {
      limit,
      index,
      sort,
    });
  }

  async getBlockTransactions(
    by: "block_height" | "block_commitment",
    value: string,
  ): Promise<T.TxsResponse> {
    return this.get<T.TxsResponse>("/api/v1/blockTxs", { by, value });
  }

  // ============================================================
  // Deposit / Withdrawal / Transfer History
  // ============================================================

  async getDepositHistory(
    accountIndex: T.AccountIndex,
    status?: T.DepositStatus,
    auth?: string,
  ): Promise<T.DepositHistoryResponse> {
    return this.get<T.DepositHistoryResponse>("/api/v1/deposit/history", {
      account_index: accountIndex,
      status,
      auth,
    });
  }

  async getWithdrawHistory(
    accountIndex: T.AccountIndex,
    status?: T.DepositStatus,
    auth?: string,
  ): Promise<T.WithdrawHistoryResponse> {
    return this.get<T.WithdrawHistoryResponse>("/api/v1/withdraw/history", {
      account_index: accountIndex,
      status,
      auth,
    });
  }

  async getTransferHistory(
    accountIndex: T.AccountIndex,
    auth?: string,
  ): Promise<T.TransferHistoryResponse> {
    return this.get<T.TransferHistoryResponse>("/api/v1/transfer/history", {
      account_index: accountIndex,
      auth,
    });
  }

  async getTransferFeeInfo(
    accountIndex: T.AccountIndex,
    toAccountIndex?: T.AccountIndex,
    auth?: string,
  ): Promise<T.TransferFeeInfoResponse> {
    return this.get<T.TransferFeeInfoResponse>("/api/v1/transferFeeInfo", {
      account_index: accountIndex,
      to_account_index: toAccountIndex,
      auth,
    });
  }

  async getWithdrawalDelay(): Promise<T.WithdrawalDelayResponse> {
    return this.get<T.WithdrawalDelayResponse>("/api/v1/withdrawalDelay");
  }

  // ============================================================
  // API Keys / Tokens
  // ============================================================

  async getApiKeys(
    accountIndex: T.AccountIndex,
  ): Promise<T.AccountApiKeysResponse> {
    return this.get<T.AccountApiKeysResponse>("/api/v1/apikeys", {
      account_index: accountIndex,
    });
  }

  async getNextNonce(
    accountIndex: T.AccountIndex,
  ): Promise<T.NextNonceResponse> {
    return this.get<T.NextNonceResponse>("/api/v1/nextNonce", {
      account_index: accountIndex,
    });
  }

  async createToken(
    accountIndex: T.AccountIndex,
    expiry: T.Timestamp,
    authorization: string,
    subAccountAccess?: boolean,
    scopes?: string[],
  ): Promise<T.CreateTokenResponse> {
    return this.post<T.CreateTokenResponse>(
      "/api/v1/tokens/create",
      {
        account_index: accountIndex,
        expiry,
        sub_account_access: subAccountAccess,
        scopes,
      },
      authorization,
    );
  }

  async getTokens(
    accountIndex: T.AccountIndex,
    authorization: string,
  ): Promise<T.TokensResponse> {
    return this.get<T.TokensResponse>("/api/v1/tokens", {
      account_index: accountIndex,
    });
  }

  async revokeToken(
    accountIndex: T.AccountIndex,
    token: string,
    authorization: string,
  ): Promise<{ success: boolean }> {
    return this.post<{ success: boolean }>(
      "/api/v1/tokens/revoke",
      { account_index: accountIndex, token },
      authorization,
    );
  }

  // ============================================================
  // Bridge API
  // ============================================================

  async getBridges(l1Address: T.L1Address): Promise<T.BridgesResponse> {
    return this.get<T.BridgesResponse>("/api/v1/bridges", {
      l1_address: l1Address,
    });
  }

  async getIsNextBridgeFast(
    l1Address: T.L1Address,
  ): Promise<T.IsNextBridgeFastResponse> {
    return this.get<T.IsNextBridgeFastResponse>(
      "/api/v1/bridges/isNextBridgeFast",
      {
        l1_address: l1Address,
      },
    );
  }

  async getFastBridgeInfo(): Promise<T.FastBridgeInfoResponse> {
    return this.get<T.FastBridgeInfoResponse>("/api/v1/fastbridge/info");
  }

  // ============================================================
  // Referral API
  // ============================================================

  async getReferralPoints(
    accountIndex: T.AccountIndex,
    auth?: string,
  ): Promise<T.ReferralPointsResponse> {
    return this.get<T.ReferralPointsResponse>("/api/v1/referral/points", {
      account_index: accountIndex,
      auth,
    });
  }

  async useReferralCode(
    accountIndex: T.AccountIndex,
    referralCode: string,
    authorization: string,
  ): Promise<T.UseReferralResponse> {
    return this.post<T.UseReferralResponse>(
      "/api/v1/referral/use",
      { account_index: accountIndex, referral_code: referralCode },
      authorization,
    );
  }

  // ============================================================
  // Announcements
  // ============================================================

  async getAnnouncements(): Promise<T.AnnouncementsResponse> {
    return this.get<T.AnnouncementsResponse>("/api/v1/announcement");
  }

  // ============================================================
  // Notifications
  // ============================================================

  async ackNotification(
    accountIndex: T.AccountIndex,
    notifId: string,
    auth?: string,
  ): Promise<T.AckNotificationResponse> {
    return this.post<T.AckNotificationResponse>("/api/v1/notification/ack", {
      account_index: accountIndex,
      notif_id: notifId,
      auth,
    });
  }

  // ============================================================
  // Public Pools
  // ============================================================

  async getPublicPoolsMetadata(
    type?: "all" | "user" | "protocol",
    accountIndex?: T.AccountIndex,
  ): Promise<T.PublicPoolsMetadataResponse> {
    return this.get<T.PublicPoolsMetadataResponse>(
      "/api/v1/publicPoolsMetadata",
      {
        type,
        account_index: accountIndex,
      },
    );
  }

  // ============================================================
  // Export
  // ============================================================

  async exportData(
    accountIndex: T.AccountIndex,
    type: T.ExportType,
    auth?: string,
  ): Promise<T.ExportDataResponse> {
    return this.get<T.ExportDataResponse>("/api/v1/export", {
      account_index: accountIndex,
      type,
      auth,
    });
  }

  // ============================================================
  // IExchange Implementation - Connection
  // ============================================================

  async connect(): Promise<void> {
    try {
      const result = await this.getOrderBooks();

      result.order_books.forEach((ob) => {
        // Get additional details for this market
        const symbol = `MARKET-${ob.market_id}`;
        this.markets.set(symbol, {
          id: symbol,
          symbol,
          base: symbol.split("-")[0] || "UNK",
          quote: "USD",
          exchangeSpecificId: ob.market_id,
          precision: { price: 2, amount: 4 },
          raw: ob,
        });
        this.marketIdToSymbol.set(ob.market_id, symbol);
      });

      // Get full market details
      const details = await this.getOrderBookDetails();
      details.order_book_details?.forEach((d) => {
        this.markets.set(d.symbol, {
          id: d.symbol,
          symbol: d.symbol,
          base: d.symbol.split("-")[0] || "UNK",
          quote: d.symbol.split("-")[1] || "USD",
          exchangeSpecificId: d.market_id,
          precision: {
            price: d.price_decimals,
            amount: d.size_decimals,
          },
          limits: {
            maxLeverage: d.market_config?.max_leverage,
          },
          raw: d,
        });
        this.marketIdToSymbol.set(d.market_id, d.symbol);
      });

      console.log(`[Lighter] Loaded ${this.markets.size} markets.`);

      this.socket = new ReconnectingWebSocket(this.wsUrl);
      this.subsManager = new SubscriptionManager(this.socket);

      this.socket.addEventListener("message", (event) => {
        const msgEvent = event as MessageEvent;
        const rawMsg = JSON.parse(msgEvent.data as string);
        const msg = rawMsg as T.WsMessage;
        if (!msg || !("type" in msg)) return;

        if (msg.type === "ping") {
          this.socket?.send(JSON.stringify({ type: "pong" }));
          return;
        }

        // Handle order book messages
        if (
          msg.type === "subscribed/order_book" ||
          msg.type === "update/order_book"
        ) {
          const channel = (msg as T.WsOrderBookSnapshot | T.WsOrderBookUpdate)
            .channel;
          const marketId = parseInt(channel.split(":")[1] || "0", 10);
          const symbol = this.marketIdToSymbol.get(marketId);
          if (symbol) {
            this.subsManager?.handleMessage(`orderbook:${symbol}`, msg);
          }
        }

        // Handle account messages
        if (
          msg.type === "subscribed/account_all" ||
          msg.type === "update/account_all"
        ) {
          const channel = (msg as T.WsAccountSnapshot | T.WsAccountUpdate)
            .channel;
          const accountIndex = parseInt(channel.split(":")[1] || "0", 10);
          this.subsManager?.handleMessage(`account:${accountIndex}`, msg);
        }
      });
      // this.socket.connect(); // Auto-connects
    } catch (e) {
      console.error("Failed to connect/fetch meta for Lighter:", e);
      throw e;
    }
  }

  async disconnect(): Promise<void> {
    this.socket?.close();
    this.socket = null;
    this.subsManager = null;
  }

  // ============================================================
  // IExchange Implementation - Unified API
  // ============================================================

  async fetchOrderBook(
    symbol: string,
    _depth?: number,
  ): Promise<WithRaw<UnifiedOrderBook, T.OrderBook>> {
    const market = this.markets.get(symbol);
    if (!market) throw new Error(`[Lighter] Unknown symbol: ${symbol}`);

    const marketId = market.exchangeSpecificId as number;
    const result = await this.getOrderBooks();
    const book = result.order_books.find((b) => b.market_id === marketId);

    if (!book) throw new Error(`[Lighter] OrderBook not found for ${symbol}`);

    return {
      symbol,
      timestamp: Date.now(),
      bids: book.bids.map((l) => ({ price: l.price, size: l.size })),
      asks: book.asks.map((l) => ({ price: l.price, size: l.size })),
      _raw: book,
    };
  }

  async fetchTicker(
    symbol: string,
  ): Promise<WithRaw<UnifiedTicker, T.OrderBookDetail>> {
    const market = this.markets.get(symbol);
    if (!market) throw new Error(`[Lighter] Unknown symbol: ${symbol}`);

    const marketId = market.exchangeSpecificId as number;
    const details = await this.getOrderBookDetails(marketId);
    const detail = details.order_book_details?.[0];

    if (!detail)
      throw new Error(`[Lighter] Market details not found for ${symbol}`);

    return {
      symbol,
      timestamp: Date.now(),
      last: detail.last_trade_price,
      bid: 0, // Not available directly
      ask: 0, // Not available directly
      volume: detail.daily_base_token_volume,
      quoteVolume: detail.daily_quote_token_volume,
      _raw: detail,
    };
  }

  // ============================================================
  // WebSocket Subscriptions
  // ============================================================

  async subscribeOrderBook(
    symbol: string,
    callback: (book: WithRaw<UnifiedOrderBook, T.WsOrderBook>) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const market = this.markets.get(symbol);
    if (!market) throw new Error(`[Lighter] Unknown symbol: ${symbol}`);

    const marketId = market.exchangeSpecificId as number;
    const topic = `orderbook:${symbol}`;
    const payload = {
      type: "subscribe",
      channel: `order_book/${marketId}`,
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      const msg = rawData as T.WsOrderBookSnapshot | T.WsOrderBookUpdate;
      const book = msg.order_book;
      callback({
        symbol,
        timestamp: Date.now(),
        bids: book.bids.map((l) => ({ price: l.price, size: l.size })),
        asks: book.asks.map((l) => ({ price: l.price, size: l.size })),
        _raw: book,
      });
    });
  }

  async subscribeTicker(
    symbol: string,
    callback: (ticker: WithRaw<UnifiedTicker, T.OrderBookDetail>) => void,
  ): Promise<void> {
    // Lighter doesn't have a direct ticker stream
    // We can poll or use orderbook updates
    console.warn(
      "[Lighter] No direct ticker stream. Use subscribeOrderBook instead.",
    );
  }

  async subscribeAccount(
    accountIndex: T.AccountIndex,
    callback: (account: T.WsAccountState) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `account:${accountIndex}`;
    const payload = {
      type: "subscribe",
      channel: `account_all/${accountIndex}`,
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      const msg = rawData as T.WsAccountSnapshot | T.WsAccountUpdate;
      callback(msg.account);
    });
  }
}
