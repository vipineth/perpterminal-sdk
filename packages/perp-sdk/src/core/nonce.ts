// ============================================================
// Nonce Manager
// ============================================================
// Manages transaction nonces for API key management.
// Supports both optimistic (local increment) and API-based (server fetch) modes.

// ============================================================
// Types
// ============================================================

export enum NonceManagerMode {
  /** Increment nonce locally, rollback on failure */
  OPTIMISTIC = "optimistic",
  /** Fetch nonce from API before each request */
  API = "api",
}

export interface NonceManagerConfig {
  /** Mode for nonce management */
  mode: NonceManagerMode;
  /** Account index/identifier */
  accountIndex: number;
  /** Function to fetch current nonce from API */
  fetchNonce: (accountIndex: number, apiKeyIndex: number) => Promise<number>;
  /** List of API key indices */
  apiKeyIndices: number[];
}

// ============================================================
// Abstract Base Class
// ============================================================

export abstract class NonceManager {
  protected currentKeyIndex = 0;
  protected nonces: Map<number, number> = new Map();
  protected readonly accountIndex: number;
  protected readonly apiKeyIndices: number[];
  protected readonly fetchNonceFn: (
    accountIndex: number,
    apiKeyIndex: number,
  ) => Promise<number>;

  constructor(config: NonceManagerConfig) {
    this.accountIndex = config.accountIndex;
    this.apiKeyIndices = config.apiKeyIndices;
    this.fetchNonceFn = config.fetchNonce;

    if (this.apiKeyIndices.length === 0) {
      throw new Error("At least one API key index is required");
    }
  }

  /**
   * Initialize nonces for all API keys.
   * Call this before using the manager.
   */
  async initialize(): Promise<void> {
    await Promise.all(
      this.apiKeyIndices.map(async (keyIndex) => {
        const nonce = await this.fetchNonceFn(this.accountIndex, keyIndex);
        this.nonces.set(keyIndex, nonce - 1); // Subtract 1 as we'll increment before use
      }),
    );
  }

  /**
   * Get the next available nonce.
   * Cycles through API keys for load distribution.
   * @returns [apiKeyIndex, nonce] tuple
   */
  abstract nextNonce(apiKeyIndex?: number): Promise<[number, number]>;

  /**
   * Acknowledge a failed transaction.
   * Used to rollback optimistic nonce increments.
   */
  abstract acknowledgeFailure(apiKeyIndex: number): void;

  /**
   * Force refresh nonce from API.
   */
  async refreshNonce(apiKeyIndex: number): Promise<number> {
    const nonce = await this.fetchNonceFn(this.accountIndex, apiKeyIndex);
    this.nonces.set(apiKeyIndex, nonce);
    return nonce;
  }

  /**
   * Hard refresh (typically after "invalid nonce" error).
   */
  async hardRefresh(apiKeyIndex: number): Promise<void> {
    const nonce = await this.fetchNonceFn(this.accountIndex, apiKeyIndex);
    this.nonces.set(apiKeyIndex, nonce - 1);
  }

  /**
   * Get current nonce for an API key (without incrementing).
   */
  getCurrentNonce(apiKeyIndex: number): number | undefined {
    return this.nonces.get(apiKeyIndex);
  }

  /**
   * Cycle to the next API key.
   */
  protected cycleKey(): number {
    this.currentKeyIndex =
      (this.currentKeyIndex + 1) % this.apiKeyIndices.length;
    const keyIndex = this.apiKeyIndices[this.currentKeyIndex];
    if (keyIndex === undefined) {
      throw new Error("No API key indices available");
    }
    return keyIndex;
  }
}

// ============================================================
// Optimistic Nonce Manager
// ============================================================

/**
 * Optimistic nonce manager that increments locally.
 * Rolls back on failure. Best for high-frequency trading.
 */
export class OptimisticNonceManager extends NonceManager {
  async nextNonce(apiKeyIndex?: number): Promise<[number, number]> {
    // Use provided key or cycle to next
    const keyIndex = apiKeyIndex ?? this.cycleKey();

    // Get current nonce and increment
    const currentNonce = this.nonces.get(keyIndex) ?? 0;
    const newNonce = currentNonce + 1;
    this.nonces.set(keyIndex, newNonce);

    return [keyIndex, newNonce];
  }

  acknowledgeFailure(apiKeyIndex: number): void {
    const currentNonce = this.nonces.get(apiKeyIndex);
    if (currentNonce !== undefined && currentNonce > 0) {
      this.nonces.set(apiKeyIndex, currentNonce - 1);
    }
  }
}

// ============================================================
// API Nonce Manager
// ============================================================

/**
 * API-based nonce manager that fetches from server.
 * More reliable but slower. Best for low-frequency operations.
 */
export class ApiNonceManager extends NonceManager {
  async nextNonce(apiKeyIndex?: number): Promise<[number, number]> {
    // Use provided key or cycle to next
    const keyIndex = apiKeyIndex ?? this.cycleKey();

    // Fetch fresh nonce from API
    const nonce = await this.refreshNonce(keyIndex);

    return [keyIndex, nonce];
  }

  acknowledgeFailure(_apiKeyIndex: number): void {
    // No-op for API mode - nonce is always fetched fresh
  }
}

// ============================================================
// Factory Function
// ============================================================

export function createNonceManager(config: NonceManagerConfig): NonceManager {
  switch (config.mode) {
    case NonceManagerMode.OPTIMISTIC:
      return new OptimisticNonceManager(config);
    case NonceManagerMode.API:
      return new ApiNonceManager(config);
    default:
      throw new Error(`Unknown nonce manager mode: ${config.mode}`);
  }
}

// ============================================================
// Decorator for automatic nonce handling
// ============================================================

/**
 * Options for the withNonce wrapper
 */
export interface WithNonceOptions {
  nonceManager: NonceManager;
  /** Retry with fresh nonce on "invalid nonce" errors */
  retryOnInvalidNonce?: boolean;
}

/**
 * Wraps a transaction function with automatic nonce management.
 * Handles nonce injection, failure rollback, and optional retry.
 */
export function withNonce<TArgs extends unknown[], TResult>(
  fn: (nonce: number, apiKeyIndex: number, ...args: TArgs) => Promise<TResult>,
  options: WithNonceOptions,
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs): Promise<TResult> => {
    const { nonceManager, retryOnInvalidNonce = true } = options;

    const [apiKeyIndex, nonce] = await nonceManager.nextNonce();

    try {
      return await fn(nonce, apiKeyIndex, ...args);
    } catch (err) {
      nonceManager.acknowledgeFailure(apiKeyIndex);

      // Check for invalid nonce error and retry if enabled
      if (
        retryOnInvalidNonce &&
        err instanceof Error &&
        err.message.toLowerCase().includes("invalid nonce")
      ) {
        await nonceManager.hardRefresh(apiKeyIndex);
        const [retryKeyIndex, retryNonce] =
          await nonceManager.nextNonce(apiKeyIndex);
        return await fn(retryNonce, retryKeyIndex, ...args);
      }

      throw err;
    }
  };
}
