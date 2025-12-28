// ============================================================
// Transport Abstraction Layer
// ============================================================
// Provides a unified interface for making requests and subscriptions
// across different transport mechanisms (HTTP, WebSocket).

// import type { UnifiedOrderBook, UnifiedTicker, WithRaw } from "./types";

// ============================================================
// Request Transport Interface
// ============================================================

/**
 * Interface for executing HTTP-style requests.
 * Can be implemented for different backends (fetch, axios, WebSocket POST).
 */
export interface IRequestTransport {
  /** Indicates if this transport uses testnet endpoints */
  readonly isTestnet: boolean;

  /**
   * Send a request to the API.
   * @param endpoint - API endpoint identifier
   * @param payload - Request payload
   * @param signal - Optional abort signal for cancellation
   * @returns Parsed JSON response
   */
  request<T>(
    endpoint: string,
    payload: unknown,
    signal?: AbortSignal,
  ): Promise<T>;
}

// ============================================================
// Subscription Transport Interface
// ============================================================

/**
 * Interface for WebSocket subscription management.
 * Handles real-time data streaming with automatic resubscription.
 */
export interface ISubscriptionTransport {
  /**
   * Subscribe to a real-time data channel.
   * @param channel - Channel identifier
   * @param payload - Subscription payload
   * @param listener - Callback for incoming data
   * @returns Subscription control object
   */
  subscribe<T>(
    channel: string,
    payload: unknown,
    listener: (data: T) => void,
  ): Promise<ISubscription>;
}

/**
 * Subscription control object for managing lifecycle.
 */
export interface ISubscription {
  /** Unsubscribe and cleanup */
  unsubscribe(): Promise<void>;

  /**
   * AbortSignal that fires if subscription fails to restore after reconnection.
   * Consumers can listen to this to handle subscription failures gracefully.
   */
  failureSignal: AbortSignal;
}

// ============================================================
// Transport Errors
// ============================================================

export class TransportError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly statusCode?: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "TransportError";
  }
}

export class RequestTimeoutError extends TransportError {
  constructor(message = "Request timed out", options?: ErrorOptions) {
    super(message, "TIMEOUT", undefined, options);
    this.name = "RequestTimeoutError";
  }
}

export class RateLimitError extends TransportError {
  constructor(
    message = "Rate limit exceeded",
    public readonly retryAfterMs?: number,
    options?: ErrorOptions,
  ) {
    super(message, "RATE_LIMIT", 429, options);
    this.name = "RateLimitError";
  }
}

// ============================================================
// HTTP Transport Implementation
// ============================================================

export interface HttpTransportConfig {
  /** Base URL for API requests */
  baseUrl: string;
  /** Whether using testnet */
  isTestnet?: boolean;
  /** Request timeout in milliseconds */
  timeoutMs?: number;
  /** Custom headers to include */
  headers?: Record<string, string>;
  /** Custom fetch implementation */
  fetch?: typeof fetch;
}

export class HttpTransport implements IRequestTransport {
  readonly isTestnet: boolean;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly headers: Record<string, string>;
  private readonly fetcher: typeof fetch;

  constructor(config: HttpTransportConfig) {
    this.baseUrl = config.baseUrl;
    this.isTestnet = config.isTestnet ?? false;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.headers = {
      "Content-Type": "application/json",
      ...config.headers,
    };
    this.fetcher = config.fetch ?? globalThis.fetch;
  }

  async request<T>(
    endpoint: string,
    payload: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    // Create timeout controller if no signal provided
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    // Combine signals if provided
    const combinedSignal = signal
      ? this.combineSignals(signal, controller.signal)
      : controller.signal;

    try {
      const response = await this.fetcher(url, {
        method: "POST",
        headers: this.headers,
        body: JSON.stringify(payload),
        signal: combinedSignal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const text = await response.text();

        if (response.status === 429) {
          const retryAfter = response.headers.get("Retry-After");
          throw new RateLimitError(
            `Rate limit exceeded: ${text}`,
            retryAfter ? parseInt(retryAfter, 10) * 1000 : undefined,
          );
        }

        throw new TransportError(
          `HTTP ${response.status}: ${text}`,
          "HTTP_ERROR",
          response.status,
        );
      }

      return (await response.json()) as T;
    } catch (err) {
      clearTimeout(timeoutId);

      if (err instanceof TransportError) throw err;

      if (err instanceof Error) {
        if (err.name === "AbortError") {
          if (signal?.aborted) {
            throw new TransportError("Request cancelled", "CANCELLED");
          }
          throw new RequestTimeoutError();
        }
      }

      throw new TransportError(
        `Request failed: ${err instanceof Error ? err.message : String(err)}`,
        "NETWORK_ERROR",
      );
    }
  }

  private combineSignals(...signals: AbortSignal[]): AbortSignal {
    const controller = new AbortController();
    for (const signal of signals) {
      if (signal.aborted) {
        controller.abort(signal.reason);
        return controller.signal;
      }
      signal.addEventListener("abort", () => controller.abort(signal.reason), {
        once: true,
      });
    }
    return controller.signal;
  }
}

// ============================================================
// GET Request Transport (for REST APIs like Lighter)
// ============================================================

export class HttpGetTransport implements IRequestTransport {
  readonly isTestnet: boolean;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly headers: Record<string, string>;
  private readonly fetcher: typeof fetch;

  constructor(config: HttpTransportConfig) {
    this.baseUrl = config.baseUrl;
    this.isTestnet = config.isTestnet ?? false;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.headers = config.headers ?? {};
    this.fetcher = config.fetch ?? globalThis.fetch;
  }

  async request<T>(
    endpoint: string,
    params: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${endpoint}`);

    // Add query parameters
    if (params && typeof params === "object") {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetcher(url.toString(), {
        method: "GET",
        headers: this.headers,
        signal: signal ?? controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const text = await response.text();
        throw new TransportError(
          `HTTP ${response.status}: ${text}`,
          "HTTP_ERROR",
          response.status,
        );
      }

      return (await response.json()) as T;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof TransportError) throw err;
      throw new TransportError(
        `Request failed: ${err instanceof Error ? err.message : String(err)}`,
        "NETWORK_ERROR",
      );
    }
  }
}
