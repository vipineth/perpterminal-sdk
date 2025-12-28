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

export default class HyperliquidExchange implements IExchange {
  readonly id = "hyperliquid";
  readonly markets = new Map<string, MarketMetadata>();

  get isConnected(): boolean {
    return this.socket?.readyState === 1;
  }

  private socket: ReconnectingWebSocket | null = null;
  private subsManager: SubscriptionManager | null = null;
  private coinToIndex = new Map<string, number>();

  private readonly infoUrl: string;
  private readonly exchangeUrl: string;
  private readonly wsUrl: string;

  constructor(
    private config: {
      httpUrl?: string;
      wsUrl?: string;
      testnet?: boolean;
    } = {},
  ) {
    const baseUrl = config.testnet ? C.TESTNET_HTTP_URL : C.MAINNET_HTTP_URL;
    this.infoUrl = config.httpUrl || `${baseUrl}${C.INFO_ENDPOINT}`;
    this.exchangeUrl = `${baseUrl}${C.EXCHANGE_ENDPOINT}`;
    this.wsUrl =
      config.wsUrl || (config.testnet ? C.TESTNET_WS_URL : C.MAINNET_WS_URL);
  }

  // ============================================================
  // Core / Helpers
  // ============================================================

  private async infoRequest<Response>(
    payload: T.InfoRequest,
  ): Promise<Response> {
    const response = await fetch(this.infoUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Hyperliquid Info API Error: ${response.statusText} - ${text}`,
      );
    }

    return (await response.json()) as Response;
  }

  private async exchangeRequest<Response>(
    payload: T.ExchangeRequest,
  ): Promise<Response> {
    const response = await fetch(this.exchangeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Hyperliquid Exchange API Error: ${response.statusText} - ${text}`,
      );
    }

