import ReconnectingWebSocket from "reconnecting-websocket";

const MAX_SUBSCRIPTIONS = 1000;
const MAX_UNIQUE_USER_SUBSCRIPTIONS = 10;
const DEFAULT_HEARTBEAT_INTERVAL = 30000;
const DEFAULT_HEARTBEAT_TIMEOUT = 60000;

interface SubscriptionState {
  payload: unknown;
  callbacks: Map<(data: unknown) => void, () => Promise<void>>;
  failureController: AbortController;
  isResubscribing: boolean;
}

export interface Subscription {
  unsubscribe(): Promise<void>;
  failureSignal: AbortSignal;
}

export interface HeartbeatConfig {
  interval?: number;
  timeout?: number;
  sendPing?: () => void;
}

export class SubscriptionLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SubscriptionLimitError";
  }
}

export class HeartbeatTimeoutError extends Error {
  constructor() {
    super("WebSocket heartbeat timeout - no response received");
    this.name = "HeartbeatTimeoutError";
  }
}

export interface SubscriptionManagerOptions {
  resubscribeOnReconnect?: boolean;
  heartbeat?: HeartbeatConfig;
}

export class SubscriptionManager {
  private subscriptions = new Map<string, SubscriptionState>();
  private resubscribeOnReconnect: boolean;
  private handleMaxReconnectsBound: () => void;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private lastPongTime = 0;
  private heartbeatConfig: HeartbeatConfig | null = null;

  constructor(
    private ws: ReconnectingWebSocket,
    options: SubscriptionManagerOptions = {},
  ) {
    this.resubscribeOnReconnect = options.resubscribeOnReconnect ?? true;
    this.heartbeatConfig = options.heartbeat ?? null;

    this.ws.addEventListener("open", this.handleReconnect.bind(this));
    this.handleMaxReconnectsBound = this.handleMaxReconnects.bind(this);
    this.ws.addEventListener(
      "terminate" as unknown as "close",
      this.handleMaxReconnectsBound,
    );

    if (this.heartbeatConfig) {
      this.ws.addEventListener("open", () => this.startHeartbeat());
      this.ws.addEventListener("close", () => this.stopHeartbeat());
    }
  }

  public recordPong(): void {
    this.lastPongTime = Date.now();
  }

