import type * as Monaco from "monaco-editor";

const sdkSources = import.meta.glob("../../perp-sdk/src/**/*.ts", {
	as: "raw",
	eager: true,
});

const valibotSources = import.meta.glob(
	"../../node_modules/valibot/dist/index.d.mts",
	{
		as: "raw",
		eager: true,
	},
);

const reconnectingWebsocketSources = import.meta.glob(
	"../../node_modules/reconnecting-websocket/*.ts",
	{
		as: "raw",
		eager: true,
	},
);

const PATH_PREFIX_RE = /^(\.\/|(\.\.\/)+)/;
const SDK_MARKER = "/packages/perp-sdk/";
const NODE_MODULES_MARKER = "/node_modules/";
const toVirtualPath = (path: string) => {
	if (path.startsWith("file://")) {
		return path;
	}

	const normalized = path.replace(/\\/g, "/");

	if (normalized.includes(SDK_MARKER)) {
		const [, rest] = normalized.split(SDK_MARKER);
		return `file:///perp-sdk/${rest}`;
	}

	if (normalized.includes(NODE_MODULES_MARKER)) {
		const [, rest] = normalized.split(NODE_MODULES_MARKER);
		return `file:///node_modules/${rest}`;
	}

	return `file:///${normalized.replace(PATH_PREFIX_RE, "")}`;
};

const GLOBAL_TYPES = `
declare const SDK: typeof import("@perp-sdk/core");

// Browser globals for playground environment
declare const console: {
	log(...args: unknown[]): void;
	error(...args: unknown[]): void;
	warn(...args: unknown[]): void;
	info(...args: unknown[]): void;
	debug(...args: unknown[]): void;
	dir(obj: unknown): void;
	table(data: unknown): void;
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
	json(): Promise<unknown>;
	text(): Promise<string>;
}
`;

let isConfigured = false;

export function registerSdkMonacoTypes(monaco: typeof Monaco) {
	if (isConfigured) return;
	isConfigured = true;

	const moduleDetection =
		(monaco.languages.typescript as { ModuleDetectionKind?: { Force: number } })
			.ModuleDetectionKind?.Force ?? 3;

	monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
		target: monaco.languages.typescript.ScriptTarget.ESNext,
		module: monaco.languages.typescript.ModuleKind.ESNext,
		moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
		allowNonTsExtensions: true,
		allowImportingTsExtensions: true,
		lib: ["esnext", "dom"],
		moduleDetection,
		baseUrl: "file:///",
		paths: {
			"@/*": ["perp-sdk/src/*"],
			"@perp-sdk/core": ["perp-sdk/src/index.ts"],
			"@perp-sdk/core/*": ["perp-sdk/src/*"],
			valibot: ["node_modules/valibot/dist/index.d.mts"],
			"reconnecting-websocket": [
				"node_modules/reconnecting-websocket/reconnecting-websocket.ts",
			],
		},
		strict: true,
		skipLibCheck: true,
	});

	monaco.languages.typescript.typescriptDefaults.setEagerModelSync(true);

	const addExtraLibs = (sources: Record<string, string>) => {
		for (const [path, content] of Object.entries(sources)) {
			monaco.languages.typescript.typescriptDefaults.addExtraLib(
				content,
				toVirtualPath(path),
			);
		}
	};

	addExtraLibs(sdkSources as Record<string, string>);
	addExtraLibs(reconnectingWebsocketSources as Record<string, string>);

	const valibotTypes = Object.values(valibotSources)[0];
	if (valibotTypes) {
		monaco.languages.typescript.typescriptDefaults.addExtraLib(
			valibotTypes,
			"file:///node_modules/valibot/dist/index.d.mts",
		);
	}

	monaco.languages.typescript.typescriptDefaults.addExtraLib(
		GLOBAL_TYPES,
		"file:///playground/globals.d.ts",
	);
}
