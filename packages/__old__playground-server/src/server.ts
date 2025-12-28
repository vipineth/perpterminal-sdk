import type { IExchange } from "@perp-sdk/core";
import {
  DexAggregator,
  HyperliquidAdapter,
  LighterAdapter,
} from "@perp-sdk/core";
import { type Server, type ServerWebSocket, serve } from "bun";

type LogLevel = "log" | "info" | "warn" | "error";

interface LogEntry {
  type: LogLevel;
  message: string;
  timestamp: number;
}

interface ExecuteRequest {
  code: string;
}

interface ExecuteResponse {
  logs: LogEntry[];
  result: unknown;
  error?: string;
  stack?: string;
  streaming: boolean;
  executionTime: number;
}

interface WSMessage {
  type: LogLevel;
  message: string;
}

interface WSData {
  id: string;
}

const exchanges = new Map<string, IExchange>();
const wsClients = new Set<ServerWebSocket<WSData>>();
let activeSubscriptions: Array<() => void> = [];

// Track all adapters created during code execution for cleanup
let activeAdapters: IExchange[] = [];

function formatArg(arg: unknown): string {
  if (arg === null) return "null";
  if (arg === undefined) return "undefined";
  if (typeof arg === "object") {
    try {
      return JSON.stringify(arg, null, 2);
    } catch {
      return String(arg);
    }
  }
  return String(arg);
}

function createLogEntry(type: LogLevel, args: unknown[]): LogEntry {
  return {
    type,
    message: args.map(formatArg).join(" "),
    timestamp: Date.now(),
  };
}

function broadcastToClients(message: WSMessage): void {
  const payload = JSON.stringify(message);
  for (const ws of wsClients) {
    try {
      ws.send(payload);
    } catch {
      // Client disconnected
    }
  }
}

function createSandboxedConsole(logs: LogEntry[]): Console {
  const logMethod =
    (type: LogLevel) =>
    (...args: unknown[]) => {
      const entry = createLogEntry(type, args);
      logs.push(entry);
      broadcastToClients({ type, message: entry.message });
    };

  return {
    log: logMethod("log"),
    info: logMethod("info"),
    warn: logMethod("warn"),
    error: logMethod("error"),
    debug: logMethod("log"),
    trace: logMethod("log"),
    dir: logMethod("log"),
    table: logMethod("log"),
    clear: () => {},
    count: () => {},
    countReset: () => {},
    group: () => {},
    groupCollapsed: () => {},
    groupEnd: () => {},
    time: () => {},
    timeEnd: () => {},
    timeLog: () => {},
    assert: () => {},
  } as Console;
}

async function executeCode(code: string): Promise<ExecuteResponse> {
  const logs: LogEntry[] = [];
  const startTime = performance.now();

  // Cleanup previous adapters and subscriptions
  for (const adapter of activeAdapters) {
    try {
      await adapter.disconnect();
    } catch {}
  }
  activeAdapters = [];

  for (const cleanup of activeSubscriptions) {
    try {
      cleanup();
    } catch {}
  }
  activeSubscriptions = [];

  const sandboxConsole = createSandboxedConsole(logs);

  // Wrapper classes that track created instances for cleanup
  class TrackedHyperliquidAdapter extends HyperliquidAdapter {
    constructor(config?: {
      httpUrl?: string;
      wsUrl?: string;
      testnet?: boolean;
    }) {
      super(config);
      activeAdapters.push(this);
    }
  }

  class TrackedLighterAdapter extends LighterAdapter {
    constructor(config?: { httpUrl?: string; wsUrl?: string }) {
      super(config);
      activeAdapters.push(this);
    }
  }

  class TrackedDexAggregator extends DexAggregator {
    constructor() {
      super();
    }
  }

  // Create async function from code
  const AsyncFunction = Object.getPrototypeOf(async () => {})
    .constructor as new (
    ...args: string[]
  ) => (...args: unknown[]) => Promise<unknown>;

  const fn = new AsyncFunction(
    "DexAggregator",
    "HyperliquidAdapter",
    "LighterAdapter",
    "console",
    code,
  );

  let result: unknown;
  let hasSubscription = false;
  let error: string | undefined;
  let stack: string | undefined;

  const EXECUTION_TIMEOUT = 30_000;
  const SUBSCRIPTION_WAIT = 5_000;

  try {
    const executionPromise = fn(
      TrackedDexAggregator,
      TrackedHyperliquidAdapter,
      TrackedLighterAdapter,
      sandboxConsole,
    );

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("Execution timeout (30s)")),
        EXECUTION_TIMEOUT,
      ),
    );

    result = await Promise.race([executionPromise, timeoutPromise]);

    // If code contains subscriptions, wait for streaming data
    if (/subscribe/i.test(code)) {
      hasSubscription = true;
      await new Promise<void>((resolve) =>
        setTimeout(resolve, SUBSCRIPTION_WAIT),
      );
    }
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    error = err.message;
    stack = err.stack;
  }

  const executionTime = performance.now() - startTime;

  return {
    logs,
    result: result ?? null,
    error,
    stack,
    streaming: hasSubscription,
    executionTime: Math.round(executionTime),
  };
}

async function handleExecute(req: Request): Promise<Response> {
  try {
    const body = (await req.json()) as ExecuteRequest;

    if (!body.code || typeof body.code !== "string") {
      return Response.json(
        { error: "Missing or invalid 'code' field" },
        { status: 400 },
      );
    }

    const response = await executeCode(body.code);
    return Response.json(response);
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    return Response.json(
      { error: err.message, stack: err.stack },
      { status: 500 },
    );
  }
}

