# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Development Commands

```bash
# Install dependencies
bun install

# Build all packages
bun run build

# Type check all packages
bun run typecheck

# Lint with Biome
bun run lint
bun run lint:fix

# Run playground dev server
bun run playground

# Run example script
bun run index.ts
```

## Architecture Overview

This is a **pnpm monorepo** for a Multi-DEX Aggregator SDK that provides a unified interface for perpetual DEX trading across Hyperliquid (L1 blockchain) and Lighter.xyz (zk-Rollup).

### Package Structure

- **`packages/perp-sdk`** (`@perp-sdk/core`) - Core SDK library with adapters and unified interface
- **`packages/playground`** - React/Vite web playground with Monaco editor for testing

### Core SDK Architecture (`packages/perp-sdk/src`)

```
src/
├── core/           # Exchange-agnostic utilities (NO exchange-specific logic here)
│   ├── types.ts    # IExchange interface, UnifiedTicker, UnifiedOrderBook, WithRaw<T>
│   ├── registry.ts # DexAggregator class
│   └── networking.ts, transport.ts, signing.ts, helpers.ts, nonce.ts
├── adapters/
│   ├── hyperliquid/  # Hyperliquid L1 adapter
│   └── lighter/      # Lighter.xyz zk-Rollup adapter
└── index.ts
```

### Key Design Patterns

1. **Adapter Pattern**: Each exchange implements `IExchange` interface
2. **DexAggregator Registry**: Central orchestrator that manages adapter instances
3. **Dual-Layer Data Model**: All responses include normalized data + `_raw` property preserving original exchange response
4. **Valibot Validation**: Schema validation with tree-shakeable pipelines

### Usage Pattern

```typescript
import { DexAggregator, HyperliquidAdapter, LighterAdapter } from '@perp-sdk/core';

const agg = new DexAggregator();
agg.register(new HyperliquidAdapter());
agg.register(new LighterAdapter());
await agg.connect();
```

## Exchange-Specific Notes

### Hyperliquid
- Uses integer indices for assets (e.g., `4` = SOL), not string symbols
- HTTP: `POST /info` for reads, `POST /exchange` for signed actions
- WebSocket requires active heartbeat (client sends ping)
- Returns HTTP 200 with error in payload - check `status` field

### Lighter.xyz
- Uses market IDs and account indices
- Requires account index lookup on initialization
- WebSocket uses passive heartbeat (server sends ping, client responds pong)
- ZK-proof signing for order placement

## Code Style

- **Runtime**: Bun (v1.2.16+) - chosen for I/O performance and native WebSocket
- **Formatter**: Biome with 2-space indentation, double quotes for JS/TS
- **Validation**: Valibot for schema validation
- **Types**: Use `string` for prices/amounts to avoid floating point errors
- **Comments**: Avoid unnecessary comments. Code should be self-documenting. Only add comments for non-obvious logic or external API quirks.

## React Best Practices

When writing React code, follow these rules:

1. **Keys**: Never use array index as key in `.map()`. Generate stable unique keys:
   ```typescript
   // Bad
   items.map((item, i) => <div key={i}>...)

   // Good - use unique ID from data
   items.map((item) => <div key={item.id}>...)

   // Good - pre-generate keys if data lacks IDs
   const itemsWithKeys = items.map(item => ({ key: generateKey(), value: item }));
   ```

2. **Null Safety**: Avoid non-null assertions (`!`). Use proper null checks:
   ```typescript
   // Bad
   document.getElementById("root")!

   // Good
   const root = document.getElementById("root");
   if (root) { ... }
   ```

3. **State Management**: Use `useRef` for values that don't trigger re-renders (counters, DOM refs, mutable values)

4. **Memoization**: Use `useCallback` for functions passed as props, `useMemo` for expensive computations

5. **Effect Cleanup**: Always return cleanup functions from `useEffect` when adding event listeners or subscriptions

6. **Component Structure**: Keep components focused and small. Extract reusable logic into custom hooks.
