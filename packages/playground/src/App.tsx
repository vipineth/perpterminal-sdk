import Editor, { type OnMount } from "@monaco-editor/react";
import * as SDK from "@perp-sdk/core";
import { type ClassValue, clsx } from "clsx";
import { Box, Play, Terminal, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";

// --- Utils ---
function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

// --- Types ---
type LogType = "log" | "error" | "warn" | "info";
interface LogEntry {
	type: LogType;
	content: unknown[];
	timestamp: number;
}

// --- Components ---

const variants = {
	primary: "bg-blue-600 hover:bg-blue-700 text-white",
	secondary: "bg-gray-700 hover:bg-gray-600 text-gray-200",
	danger: "bg-red-900/50 hover:bg-red-900/70 text-red-200",
	ghost: "hover:bg-gray-800 text-gray-400 hover:text-gray-200",
};

type ButtonProps = {
	children: React.ReactNode;
	onClick: () => void;
	className?: string;
	variant?: keyof typeof variants;
	disabled?: boolean;
	title?: string;
};

function Button({
	children,
	onClick,
	className,
	variant = "primary",
	disabled,
	title,
}: ButtonProps) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			title={title}
			className={cn(
				"px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-2",
				variants[variant],
				disabled && "opacity-50 cursor-not-allowed",
				className,
			)}
		>
			{children}
		</button>
	);
}

// --- Main App ---

const DEFAULT_CODE = `// Simple Hyperliquid Example
const { HyperliquidAdapter } = SDK;

async function main() {
  console.log("Initializing adapter...");
  const hl = new HyperliquidAdapter({ testnet: true });

  console.log("Connecting...");
  await hl.connect();
  
  console.log("Fetching Metadata...");
  const meta = await hl.getMeta();
  console.log("Universe Size:", meta.universe.length);
  console.log("First Asset:", meta.universe[0]);

  hl.disconnect();
  console.log("Disconnected.");
}

await main();`;

