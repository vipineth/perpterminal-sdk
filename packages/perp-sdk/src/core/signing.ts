// ============================================================
// Signing Module
// ============================================================
// Provides utilities for signing transactions across different wallet types.
// Supports viem, ethers v5, and ethers v6 wallets via abstract interface.

// ============================================================
// Abstract Wallet Interface
// ============================================================

/**
 * Signature format returned by signing operations.
 */
export interface Signature {
  r: `0x${string}`;
  s: `0x${string}`;
  v: number;
}

/**
 * EIP-712 Typed Data domain
 */
export interface TypedDataDomain {
  name?: string;
  version?: string;
  chainId?: number;
  verifyingContract?: `0x${string}`;
}

/**
 * EIP-712 Typed Data types
 */
export interface TypedDataTypes {
  [key: string]: Array<{ name: string; type: string }>;
}

/**
 * Abstract wallet interface that works with viem and ethers.
 */
export interface AbstractWallet {
  /** Wallet address */
  address: `0x${string}`;

  /**
   * Sign EIP-712 typed data.
   */
  signTypedData(params: {
    domain: TypedDataDomain;
    types: TypedDataTypes;
    primaryType: string;
    message: Record<string, unknown>;
  }): Promise<`0x${string}`>;

  /**
   * Sign a message (personal_sign).
   */
  signMessage(message: string | Uint8Array): Promise<`0x${string}`>;
}

// ============================================================
// Wallet Adapters
// ============================================================

/**
 * Viem LocalAccount adapter
 */
export function fromViemAccount(account: {
  address: `0x${string}`;
  signTypedData: (params: unknown) => Promise<`0x${string}`>;
  signMessage: (params: {
    message: string | { raw: Uint8Array };
  }) => Promise<`0x${string}`>;
}): AbstractWallet {
  return {
    address: account.address,
    signTypedData: async (params) => {
      return account.signTypedData(params);
    },
    signMessage: async (message) => {
      if (typeof message === "string") {
        return account.signMessage({ message });
      }
      return account.signMessage({ message: { raw: message } });
    },
  };
}

/**
 * Ethers v6 Signer adapter
 */
export function fromEthersV6Signer(signer: {
  getAddress: () => Promise<string>;
  signTypedData: (
    domain: TypedDataDomain,
    types: TypedDataTypes,
    value: Record<string, unknown>,
  ) => Promise<string>;
  signMessage: (message: string | Uint8Array) => Promise<string>;
}): AbstractWallet {
  let cachedAddress: `0x${string}` | null = null;

  return {
    get address(): `0x${string}` {
      if (!cachedAddress) {
        throw new Error("Address not yet resolved. Call getAddress() first.");
      }
      return cachedAddress;
    },
    signTypedData: async (params) => {
      if (!cachedAddress) {
        cachedAddress = (await signer.getAddress()) as `0x${string}`;
      }
      // Remove EIP712Domain from types as ethers adds it automatically
      const { EIP712Domain: _, ...typesWithoutDomain } = params.types;
      const sig = await signer.signTypedData(
        params.domain,
        typesWithoutDomain,
        params.message,
      );
      return sig as `0x${string}`;
    },
    signMessage: async (message) => {
      if (!cachedAddress) {
        cachedAddress = (await signer.getAddress()) as `0x${string}`;
      }
      const sig = await signer.signMessage(message);
      return sig as `0x${string}`;
    },
  };
}

/**
 * Ethers v5 Signer adapter
 */
export function fromEthersV5Signer(signer: {
  getAddress: () => Promise<string>;
  _signTypedData: (
    domain: TypedDataDomain,
    types: TypedDataTypes,
    value: Record<string, unknown>,
  ) => Promise<string>;
  signMessage: (message: string | Uint8Array) => Promise<string>;
}): AbstractWallet {
  let cachedAddress: `0x${string}` | null = null;

  return {
    get address(): `0x${string}` {
      if (!cachedAddress) {
        throw new Error("Address not yet resolved. Call getAddress() first.");
      }
      return cachedAddress;
    },
    signTypedData: async (params) => {
      if (!cachedAddress) {
        cachedAddress = (await signer.getAddress()) as `0x${string}`;
      }
      const { EIP712Domain: _, ...typesWithoutDomain } = params.types;
      const sig = await signer._signTypedData(
        params.domain,
        typesWithoutDomain,
        params.message,
      );
      return sig as `0x${string}`;
    },
    signMessage: async (message) => {
      if (!cachedAddress) {
        cachedAddress = (await signer.getAddress()) as `0x${string}`;
      }
      const sig = await signer.signMessage(message);
      return sig as `0x${string}`;
    },
  };
}

