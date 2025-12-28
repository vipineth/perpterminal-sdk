import type * as Monaco from "monaco-editor";

interface TypeScriptLanguageService {
  typescriptDefaults: {
    setCompilerOptions(options: object): void;
    setEagerModelSync(value: boolean): void;
    addExtraLib(content: string, filePath: string): void;
  };
  ScriptTarget: { ESNext: number };
  ModuleKind: { ESNext: number };
  ModuleResolutionKind: { NodeJs: number };
}

const VIRTUAL_PATHS = {
  SDK_PREFIX: "file:///perp-sdk/",
  NODE_MODULES_PREFIX: "file:///node_modules/",
  GLOBALS: "file:///playground/globals.d.ts",
} as const;

const SDK_MARKER = "/packages/perp-sdk/";
const NODE_MODULES_MARKER = "/node_modules/";

const sdkSources = import.meta.glob("../../perp-sdk/src/**/*.ts", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const valibotTypes = import.meta.glob(
  "../../../node_modules/valibot/dist/index.d.mts",
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

const reconnectingWebsocketTypes = import.meta.glob(
  "../../../node_modules/reconnecting-websocket/*.ts",
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

function toVirtualPath(absolutePath: string): string {
  if (absolutePath.startsWith("file://")) {
    return absolutePath;
  }

  const normalized = absolutePath.replace(/\\/g, "/");

  if (normalized.includes(SDK_MARKER)) {
    const rest = normalized.split(SDK_MARKER)[1];
    return `${VIRTUAL_PATHS.SDK_PREFIX}${rest}`;
  }

  if (normalized.includes(NODE_MODULES_MARKER)) {
    const rest = normalized.split(NODE_MODULES_MARKER)[1];
    return `${VIRTUAL_PATHS.NODE_MODULES_PREFIX}${rest}`;
  }

  return `file:///${normalized.replace(/^(\.\/|(\.\.\/)+)/, "")}`;
}

const GLOBAL_TYPES = `
declare const DexAggregator: typeof import("@perp-sdk/core").DexAggregator;
declare const HyperliquidAdapter: typeof import("@perp-sdk/core").HyperliquidAdapter;
declare const LighterAdapter: typeof import("@perp-sdk/core").LighterAdapter;

declare const console: {
  log(...args: any[]): void;
  error(...args: any[]): void;
  warn(...args: any[]): void;
  info(...args: any[]): void;
  debug(...args: any[]): void;
  dir(obj: any): void;
  table(data: any): void;
  time(label?: string): void;
  timeEnd(label?: string): void;
  clear(): void;
};

declare function setTimeout(callback: () => void, ms?: number): number;
declare function clearTimeout(id: number): void;
declare function setInterval(callback: () => void, ms?: number): number;
declare function clearInterval(id: number): void;
declare function fetch(url: string, init?: RequestInit): Promise<Response>;

interface RequestInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

interface Response {
  ok: boolean;
  status: number;
  json(): Promise<any>;
  text(): Promise<string>;
}
`;

let isConfigured = false;

export function registerSdkMonacoTypes(monaco: typeof Monaco): void {
  if (isConfigured) return;
  isConfigured = true;

  const ts = monaco.languages
    .typescript as unknown as TypeScriptLanguageService;

  ts.typescriptDefaults.setCompilerOptions({
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    moduleDetection: 3,
    allowNonTsExtensions: true,
    allowImportingTsExtensions: true,
    lib: ["esnext"],
    baseUrl: "file:///",
    paths: {
      "@perp-sdk/core": ["perp-sdk/src/index.ts"],
      "@perp-sdk/core/*": ["perp-sdk/src/*"],
      "@/*": ["perp-sdk/src/*"],
      valibot: ["node_modules/valibot/dist/index.d.mts"],
      "reconnecting-websocket": [
        "node_modules/reconnecting-websocket/reconnecting-websocket.ts",
      ],
    },
    strict: true,
    skipLibCheck: true,
    noEmit: true,
  });

  ts.typescriptDefaults.setEagerModelSync(true);

  for (const [path, content] of Object.entries(sdkSources)) {
    ts.typescriptDefaults.addExtraLib(content, toVirtualPath(path));
  }

  for (const [path, content] of Object.entries(reconnectingWebsocketTypes)) {
    ts.typescriptDefaults.addExtraLib(content, toVirtualPath(path));
  }

  const valibotContent = Object.values(valibotTypes)[0];
  if (valibotContent) {
    ts.typescriptDefaults.addExtraLib(
      valibotContent,
      `${VIRTUAL_PATHS.NODE_MODULES_PREFIX}valibot/dist/index.d.mts`,
    );
  }

  ts.typescriptDefaults.addExtraLib(GLOBAL_TYPES, VIRTUAL_PATHS.GLOBALS);
}
