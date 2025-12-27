import { createExchange } from '../src/index';

async function main() {
  console.log('--- Starting Verification ---');

  // 1. Hyperliquid Verification
  try {
    console.log('\n[Hyperliquid] Connecting...');
    const hl = await createExchange('hyperliquid', {});
    await hl.connect();
    
    console.log('[Hyperliquid] Fetching BTC Book...');
    const book = await hl.fetchOrderBook('BTC');
    console.log('[Hyperliquid] Normalized Bids:', book.bids.slice(0, 1));
    console.log('[Hyperliquid] Raw Levels:', JSON.stringify(book._raw.levels[0][0])); // accessing _raw

  } catch (e) {
    console.error('[Hyperliquid] Error:', e);
  }

  // 2. Lighter Verification
  try {
    console.log('\n[Lighter] Connecting...');
    const lighter = await createExchange('lighter', {});
    await lighter.connect();

    console.log('[Lighter] Fetching USDC-ETH Book (stubbed as BTC)...');
    const book = await lighter.fetchOrderBook('BTC-USDC');
    console.log('[Lighter] Normalized Bids:', book.bids.slice(0, 1));
    console.log('[Lighter] Raw Bids:', book._raw.bids[0]);

  } catch (e) {
     console.error('[Lighter] Error:', e);
  }

  console.log('\n--- Verification Complete ---');
}

main();
