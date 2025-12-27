import { EventEmitter } from "node:events";

export type WebSocketConfig = {
	url: string;
	pingInterval?: number; // Default 30000ms
	maxRetries?: number; // Default 5
	debug?: boolean;
};

export class ReconnectingWebSocket extends EventEmitter {
	private ws: WebSocket | null = null;
	private url: string;
	private pingIntervalMs: number;
	private maxRetries: number;
	private debug: boolean;

	private retryCount = 0;
	private isClosedExplicitly = false;
	private pingTimer: ReturnType<typeof setInterval> | null = null;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

	// Buffer for messages sent while connecting
	private messageQueue: string[] = [];

	constructor(config: WebSocketConfig) {
		super();
		this.url = config.url;
		this.pingIntervalMs = config.pingInterval || 30000;
		this.maxRetries = config.maxRetries || 10;
		this.debug = config.debug || false;
	}

	public connect() {
		if (this.ws?.readyState === WebSocket.OPEN) return;

		this.isClosedExplicitly = false;

		try {
			this.log(`Connecting to ${this.url}...`);
			this.ws = new WebSocket(this.url);

			this.ws.onopen = this.handleOpen.bind(this);
			this.ws.onmessage = this.handleMessage.bind(this);
			this.ws.onclose = this.handleClose.bind(this);
			this.ws.onerror = this.handleError.bind(this);
		} catch (error) {
			this.handleError(error as Event);
		}
	}

	public send(data: unknown) {
		const payload = typeof data === "string" ? data : JSON.stringify(data);

		if (this.ws?.readyState === WebSocket.OPEN) {
			this.ws.send(payload);
		} else {
			this.log("Buffering message, socket not ready.");
			this.messageQueue.push(payload);
		}
	}

	public close() {
		this.isClosedExplicitly = true;
		this.stopHeartbeat();
		if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
		if (this.ws) {
			this.ws.close();
		}
	}

	private handleOpen() {
		this.log("Connected.");
		this.retryCount = 0;
		this.startHeartbeat();
		this.emit("open");
		this.flushQueue();
	}

	private handleMessage(event: MessageEvent) {
		let data: unknown = event.data;
		try {
			if (typeof event.data === "string") {
				// Try parsing, but if it fails, fallback to string
				// Some exchanges send plain strings like "pong"
				try {
					data = JSON.parse(event.data);
				} catch {
					data = event.data;
				}
			}
		} catch (e) {
			this.log("Error parsing message", e);
		}
		this.emit("message", data);
	}

	private handleClose(event: CloseEvent) {
		this.log(`Disconnected (Code: ${event.code})`);
		this.stopHeartbeat();
		this.emit("close");

		if (!this.isClosedExplicitly) {
			this.attemptReconnect();
		}
	}

	private handleError(error: Event) {
		this.log("Socket Error:", error);
		this.emit("error", error);
		// Error will usually trigger close, so we wait for handleClose to reconnect
	}

	private attemptReconnect() {
		if (this.retryCount >= this.maxRetries) {
			this.log("Max retries reached. Giving up.");
			this.emit("maxReconnects");
			return;
		}

		const delay = Math.min(1000 * 2 ** this.retryCount, 30000); // Exponential backoff max 30s
		this.log(
			`Reconnecting in ${delay}ms... (Attempt ${this.retryCount + 1}/${this.maxRetries})`,
		);

		this.reconnectTimer = setTimeout(() => {
			this.retryCount++;
			this.connect();
		}, delay);
	}

	private startHeartbeat() {
		this.stopHeartbeat();
		this.pingTimer = setInterval(() => {
			if (this.ws?.readyState === WebSocket.OPEN) {
				// Default 'ping' frame or application level ping?
				// Most raw WS implementations allow sending a specific ping frame, but browser API does not.
				// We will rely on application-level ping if needed, or just let the connection stay open.
				// However, user Requirement said "manage heartbeats".
				// Hyperliquid requires {"method": "ping"}. Lighter checks headers or similar.
				// We will emit 'ping' event so the consumer (Adapter) can send the specific payload.
				this.emit("ping");
			}
		}, this.pingIntervalMs);
	}

	private stopHeartbeat() {
		if (this.pingTimer) {
			clearInterval(this.pingTimer);
			this.pingTimer = null;
		}
	}

	private flushQueue() {
		if (this.messageQueue.length > 0) {
			this.log(`Flushing ${this.messageQueue.length} buffered messages.`);
			while (
				this.messageQueue.length > 0 &&
				this.ws?.readyState === WebSocket.OPEN
			) {
				const msg = this.messageQueue.shift();
				if (msg) this.ws.send(msg);
			}
		}
	}

	private log(msg: string, ...args: unknown[]) {
		if (this.debug) {
			console.log(`[WS:${this.url}] ${msg}`, ...args);
		}
	}
}

// ============================================================
// Rate Limits (based on Hyperliquid limits)
// ============================================================

const MAX_SUBSCRIPTIONS = 1000;
const MAX_UNIQUE_USER_SUBSCRIPTIONS = 10;

// ============================================================
// Subscription State
// ============================================================

interface SubscriptionState {
	payload: unknown;
	callbacks: Map<(data: unknown) => void, () => Promise<void>>;
	failureController: AbortController;
	isResubscribing: boolean;
}

/**
 * Subscription control object for managing lifecycle.
 */
export interface Subscription {
	/** Unsubscribe and cleanup */
	unsubscribe(): Promise<void>;
	/** AbortSignal that fires if subscription fails to restore after reconnection */
	failureSignal: AbortSignal;
}

/**
 * Error thrown when subscription limits are exceeded.
 */
export class SubscriptionLimitError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "SubscriptionLimitError";
	}
}

/**
 * Enhanced subscription manager with:
 * - Failure signals (AbortController) for detecting failed resubscriptions
 * - Rate limiting (max subscriptions, max unique users)
 * - Automatic resubscription on reconnect
 * - Proper cleanup on unsubscribe
 */
export class SubscriptionManager {
	private subscriptions = new Map<string, SubscriptionState>();
	private resubscribeOnReconnect: boolean;

	constructor(
		private ws: ReconnectingWebSocket,
		options: { resubscribeOnReconnect?: boolean } = {},
	) {
		this.resubscribeOnReconnect = options.resubscribeOnReconnect ?? true;
		this.ws.on("open", this.handleReconnect.bind(this));
		this.ws.on("close", this.handleClose.bind(this));
		this.ws.on("maxReconnects", this.handleMaxReconnects.bind(this));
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
			this.ws.send(payload);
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
					this.ws.send(sub.payload);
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

	private handleClose(): void {
		// Mark all subscriptions as potentially stale
		// The failure signal is NOT triggered on close, only on failed resubscription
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
