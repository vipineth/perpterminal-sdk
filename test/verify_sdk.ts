import {
	DexAggregator,
	HyperliquidAdapter,
	LighterAdapter,
} from "../src/index";

async function main() {
	console.log("--- Starting SDK Verification ---");

	// 1. Initialize Aggregator
	const agg = new DexAggregator();

	// 2. Register Adapters
	console.log("Registering adapters...");
	agg.register(new HyperliquidAdapter());
	agg.register(new LighterAdapter());

	// 3. Connect
	console.log("Connecting to exchanges...");
	await agg.connect();

	// 4. Subscribe to Aggregated Data
	// Note: Hyperliquid uses 'BTC', Lighter uses 'WBTC-USDC' (or similar, need to check loaded markets if possible, or just guess common ones)
	// For this test we'll try a common symbol if we can find one, or separate calls if needed.
	// The user example showed: await agg.subscribe('BTC', ...)
	// But our aggregator simple implementation relies on exact match or 'base' match.

	console.log("Subscribing to BTC...");
	await agg.subscribe("BTC", (ticker) => {
		console.log(`[${ticker.exchange}] ${ticker.symbol}: $${ticker.last}`);
	});

	// Keep alive for a bit to see updates
	await new Promise((resolve) => setTimeout(resolve, 5000));

	console.log("--- verification complete (disconnecting) ---");
	// In a real app we'd close connections properly, but adapters might not expose disconnect on aggregator yet?
	// Aggregator has connect() but maybe not disconnect().
	// Let's check if we can shut down cleanly or just exit.
	process.exit(0);
}

main().catch((err) => {
	console.error("Fatal Error:", err);
	process.exit(1);
});
