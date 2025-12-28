export const HYPERLIQUID_ENDPOINTS = {
  HTTP: "https://api.hyperliquid.xyz/info",
  WS: "wss://api.hyperliquid.xyz/ws", // Standard Mainnet WS
  RPC: "https://rpc.hyperliquid.xyz/evm",
};

export const LIGHTER_ENDPOINTS = {
  HTTP: "https://mainnet.zklighter.elliot.ai",
  WS: "wss://mainnet.zklighter.elliot.ai/stream",
};

// Common timeouts or intervals can go here
export const CONNECTION_TIMEOUT = 5000;
export const HEARTBEAT_INTERVAL = 30000;
