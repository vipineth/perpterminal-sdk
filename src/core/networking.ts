import { EventEmitter } from 'node:events';

export type WebSocketConfig = {
    url: string;
    pingInterval?: number; // Default 30000ms
    maxRetries?: number;   // Default 5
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

    public send(data: any) {
        const payload = typeof data === 'string' ? data : JSON.stringify(data);
        
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(payload);
        } else {
            this.log('Buffering message, socket not ready.');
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
        this.log('Connected.');
        this.retryCount = 0;
        this.startHeartbeat();
        this.emit('open');
        this.flushQueue();
    }

    private handleMessage(event: MessageEvent) {
        let data: any = event.data;
        try {
            if (typeof event.data === 'string') {
                 // Try parsing, but if it fails, fallback to string
                 // Some exchanges send plain strings like "pong"
                 try {
                     data = JSON.parse(event.data);
                 } catch {
                     data = event.data;
                 }
            }
        } catch (e) {
            this.log('Error parsing message', e);
        }
        this.emit('message', data);
    }

    private handleClose(event: CloseEvent) {
        this.log(`Disconnected (Code: ${event.code})`);
        this.stopHeartbeat();
        this.emit('close');
        
        if (!this.isClosedExplicitly) {
            this.attemptReconnect();
        }
    }

    private handleError(error: Event) {
        this.log('Socket Error:', error);
        this.emit('error', error);
        // Error will usually trigger close, so we wait for handleClose to reconnect
    }

    private attemptReconnect() {
        if (this.retryCount >= this.maxRetries) {
            this.log('Max retries reached. Giving up.');
            this.emit('maxReconnects');
            return;
        }

        const delay = Math.min(1000 * Math.pow(2, this.retryCount), 30000); // Exponential backoff max 30s
        this.log(`Reconnecting in ${delay}ms... (Attempt ${this.retryCount + 1}/${this.maxRetries})`);
        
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
                this.emit('ping'); 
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
            while (this.messageQueue.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
                const msg = this.messageQueue.shift();
                if (msg) this.ws.send(msg);
            }
        }
    }

    private log(msg: string, ...args: any[]) {
        if (this.debug) {
            console.log(`[WS:${this.url}] ${msg}`, ...args);
        }
    }
}

/**
 * Manages WebSocket subscriptions with deduplication and auto-resubscribe.
 */
export class SubscriptionManager {
    // Topic -> { payload, callbacks }
    private subscriptions = new Map<string, { payload: any, callbacks: Set<(data: any) => void> }>();

    constructor(private ws: ReconnectingWebSocket) {
        this.ws.on('open', this.handleReconnect.bind(this));
    }

    /**
     * Subscribe to a topic.
     * @param topic Unique identifier for the subscription (e.g. "l2Book:BTC")
     * @param payload The JSON payload to send to the server
     * @param callback The function to call when data arrives
     */
    public subscribe(topic: string, payload: any, callback: (data: any) => void) {
        let sub = this.subscriptions.get(topic);
        const isNew = !sub;

        if (!sub) {
            sub = { payload, callbacks: new Set() };
            this.subscriptions.set(topic, sub);
        }

        sub.callbacks.add(callback);

        // If it's a new subscription and socket is open, send request
        // If socket is connecting, ReconnectingWebSocket buffers it? No, we should use send() which buffers.
        if (isNew) {
            this.ws.send(payload);
        }
    }

    public unsubscribe(topic: string, callback: (data: any) => void) {
        const sub = this.subscriptions.get(topic);
        if (sub) {
            sub.callbacks.delete(callback);
            if (sub.callbacks.size === 0) {
                this.subscriptions.delete(topic);
                // Optional: Send unsubscribe payload if API supports it
            }
        }
    }

    /**
     * Route an incoming message to the correct listeners.
     * @param topic The topic identifier derived from the incoming message
     * @param data The full message data
     */
    public handleMessage(topic: string, data: any) {
        const sub = this.subscriptions.get(topic);
        if (sub) {
            sub.callbacks.forEach(cb => cb(data));
        }
    }

    private handleReconnect() {
        if (this.subscriptions.size > 0) {
            console.log(`[SubscriptionManager] Resubscribing to ${this.subscriptions.size} topics...`);
            this.subscriptions.forEach(({ payload }) => {
                this.ws.send(payload);
            });
        }
    }
}