function handleGetMarkets(url: URL): Response {
  const exchangeId = url.searchParams.get("exchange");

  if (!exchangeId) {
    return Response.json(
      { error: "Missing 'exchange' parameter" },
      { status: 400 },
    );
  }

  const exchange = exchanges.get(exchangeId);
  if (!exchange) {
    return Response.json(
      { error: `Exchange '${exchangeId}' not found` },
      { status: 404 },
    );
  }

  const markets = Array.from(exchange.markets.values());
  return Response.json({
    exchange: exchangeId,
    count: markets.length,
    markets,
  });
}

async function handleGetOrderBook(url: URL): Promise<Response> {
  const exchangeId = url.searchParams.get("exchange");
  const symbol = url.searchParams.get("symbol");

  if (!exchangeId) {
    return Response.json(
      { error: "Missing 'exchange' parameter" },
      { status: 400 },
    );
  }
  if (!symbol) {
    return Response.json(
      { error: "Missing 'symbol' parameter" },
      { status: 400 },
    );
  }

  const exchange = exchanges.get(exchangeId);
  if (!exchange) {
    return Response.json(
      { error: `Exchange '${exchangeId}' not found` },
      { status: 404 },
    );
  }

  try {
    const book = await exchange.fetchOrderBook(symbol);
    return Response.json(book);
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    return Response.json({ error: err.message }, { status: 500 });
  }
}

function handleWebSocketUpgrade(
  req: Request,
  server: Server<WSData>,
): Response | undefined {
  const upgraded = server.upgrade(req, {
    data: { id: crypto.randomUUID() },
  });

  if (!upgraded) {
    return new Response("WebSocket upgrade failed", { status: 400 });
  }

  return undefined;
}

async function initializeExchanges(): Promise<void> {
  console.log("⏳ Initializing exchanges...");

  try {
    const hyperliquid = new HyperliquidAdapter();
    const lighter = new LighterAdapter();

    await Promise.all([hyperliquid.connect(), lighter.connect()]);

    exchanges.set("hyperliquid", hyperliquid);
    exchanges.set("lighter", lighter);

    console.log(
      `✓ Loaded ${hyperliquid.markets.size} Hyperliquid + ${lighter.markets.size} Lighter markets`,
    );
  } catch (e) {
    console.error("❌ Failed to initialize exchanges:", e);
  }
}

// Initialize exchanges before starting server
await initializeExchanges();

const server = serve<WSData>({
  port: 3000,

  async fetch(req, server) {
    const url = new URL(req.url);
    const { pathname } = url;

    // Static files
    if (pathname === "/" || pathname === "/index.html") {
      return new Response(Bun.file("./packages/playground/ui/index.html"));
    }

    // WebSocket
    if (pathname === "/ws") {
      return handleWebSocketUpgrade(req, server);
    }

    // API routes
    if (pathname === "/api/execute" && req.method === "POST") {
      return handleExecute(req);
    }

    if (pathname === "/api/markets" && req.method === "GET") {
      return handleGetMarkets(url);
    }

    if (pathname === "/api/orderbook" && req.method === "GET") {
      return handleGetOrderBook(url);
    }

    // Stop subscriptions
    if (pathname === "/api/stop" && req.method === "POST") {
      console.log("[Playground] Stopping all subscriptions and adapters...");

      // Disconnect all user-created adapters
      for (const adapter of activeAdapters) {
        try {
          await adapter.disconnect();
          console.log(
            `[Playground] Disconnected tracked adapter ${adapter.id}`,
          );
        } catch {}
      }
      activeAdapters = [];

      // Cleanup active subscriptions
      for (const cleanup of activeSubscriptions) {
        try {
          cleanup();
        } catch {}
      }
      activeSubscriptions = [];

      // Disconnect and reconnect preloaded exchanges to clear WebSocket subscriptions
      for (const [id, exchange] of exchanges) {
        try {
          await exchange.disconnect();
          await exchange.connect();
          console.log(`[Playground] Reconnected ${id}`);
        } catch (e) {
          console.error(`[Playground] Failed to reconnect ${id}:`, e);
        }
      }

      return Response.json({
        status: "stopped",
        message: "Subscriptions cleared",
      });
    }

    // Health check
    if (pathname === "/api/health") {
      return Response.json({
        status: "ok",
        exchanges: Array.from(exchanges.keys()),
        connections: wsClients.size,
      });
    }

    return new Response("Not Found", { status: 404 });
  },

  websocket: {
    open(ws: ServerWebSocket<WSData>) {
      wsClients.add(ws);
      console.log(`[WS] Client connected (${wsClients.size} total)`);
    },

    close(ws: ServerWebSocket<WSData>) {
      wsClients.delete(ws);
      console.log(`[WS] Client disconnected (${wsClients.size} total)`);
    },

    message(_ws: ServerWebSocket<WSData>, _message: string | Buffer) {
      // Handle incoming messages if needed in the future
    },
  },
});

console.log(`
╔══════════════════════════════════════════════════════════════╗
║                 ⚡ Perp SDK Playground                        ║
╠══════════════════════════════════════════════════════════════╣
║  URL: http://localhost:${server.port}                             ║
║                                                              ║
║  API Endpoints:                                              ║
║  • POST /api/execute     - Execute code                      ║
║  • GET  /api/markets     - Get markets (?exchange=...)       ║
║  • GET  /api/orderbook   - Get orderbook (?exchange&symbol)  ║
║  • GET  /api/health      - Health check                      ║
║  • WS   /ws              - Real-time output streaming        ║
╚══════════════════════════════════════════════════════════════╝
`);