  private startHeartbeat(): void {
    if (!this.heartbeatConfig) return;
    this.stopHeartbeat();
    this.lastPongTime = Date.now();

    const interval =
      this.heartbeatConfig.interval ?? DEFAULT_HEARTBEAT_INTERVAL;
    const timeout = this.heartbeatConfig.timeout ?? DEFAULT_HEARTBEAT_TIMEOUT;

    this.heartbeatTimer = setInterval(() => {
      if (this.heartbeatConfig?.sendPing) {
        this.heartbeatConfig.sendPing();
      }

      if (this.lastPongTime > 0 && Date.now() - this.lastPongTime > timeout) {
        console.error(
          "[SubscriptionManager] Heartbeat timeout, closing connection",
        );
        this.ws.close(4000, "Heartbeat timeout");
      }
    }, interval);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  /**
   * Subscribe to a topic with failure signal support.
   * @param topic Unique identifier for the subscription (e.g. "l2Book:BTC")
   * @param payload The JSON payload to send to the server
   * @param callback The function to call when data arrives
   * @returns Subscription control object with unsubscribe and failureSignal
   */
  public subscribe(
    topic: string,
    payload: unknown,
    callback: (data: unknown) => void,
  ): Subscription {
    // Check subscription limits
    if (this.subscriptions.size >= MAX_SUBSCRIPTIONS) {
      throw new SubscriptionLimitError(
        `Cannot subscribe: max subscriptions (${MAX_SUBSCRIPTIONS}) exceeded`,
      );
    }

    // Check unique user limits
    if (
      this.hasUserParam(payload) &&
      this.countUniqueUsers() >= MAX_UNIQUE_USER_SUBSCRIPTIONS
    ) {
      throw new SubscriptionLimitError(
        `Cannot subscribe: max unique users (${MAX_UNIQUE_USER_SUBSCRIPTIONS}) exceeded`,
      );
    }

    let sub = this.subscriptions.get(topic);
    const isNew = !sub;

    if (!sub) {
      sub = {
        payload,
        callbacks: new Map(),
        failureController: new AbortController(),
        isResubscribing: false,
      };
      this.subscriptions.set(topic, sub);
    }

    // Create unsubscribe function for this specific callback
    const unsubscribe = async (): Promise<void> => {
      const currentSub = this.subscriptions.get(topic);
      if (currentSub) {
        currentSub.callbacks.delete(callback);
        if (currentSub.callbacks.size === 0) {
          this.subscriptions.delete(topic);
          // Send unsubscribe if supported
          // this.ws.send({ method: "unsubscribe", ... });
        }
      }
    };

    sub.callbacks.set(callback, unsubscribe);

    // Send subscription request if new
    if (isNew) {
      const data =
        typeof payload === "string" ? payload : JSON.stringify(payload);
      this.ws.send(data);
    }

    return {
      unsubscribe,
      failureSignal: sub.failureController.signal,
    };
  }

  /**
   * Simple subscribe (backward compatible).
   */
  public subscribeSimple(
    topic: string,
    payload: unknown,
    callback: (data: unknown) => void,
  ): void {
    this.subscribe(topic, payload, callback);
  }

  /**
   * Unsubscribe a callback from a topic.
   */
  public unsubscribe(topic: string, callback: (data: unknown) => void): void {
    const sub = this.subscriptions.get(topic);
    if (sub) {
      const unsubFn = sub.callbacks.get(callback);
      if (unsubFn) {
        unsubFn();
      }
    }
  }

  /**
   * Route an incoming message to the correct listeners.
   * @param topic The topic identifier derived from the incoming message
   * @param data The full message data
   */
  public handleMessage(topic: string, data: unknown): void {
    const sub = this.subscriptions.get(topic);
    if (sub) {
      for (const cb of sub.callbacks.keys()) {
        cb(data);
      }
    }
  }

  /**
   * Get current subscription count.
   */
  public get size(): number {
    return this.subscriptions.size;
  }

  /**
   * Check if a topic is subscribed.
   */
  public has(topic: string): boolean {
    return this.subscriptions.has(topic);
  }

  // ============================================================
  // Event Handlers
  // ============================================================

  private handleReconnect(): void {
    if (!this.resubscribeOnReconnect) return;

    if (this.subscriptions.size > 0) {
      console.log(
        `[SubscriptionManager] Resubscribing to ${this.subscriptions.size} topics...`,
      );

      this.subscriptions.forEach((sub, topic) => {
        sub.isResubscribing = true;
        try {
          const data =
            typeof sub.payload === "string"
              ? sub.payload
              : JSON.stringify(sub.payload);
          this.ws.send(data);
          sub.isResubscribing = false;
        } catch (err) {
          console.error(
            `[SubscriptionManager] Failed to resubscribe to ${topic}:`,
            err,
          );
          sub.failureController.abort(err);
        }
      });
    }
  }

  private handleMaxReconnects(): void {
    // All subscriptions failed - trigger all failure signals
    console.error(
      "[SubscriptionManager] Max reconnects reached, aborting all subscriptions",
    );
    this.subscriptions.forEach((sub) => {
      sub.failureController.abort(new Error("Connection permanently lost"));
    });
  }

  // ============================================================
  // Rate Limit Helpers
  // ============================================================

  private hasUserParam(payload: unknown): boolean {
    return typeof payload === "object" && payload !== null && "user" in payload;
  }

  private countUniqueUsers(): number {
    const users = new Set<string>();
    this.subscriptions.forEach((sub) => {
      if (this.hasUserParam(sub.payload)) {
        const user = (sub.payload as { user: string }).user;
        users.add(user);
      }
    });
    return users.size;
  }
}

export { ReconnectingWebSocket };
