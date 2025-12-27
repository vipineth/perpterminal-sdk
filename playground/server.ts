import { serve } from "bun";
import { createExchange } from "../src/index";
import type { IExchange } from "../src/index";

const exchanges: Record<string, IExchange> = {};

// Pre-load exchanges for the playground
try {
  exchanges['hyperliquid'] = await createExchange('hyperliquid', {});
  exchanges['lighter'] = await createExchange('lighter', {});
  
  await exchanges['hyperliquid'].connect();
  await exchanges['lighter'].connect();
} catch (e) {
  console.error("Error initializing exchanges:", e);
}

const server = serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url);

    // Serve UI
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(Bun.file("./playground/ui/index.html"));
    }

    // API: Get Markets
    if (url.pathname === "/api/markets") {
      const exchangeId = url.searchParams.get("exchange");
      if (!exchangeId || !exchanges[exchangeId]) {
        return new Response("Exchange not found", { status: 404 });
      }
      
      const markets = Array.from(exchanges[exchangeId].markets.values());
      return Response.json(markets);
    }

    // API: Get OrderBook
    if (url.pathname === "/api/orderbook") {
      const exchangeId = url.searchParams.get("exchange");
      const symbol = url.searchParams.get("symbol");
      
      if (!exchangeId || !exchanges[exchangeId]) return new Response("Exchange not found", { status: 404 });
      if (!symbol) return new Response("Symbol missing", { status: 400 });

      try {
        const book = await exchanges[exchangeId].fetchOrderBook(symbol);
        return Response.json(book); // This returns normalized + _raw
      } catch (e: any) {
        return new Response(e.message, { status: 500 });
      }
    }

    return new Response("Not Found", { status: 404 });
  },
});

console.log(`Playground running at http://localhost:${server.port}`);