    return (await response.json()) as Response;
  }

  // ============================================================
  // Info API - Meta / Market Structure
  // ============================================================

  async getMeta(dex?: string): Promise<T.MetaResponse> {
    return this.infoRequest<T.MetaResponse>({ type: "meta", dex });
  }

  async getSpotMeta(): Promise<T.SpotMetaResponse> {
    return this.infoRequest<T.SpotMetaResponse>({ type: "spotMeta" });
  }

  async getMetaAndAssetCtxs(): Promise<T.MetaAndAssetCtxsResponse> {
    return this.infoRequest<T.MetaAndAssetCtxsResponse>({
      type: "metaAndAssetCtxs",
    });
  }

  async getSpotMetaAndAssetCtxs(): Promise<T.SpotMetaAndAssetCtxsResponse> {
    return this.infoRequest<T.SpotMetaAndAssetCtxsResponse>({
      type: "spotMetaAndAssetCtxs",
    });
  }

  async getAllMids(dex?: string): Promise<T.AllMidsResponse> {
    return this.infoRequest<T.AllMidsResponse>({ type: "allMids", dex });
  }

  async getPerpDexs(): Promise<T.PerpDexsResponse> {
    return this.infoRequest<T.PerpDexsResponse>({ type: "perpDexs" });
  }

  // ============================================================
  // Info API - Market Data
  // ============================================================

  async getL2Book(
    coin: T.Coin,
    nSigFigs?: number,
    mantissa?: number,
  ): Promise<T.L2BookResponse> {
    return this.infoRequest<T.L2BookResponse>({
      type: "l2Book",
      coin,
      nSigFigs,
      mantissa,
    });
  }

  async getCandleSnapshot(
    coin: T.Coin,
    interval: T.CandleInterval,
    startTime: T.Time,
    endTime: T.Time,
  ): Promise<T.Candle[]> {
    return this.infoRequest<T.Candle[]>({
      type: "candleSnapshot",
      req: { coin, interval, startTime, endTime },
    });
  }

  // ============================================================
  // Info API - User Account
  // ============================================================

  async getClearinghouseState(
    user: T.Address,
  ): Promise<T.ClearinghouseStateResponse> {
    return this.infoRequest<T.ClearinghouseStateResponse>({
      type: "clearinghouseState",
      user,
    });
  }

  async getSpotClearinghouseState(
    user: T.Address,
  ): Promise<T.SpotClearinghouseStateResponse> {
    return this.infoRequest<T.SpotClearinghouseStateResponse>({
      type: "spotClearinghouseState",
      user,
    });
  }

  async getOpenOrders(user: T.Address, dex?: string): Promise<T.OpenOrder[]> {
    return this.infoRequest<T.OpenOrder[]>({ type: "openOrders", user, dex });
  }

  async getFrontendOpenOrders(
    user: T.Address,
    dex?: string,
  ): Promise<T.FrontendOpenOrder[]> {
    return this.infoRequest<T.FrontendOpenOrder[]>({
      type: "frontendOpenOrders",
      user,
      dex,
    });
  }

  async getUserFills(
    user: T.Address,
    aggregateByTime?: boolean,
  ): Promise<T.Fill[]> {
    return this.infoRequest<T.Fill[]>({
      type: "userFills",
      user,
      aggregateByTime,
    });
  }

  async getUserFillsByTime(
    user: T.Address,
    startTime: T.Time,
    endTime?: T.Time,
    aggregateByTime?: boolean,
  ): Promise<T.Fill[]> {
    return this.infoRequest<T.Fill[]>({
      type: "userFillsByTime",
      user,
      startTime,
      endTime,
      aggregateByTime,
    });
  }

  async getUserRateLimit(user: T.Address): Promise<T.UserRateLimitResponse> {
    return this.infoRequest<T.UserRateLimitResponse>({
      type: "userRateLimit",
      user,
    });
  }

  async getOrderStatus(
    user: T.Address,
    oid: number | string,
  ): Promise<T.OrderStatusResponse> {
    return this.infoRequest<T.OrderStatusResponse>({
      type: "orderStatus",
      user,
      oid,
    });
  }

  async getHistoricalOrders(user: T.Address): Promise<T.HistoricalOrder[]> {
    return this.infoRequest<T.HistoricalOrder[]>({
      type: "historicalOrders",
      user,
    });
  }

  async getUserTwapSliceFills(user: T.Address): Promise<T.TwapSliceFill[]> {
    return this.infoRequest<T.TwapSliceFill[]>({
      type: "userTwapSliceFills",
      user,
    });
  }

  async getSubAccounts(user: T.Address): Promise<T.SubAccount[]> {
    return this.infoRequest<T.SubAccount[]>({ type: "subAccounts", user });
  }

  async getFundingHistory(
    coin: T.Coin,
    startTime: T.Time,
    endTime?: T.Time,
  ): Promise<T.FundingHistoryEntry[]> {
    return this.infoRequest<T.FundingHistoryEntry[]>({
      type: "fundingHistory",
      coin,
      startTime,
      endTime,
    });
  }

  // ============================================================
  // Info API - Vaults
  // ============================================================

  async getVaultDetails(
    vaultAddress: T.Address,
    user?: T.Address,
  ): Promise<T.VaultDetailsResponse> {
    return this.infoRequest<T.VaultDetailsResponse>({
      type: "vaultDetails",
      vaultAddress,
      user,
    });
  }

  async getUserVaultEquities(user: T.Address): Promise<T.UserVaultEquity[]> {
    return this.infoRequest<T.UserVaultEquity[]>({
      type: "userVaultEquities",
      user,
    });
  }

  // ============================================================
  // Info API - User Profile & Fees
  // ============================================================

  async getUserRole(user: T.Address): Promise<T.UserRoleResponse> {
    return this.infoRequest<T.UserRoleResponse>({ type: "userRole", user });
  }

  async getPortfolio(user: T.Address): Promise<T.PortfolioResponse> {
    return this.infoRequest<T.PortfolioResponse>({ type: "portfolio", user });
  }

  async getReferral(user: T.Address): Promise<T.ReferralResponse> {
    return this.infoRequest<T.ReferralResponse>({ type: "referral", user });
  }

  async getUserFees(user: T.Address): Promise<T.UserFeesResponse> {
    return this.infoRequest<T.UserFeesResponse>({ type: "userFees", user });
  }

  async getMaxBuilderFee(user: T.Address, builder: T.Address): Promise<number> {
    return this.infoRequest<number>({ type: "maxBuilderFee", user, builder });
  }

  // ============================================================
  // Info API - Staking
  // ============================================================

  async getDelegations(user: T.Address): Promise<T.Delegation[]> {
    return this.infoRequest<T.Delegation[]>({ type: "delegations", user });
  }

  async getDelegatorSummary(
    user: T.Address,
  ): Promise<T.DelegatorSummaryResponse> {
    return this.infoRequest<T.DelegatorSummaryResponse>({
      type: "delegatorSummary",
      user,
    });
  }

  async getDelegatorHistory(
    user: T.Address,
  ): Promise<T.DelegatorHistoryEntry[]> {
    return this.infoRequest<T.DelegatorHistoryEntry[]>({
      type: "delegatorHistory",
      user,
    });
  }

  async getDelegatorRewards(user: T.Address): Promise<T.DelegatorReward[]> {
    return this.infoRequest<T.DelegatorReward[]>({
      type: "delegatorRewards",
      user,
    });
  }

  // ============================================================
  // Info API - HIP-3 & Other
  // ============================================================

  async getUserDexAbstraction(user: T.Address): Promise<boolean> {
    return this.infoRequest<boolean>({ type: "userDexAbstraction", user });
  }

  async getAlignedQuoteTokenInfo(
    token: number,
  ): Promise<T.AlignedQuoteTokenInfoResponse> {
    return this.infoRequest<T.AlignedQuoteTokenInfoResponse>({
      type: "alignedQuoteTokenInfo",
      token,
    });
  }

  // ============================================================
  // Exchange API - Orders
  // ============================================================

  async placeOrder(request: T.OrderRequest): Promise<T.OrderResponse> {
    return this.exchangeRequest<T.OrderResponse>(request);
  }

  async cancelOrder(request: T.CancelRequest): Promise<T.CancelResponse> {
    return this.exchangeRequest<T.CancelResponse>(request);
  }

  async cancelByCloid(
    request: T.CancelByCloidRequest,
  ): Promise<T.CancelResponse> {
    return this.exchangeRequest<T.CancelResponse>(request);
  }

  async scheduleCancel(time?: T.Time): Promise<T.CancelResponse> {
    return this.exchangeRequest<T.CancelResponse>({
      type: "scheduleCancel",
      time,
    });
  }

  async modifyOrder(request: T.ModifyRequest): Promise<T.ModifyResponse> {
    return this.exchangeRequest<T.ModifyResponse>(request);
  }

  async batchModify(
    request: T.BatchModifyRequest,
  ): Promise<T.BatchModifyResponse> {
    return this.exchangeRequest<T.BatchModifyResponse>(request);
  }

  async updateLeverage(
    request: T.UpdateLeverageRequest,
  ): Promise<T.UpdateLeverageResponse> {
    return this.exchangeRequest<T.UpdateLeverageResponse>(request);
  }

  async updateIsolatedMargin(
    request: T.UpdateIsolatedMarginRequest,
  ): Promise<T.UpdateLeverageResponse> {
    return this.exchangeRequest<T.UpdateLeverageResponse>(request);
  }

  // ============================================================
  // Exchange API - TWAP
  // ============================================================

  async placeTwapOrder(
    request: T.TwapOrderRequest,
  ): Promise<T.TwapOrderResponse> {
    return this.exchangeRequest<T.TwapOrderResponse>(request);
  }

  async cancelTwapOrder(
    request: T.TwapCancelRequest,
  ): Promise<T.TwapCancelResponse> {
    return this.exchangeRequest<T.TwapCancelResponse>(request);
  }

  // ============================================================
  // Exchange API - Transfers (require signatures)
  // ============================================================

  async usdSend(request: T.UsdSendRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  async spotSend(request: T.SpotSendRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  async withdraw(request: T.Withdraw3Request): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  async usdClassTransfer(request: T.UsdClassTransferRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  async sendAsset(request: T.SendAssetRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  // ============================================================
  // Exchange API - Staking (require signatures)
  // ============================================================

  async cDeposit(request: T.CDepositRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  async cWithdraw(request: T.CWithdrawRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  async tokenDelegate(request: T.TokenDelegateRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  // ============================================================
  // Exchange API - Vaults
  // ============================================================

  async vaultTransfer(request: T.VaultTransferRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  // ============================================================
  // Exchange API - Agent & Builder
  // ============================================================

  async approveAgent(request: T.ApproveAgentRequest): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  async approveBuilderFee(
    request: T.ApproveBuilderFeeRequest,
  ): Promise<unknown> {
    return this.exchangeRequest(request);
  }

  // ============================================================
  // Exchange API - Other
  // ============================================================

  async reserveRequestWeight(weight: number): Promise<unknown> {
    return this.exchangeRequest({ type: "reserveRequestWeight", weight });
  }

  async noop(): Promise<unknown> {
    return this.exchangeRequest({ type: "noop" });
  }

  // ============================================================
  // IExchange Implementation - Connection
  // ============================================================

  async connect(): Promise<void> {
    try {
      const meta = await this.getMeta();
      const universe = meta.universe;

      universe.forEach((u, index) => {
        this.markets.set(u.name, {
          id: u.name,
          symbol: u.name,
          base: u.name,
          quote: "USDC",
          exchangeSpecificId: index,
          precision: { price: 5, amount: u.szDecimals },
          limits: { maxLeverage: u.maxLeverage },
          raw: u,
        });
        this.coinToIndex.set(u.name, index);
      });

      console.log(`[Hyperliquid] Loaded ${this.markets.size} markets.`);

      this.socket = new ReconnectingWebSocket(this.wsUrl);
      this.subsManager = new SubscriptionManager(this.socket);

      this.socket.addEventListener("message", (event) => {
        const msgEvent = event as MessageEvent;
        const wsMsg = JSON.parse(msgEvent.data as string) as T.WsMessage;
        if (wsMsg?.channel) {
          const topic = this.getTopic(wsMsg.channel, wsMsg.data);
          if (topic) this.subsManager?.handleMessage(topic, wsMsg.data);
        }
      });
      // this.socket.connect(); // Auto-connects
    } catch (e) {
      console.error("Failed to connect/fetch meta for Hyperliquid:", e);
      throw e;
    }
  }

  private getTopic(
    channel: T.WsMessage["channel"],
    data: T.WsMessage["data"],
  ): string | null {
    switch (channel) {
      case "l2Book":
        return `l2Book:${(data as T.L2BookResponse).coin}`;
      case "trades": {
        const trades = data as T.WsTrade[];
        return trades.length > 0 && trades[0]
          ? `trades:${trades[0].coin}`
          : null;
      }
      case "candle": {
        const candles = data as T.WsCandle[];
        return candles.length > 0 && candles[0]
          ? `candle:${candles[0].s}:${candles[0].i}`
          : null;
      }
      case "allMids":
        return "allMids";
      case "bbo":
        return `bbo:${(data as T.WsBbo).coin}`;
      case "activeAssetCtx":
        return `activeAssetCtx:${(data as T.WsActiveAssetCtx).coin}`;
      case "activeAssetData": {
        const assetData = data as T.WsActiveAssetData;
        return `activeAssetData:${assetData.user}:${assetData.coin}`;
      }
      case "notification":
      case "webData3":
      case "twapStates":
      case "clearinghouseState":
      case "openOrders":
      case "orderUpdates":
      case "userEvents":
      case "userFills":
      case "userFundings":
      case "userNonFundingLedgerUpdates":
      case "userTwapSliceFills":
      case "userTwapHistory": {
        const userData = data as { user?: T.Address };
        return userData.user ? `${channel}:${userData.user}` : channel;
      }
      case "subscriptionResponse":
      case "error":
        return null;
      default:
        return null;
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
  ): Promise<WithRaw<UnifiedOrderBook, T.L2BookResponse>> {
    const book = await this.getL2Book(symbol);
    return {
      symbol: book.coin,
      timestamp: book.time,
      bids: book.levels[0].map((l) => ({
        price: String(l.px),
        size: String(l.sz),
      })),
      asks: book.levels[1].map((l) => ({
        price: String(l.px),
        size: String(l.sz),
      })),
      _raw: book,
    };
  }

  async fetchTicker(
    symbol: string,
  ): Promise<WithRaw<UnifiedTicker, T.AllMidsResponse>> {
    const mids = await this.getAllMids();
    const price = mids[symbol];
    if (!price) {
      throw new Error(`Symbol ${symbol} not found in allMids`);
    }
    return {
      symbol,
      timestamp: Date.now(),
      last: parseFloat(price),
      bid: parseFloat(price),
      ask: parseFloat(price),
      volume: 0,
      quoteVolume: 0,
      _raw: mids,
    };
  }

  // ============================================================
  // WebSocket Subscriptions - Market Data
  // ============================================================

  async subscribeOrderBook(
    symbol: string,
    callback: (book: WithRaw<UnifiedOrderBook, T.L2BookResponse>) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `l2Book:${symbol}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "l2Book", coin: symbol },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      const data = rawData as T.L2BookResponse;
      const unified: UnifiedOrderBook = {
        symbol: data.coin,
        timestamp: data.time,
        bids: data.levels[0].map((l) => ({
          price: String(l.px),
          size: String(l.sz),
        })),
        asks: data.levels[1].map((l) => ({
          price: String(l.px),
          size: String(l.sz),
        })),
      };
      callback({ ...unified, _raw: data });
    });
  }

  async subscribeTicker(
    symbol: string,
    callback: (ticker: WithRaw<UnifiedTicker, T.WsAllMids>) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = "allMids";
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "allMids" },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      const data = rawData as T.WsAllMids;
      const price = data.mids[symbol];
      if (price) {
        const unified: UnifiedTicker = {
          symbol: symbol,
          timestamp: Date.now(),
          last: parseFloat(price),
          bid: parseFloat(price),
          ask: parseFloat(price),
          volume: 0,
          quoteVolume: 0,
        };
        callback({ ...unified, _raw: data });
      }
    });
  }

  async subscribeTrades(
    symbol: string,
    callback: (trades: T.WsTrade[]) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `trades:${symbol}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "trades", coin: symbol },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsTrade[]);
    });
  }

  async subscribeCandle(
    symbol: string,
    interval: T.CandleInterval,
    callback: (candles: T.WsCandle[]) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `candle:${symbol}:${interval}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "candle", coin: symbol, interval },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsCandle[]);
    });
  }

  async subscribeBbo(
    symbol: string,
    callback: (bbo: T.WsBbo) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `bbo:${symbol}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "bbo", coin: symbol },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsBbo);
    });
  }

  async subscribeActiveAssetCtx(
    symbol: string,
    callback: (ctx: T.WsActiveAssetCtx) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `activeAssetCtx:${symbol}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "activeAssetCtx", coin: symbol },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsActiveAssetCtx);
    });
  }

  async subscribeAllMids(
    callback: (mids: T.WsAllMids) => void,
    dex?: string,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = "allMids";
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "allMids", dex },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsAllMids);
    });
  }

  // ============================================================
  // WebSocket Subscriptions - User Data
  // ============================================================

  async subscribeUserFills(
    user: T.Address,
    callback: (fills: T.WsUserFills) => void,
    aggregateByTime?: boolean,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `userFills:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "userFills", user, aggregateByTime },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsUserFills);
    });
  }

  async subscribeUserFundings(
    user: T.Address,
    callback: (fundings: T.WsUserFundings) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `userFundings:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "userFundings", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsUserFundings);
    });
  }

  async subscribeOrderUpdates(
    user: T.Address,
    callback: (orders: T.WsOrderUpdate[]) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `orderUpdates:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "orderUpdates", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsOrderUpdate[]);
    });
  }

  async subscribeUserEvents(
    user: T.Address,
    callback: (event: T.WsUserEvent) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `userEvents:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "userEvents", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsUserEvent);
    });
  }

  async subscribeOpenOrders(
    user: T.Address,
    callback: (orders: T.WsOpenOrders) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `openOrders:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "openOrders", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsOpenOrders);
    });
  }

  async subscribeClearinghouseState(
    user: T.Address,
    callback: (state: T.ClearinghouseStateResponse) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `clearinghouseState:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "clearinghouseState", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.ClearinghouseStateResponse);
    });
  }

  async subscribeNotification(
    user: T.Address,
    callback: (notification: T.WsNotification) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `notification:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "notification", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsNotification);
    });
  }

  async subscribeWebData3(
    user: T.Address,
    callback: (data: T.WsWebData3) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `webData3:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "webData3", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsWebData3);
    });
  }

  async subscribeTwapStates(
    user: T.Address,
    callback: (states: T.WsTwapStates) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `twapStates:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "twapStates", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsTwapStates);
    });
  }

  async subscribeUserTwapSliceFills(
    user: T.Address,
    callback: (fills: T.WsUserTwapSliceFills) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `userTwapSliceFills:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "userTwapSliceFills", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsUserTwapSliceFills);
    });
  }

  async subscribeUserTwapHistory(
    user: T.Address,
    callback: (history: T.WsUserTwapHistory) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `userTwapHistory:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "userTwapHistory", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsUserTwapHistory);
    });
  }

  async subscribeUserNonFundingLedgerUpdates(
    user: T.Address,
    callback: (updates: T.WsUserNonFundingLedgerUpdates) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `userNonFundingLedgerUpdates:${user}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "userNonFundingLedgerUpdates", user },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsUserNonFundingLedgerUpdates);
    });
  }

  async subscribeActiveAssetData(
    user: T.Address,
    coin: T.Coin,
    callback: (data: T.WsActiveAssetData) => void,
  ): Promise<void> {
    if (!this.subsManager) throw new Error("Socket not connected");

    const topic = `activeAssetData:${user}:${coin}`;
    const payload: T.WsSubscription = {
      method: "subscribe",
      subscription: { type: "activeAssetData", user, coin },
    };

    this.subsManager.subscribe(topic, payload, (rawData: unknown) => {
      callback(rawData as T.WsActiveAssetData);
    });
  }
}