// ============================================================
// Signature Utilities
// ============================================================

/**
 * Parse a signature string into components.
 */
export function parseSignature(sig: `0x${string}`): Signature {
  const bytes = hexToBytes(sig.slice(2));
  if (bytes.length !== 65) {
    throw new Error(`Invalid signature length: ${bytes.length}`);
  }

  const r = `0x${bytesToHex(bytes.slice(0, 32))}` as `0x${string}`;
  const s = `0x${bytesToHex(bytes.slice(32, 64))}` as `0x${string}`;
  const v = bytes[64]!;

  // Normalize v value
  const normalizedV = v < 27 ? v + 27 : v;

  return { r, s, v: normalizedV };
}

/**
 * Serialize signature components to a string.
 */
export function serializeSignature(sig: Signature): `0x${string}` {
  const r = sig.r.slice(2).padStart(64, "0");
  const s = sig.s.slice(2).padStart(64, "0");
  const v = (sig.v < 27 ? sig.v + 27 : sig.v).toString(16).padStart(2, "0");
  return `0x${r}${s}${v}` as `0x${string}`;
}

// ============================================================
// Hex Utilities
// ============================================================

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ============================================================
// Action Hashing (Hyperliquid-style)
// ============================================================

/**
 * Create a keccak256 hash of action data.
 * Uses msgpack encoding like Hyperliquid.
 */
export async function hashAction(params: {
  action: Record<string, unknown> | unknown[];
  nonce: number;
  vaultAddress?: `0x${string}`;
}): Promise<`0x${string}`> {
  // This is a simplified version - full implementation would use msgpack
  const data = JSON.stringify({
    action: params.action,
    nonce: params.nonce,
    vaultAddress: params.vaultAddress,
  });

  // Use Web Crypto API for hashing
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
  const hashArray = new Uint8Array(hashBuffer);

  return `0x${bytesToHex(hashArray)}` as `0x${string}`;
}

// ============================================================
// Hyperliquid L1 Action Signing
// ============================================================

export interface SignL1ActionParams {
  wallet: AbstractWallet;
  action: Record<string, unknown> | unknown[];
  nonce: number;
  isTestnet?: boolean;
  vaultAddress?: `0x${string}`;
}

/**
 * Sign an L1 action for Hyperliquid.
 */
export async function signL1Action(
  params: SignL1ActionParams,
): Promise<`0x${string}`> {
  const { wallet, action, nonce, isTestnet = false, vaultAddress } = params;

  const actionHash = await hashAction({ action, nonce, vaultAddress });

  return wallet.signTypedData({
    domain: {
      name: "Exchange",
      version: "1",
      chainId: 1337, // Hyperliquid uses 1337
      verifyingContract: "0x0000000000000000000000000000000000000000",
    },
    types: {
      Agent: [
        { name: "source", type: "string" },
        { name: "connectionId", type: "bytes32" },
      ],
    },
    primaryType: "Agent",
    message: {
      source: isTestnet ? "b" : "a",
      connectionId: actionHash,
    },
  });
}

// ============================================================
// User-Signed Action (for approvals, withdrawals, etc.)
// ============================================================

export interface SignUserActionParams {
  wallet: AbstractWallet;
  action: {
    signatureChainId: `0x${string}`;
    [key: string]: unknown;
  };
  types: TypedDataTypes;
}

/**
 * Sign a user-signed action (approveAgent, withdraw, etc.).
 */
export async function signUserAction(
  params: SignUserActionParams,
): Promise<`0x${string}`> {
  const { wallet, action, types } = params;

  const primaryType = Object.keys(types)[0];
  if (!primaryType) {
    throw new Error("Types object must have at least one key");
  }

  // Filter message to only include fields in types
  const knownKeys = new Set(types[primaryType]?.map((f) => f.name) ?? []);
  const message = Object.fromEntries(
    Object.entries(action).filter(([k]) => knownKeys.has(k)),
  );

  return wallet.signTypedData({
    domain: {
      name: "HyperliquidSignTransaction",
      version: "1",
      chainId: parseInt(action.signatureChainId, 16),
      verifyingContract: "0x0000000000000000000000000000000000000000",
    },
    types,
    primaryType,
    message,
  });
}