function App() {
	const [code, setCode] = useState(DEFAULT_CODE);
	const [logs, setLogs] = useState<LogEntry[]>([]);
	const [isRunning, setIsRunning] = useState(false);

	// Keep strict mode from double-invoking
	const listRef = useRef<HTMLDivElement>(null);

	// Auto-scroll logs
	useEffect(() => {
		if (listRef.current && logs) {
			listRef.current.scrollTop = listRef.current.scrollHeight;
		}
	}, [logs]);

	const addLog = useCallback((type: LogType, ...args: unknown[]) => {
		setLogs((prev) => [
			...prev,
			{
				type,
				content: args.map((arg) => {
					if (typeof arg === "object") {
						try {
							return JSON.stringify(arg, null, 2);
						} catch {
							return String(arg);
						}
					}
					return String(arg);
				}),
				timestamp: Date.now(),
			},
		]);
	}, []);

	const handleEditorDidMount: OnMount = (_editor, monaco) => {
		// Enable top-level await and other modern features
		monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
			target: monaco.languages.typescript.ScriptTarget.ESNext,
			module: monaco.languages.typescript.ModuleKind.ESNext,
			allowNonTsExtensions: true,
			lib: ["esnext", "dom"], // Standard libs
			moduleDetection: 3, // Force module detection
		});

		monaco.languages.typescript.typescriptDefaults.addExtraLib(
			`
			// Type Definitions for SDK

			interface MarketMetadata {
				id: string | number;
				symbol: string;
				base: string;
				quote: string;
				exchangeSpecificId: string | number;
				precision: { price: number; amount: number };
				limits?: { minSize?: number; minCost?: number; maxLeverage?: number; tickSize?: number; stepSize?: number };
				raw?: unknown;
			}

			interface UnifiedOrderBook {
				symbol: string;
				timestamp: number;
				bids: { price: string; size: string }[];
				asks: { price: string; size: string }[];
			}

			interface HyperliquidAdapter {
				markets: Map<string, MarketMetadata>;
				
				connect(): Promise<void>;
				disconnect(): Promise<void>;
				
				getMeta(): Promise<{ universe: any[] }>;
				
				fetchOrderBook(symbol: string): Promise<UnifiedOrderBook & { _raw: any }>;
			}

			declare const SDK: {
				HyperliquidAdapter: new (config?: { testnet?: boolean }) => HyperliquidAdapter;
				// Add other adapters if needed
			};

			declare const console: Console;
			`,
			"ts:filename/globals.d.ts",
		);
	};

	const runCode = async () => {
		setIsRunning(true);
		setLogs([]); // Clear previous logs
		addLog("info", "▶ Executing...");

		try {
			// Create a safe-ish scope
			const safeConsole = {
				log: (...args: unknown[]) => addLog("log", ...args),
				error: (...args: unknown[]) => addLog("error", ...args),
				warn: (...args: unknown[]) => addLog("warn", ...args),
				info: (...args: unknown[]) => addLog("info", ...args),
			};

			// Wrap code in an async IFFE
			// We use 'SDK' as a global injected variable
			const wrappedCode = `
                return (async (SDK, console) => {
                    ${code}
                })(SDK, console);
            `;

			// Function constructor allows executing strings as code
			const fn = new Function("SDK", "console", wrappedCode);

			await fn(SDK, safeConsole);

			addLog("info", "✔ Execution finished");
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : String(err);
			addLog("error", `Runtime Error: ${message}`);
			console.error(err);
		} finally {
			setIsRunning(false);
		}
	};

	return (
		<div className="flex h-screen w-full bg-[#1e1e1e] text-gray-300 overflow-hidden">
			{/* Sidebar (Simple for now) */}
			<div className="w-16 border-r border-gray-800 flex flex-col items-center py-4 gap-4 bg-[#252526]">
				<div className="p-2 bg-blue-600/20 rounded-lg text-blue-400">
					<Box size={24} />
				</div>
			</div>

			{/* Main Content */}
			<div className="flex-1 flex flex-col min-w-0">
				{/* Toolbar */}
				<div className="h-12 border-b border-gray-800 flex items-center justify-between px-4 bg-[#2d2d2d]">
					<div className="flex items-center gap-4">
						<span className="font-semibold text-gray-200">Playground.ts</span>
						<div className="h-4 w-px bg-gray-700" />
						<span className="text-xs text-gray-500">SDK v0.1.0</span>
					</div>
					<div className="flex items-center gap-2">
						<Button
							onClick={() => setLogs([])}
							variant="ghost"
							title="Clear Console"
						>
							<Trash2 size={16} />
						</Button>
						<Button
							onClick={runCode}
							disabled={isRunning}
							className={isRunning ? "opacity-75 cursor-wait" : ""}
						>
							<Play size={16} className={isRunning ? "animate-pulse" : ""} />
							{isRunning ? "Running..." : "Run"}
						</Button>
					</div>
				</div>

				{/* Workspace Split */}
				<div className="flex-1 flex min-h-0">
					{/* Editor */}
					<div className="flex-1 w-1/2 border-r border-gray-800">
						<Editor
							height="100%"
							defaultLanguage="typescript"
							theme="vs-dark"
							value={code}
							onChange={(val) => setCode(val || "")}
							onMount={handleEditorDidMount}
							options={{
								minimap: { enabled: false },
								fontSize: 14,
								padding: { top: 16 },
								fontFamily:
									"'JetBrains Mono', 'Fira Code', Consolas, monospace",
								automaticLayout: true,
							}}
						/>
					</div>

					{/* Output Panel */}
					<div className="flex-1 w-1/2 bg-[#1e1e1e] flex flex-col min-w-0">
						<div className="h-8 border-b border-gray-800 flex items-center px-4 bg-[#252526]">
							<span className="text-xs font-medium text-gray-400 flex items-center gap-2">
								<Terminal size={14} />
								CONSOLE
							</span>
						</div>
						<div
							ref={listRef}
							className="flex-1 overflow-auto p-4 font-mono text-sm space-y-1"
						>
							{logs.length === 0 && (
								<div className="text-gray-600 italic">
									No output yet. Hit Run to execute the code.
								</div>
							)}
							{logs.map((log, i) => (
								<div
									key={`${i + 1}-hello`}
									className={cn(
										"flex gap-2 break-all whitespace-pre-wrap",
										log.type === "error" && "text-red-400",
										log.type === "warn" && "text-yellow-400",
										log.type === "info" && "text-blue-400",
										log.type === "log" && "text-gray-300",
									)}
								>
									<span className="opacity-50 select-none shrink-0 w-[50px] text-[10px] pt-1">
										{new Date(log.timestamp).toLocaleTimeString().split(" ")[0]}
									</span>
									<span className="flex-1 border-l-2 pl-2 border-transparent hover:border-gray-700">
										{log.content.join(" ")}
									</span>
								</div>
							))}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

export default App;
