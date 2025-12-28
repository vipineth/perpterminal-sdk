import Editor, { type OnMount } from "@monaco-editor/react";
import * as PerpSDK from "@perp-sdk/core";
import { type ClassValue, clsx } from "clsx";
import {
  Box,
  ChevronDown,
  ChevronRight,
  Play,
  Square,
  Terminal,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { CATEGORIES, EXAMPLES, type Example } from "./examples";
import { registerSdkMonacoTypes } from "./monaco-sdk";

interface Disconnectable {
  disconnect(): Promise<void>;
}

const activeConnections: Set<Disconnectable> = new Set();

async function disconnectAll(): Promise<number> {
  const count = activeConnections.size;
  const promises = Array.from(activeConnections).map(async (conn) => {
    try {
      await conn.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  });
  await Promise.all(promises);
  activeConnections.clear();
  return count;
}

function createTrackedSDK() {
  const tracked: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(PerpSDK)) {
    if (
      typeof value === "function" &&
      (key === "HyperliquidAdapter" ||
        key === "LighterAdapter" ||
        key === "DexAggregator")
    ) {
      tracked[key] = new Proxy(value, {
        construct(target, args) {
          const instance = new (
            target as new (
              ...a: unknown[]
            ) => Disconnectable
          )(...args);
          activeConnections.add(instance);
          return instance;
        },
      });
    } else {
      tracked[key] = value;
    }
  }

  return tracked;
}

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type LogType = "log" | "error" | "warn" | "info";

interface LogItem {
  key: string;
  value: unknown;
}

interface LogEntry {
  id: number;
  type: LogType;
  content: LogItem[];
  timestamp: number;
}

let itemKeyCounter = 0;
function generateKey(): string {
  return `item-${++itemKeyCounter}`;
}

function JsonValue({
  value,
  depth = 0,
  keyPrefix = "root",
}: {
  value: unknown;
  depth?: number;
  keyPrefix?: string;
}) {
  const [isExpanded, setIsExpanded] = useState(depth < 1);

  if (value === null) return <span className="text-gray-500">null</span>;
  if (value === undefined)
    return <span className="text-gray-500">undefined</span>;

  if (typeof value === "string") {
    return <span className="text-green-400">"{value}"</span>;
  }

  if (typeof value === "number") {
    return <span className="text-blue-300">{value}</span>;
  }

  if (typeof value === "boolean") {
    return <span className="text-yellow-300">{value ? "true" : "false"}</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-gray-400">[]</span>;

    return (
      <span>
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="inline-flex items-center hover:bg-gray-700 rounded"
        >
          {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          <span className="text-gray-400">Array({value.length})</span>
        </button>
        {isExpanded && (
          <div className="ml-4 border-l border-gray-700 pl-2">
            {value.map((item, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: Array indices are the natural keys for JSON arrays
              <div key={`${keyPrefix}-arr-${i}`} className="flex gap-1">
                <span className="text-gray-500">{i}:</span>
                <JsonValue
                  value={item}
                  depth={depth + 1}
                  keyPrefix={`${keyPrefix}-${i}`}
                />
              </div>
            ))}
          </div>
        )}
      </span>
    );
  }

  if (typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0)
      return <span className="text-gray-400">{"{}"}</span>;

    return (
      <span>
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="inline-flex items-center hover:bg-gray-700 rounded"
        >
          {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          <span className="text-gray-400">
            {"{"}...{"}"}
          </span>
        </button>
        {isExpanded && (
          <div className="ml-4 border-l border-gray-700 pl-2">
            {entries.map(([key, val]) => (
              <div key={`${keyPrefix}-obj-${key}`} className="flex gap-1">
                <span className="text-purple-300">{key}:</span>
                <JsonValue
                  value={val}
                  depth={depth + 1}
                  keyPrefix={`${keyPrefix}-${key}`}
                />
              </div>
            ))}
          </div>
        )}
      </span>
    );
  }

  return <span>{String(value)}</span>;
}

function LogContent({ content }: { content: LogItem[] }) {
  return (
    <span className="flex-1 border-l-2 pl-2 border-transparent hover:border-gray-700">
      {content.map((item, i) => (
        <span key={item.key}>
          {i > 0 && " "}
          {typeof item.value === "object" && item.value !== null ? (
            <JsonValue value={item.value} keyPrefix={item.key} />
          ) : (
            String(item.value)
          )}
        </span>
      ))}
    </span>
  );
}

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

const DEFAULT_CODE = EXAMPLES[0]?.code ?? "";

function App() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedExample, setSelectedExample] = useState(EXAMPLES[0]?.id || "");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const logIdRef = useRef(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExampleSelect = async (example: Example) => {
    const count = await disconnectAll();
    if (count > 0) {
      addLog("info", `⏹ Disconnected ${count} connection(s)`);
    }
    setSelectedExample(example.id);
    setCode(example.code);
    setIsDropdownOpen(false);
    setIsRunning(false);
  };

  const handleStop = async () => {
    const count = await disconnectAll();
    if (count > 0) {
      addLog("info", `⏹ Stopped and disconnected ${count} connection(s)`);
    } else {
      addLog("info", "⏹ Stopped (no active connections)");
    }
    setIsRunning(false);
  };

  const currentExample = EXAMPLES.find((e) => e.id === selectedExample);

  useEffect(() => {
    if (listRef.current && logs) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [logs]);

  const addLog = useCallback((type: LogType, ...args: unknown[]) => {
    setLogs((prev) => [
      ...prev,
      {
        id: ++logIdRef.current,
        type,
        content: args.map((value) => ({ key: generateKey(), value })),
        timestamp: Date.now(),
      },
    ]);
  }, []);

  const handleEditorDidMount: OnMount = (_editor, monaco) => {
    registerSdkMonacoTypes(monaco);
  };

  const runCode = async () => {
    setIsRunning(true);
    setLogs([]);
    addLog("info", "▶ Executing...");

    try {
      const safeConsole = {
        log: (...args: unknown[]) => addLog("log", ...args),
        error: (...args: unknown[]) => addLog("error", ...args),
        warn: (...args: unknown[]) => addLog("warn", ...args),
        info: (...args: unknown[]) => addLog("info", ...args),
        debug: (...args: unknown[]) => addLog("log", ...args),
        dir: (obj: unknown) => addLog("log", obj),
        table: (data: unknown) => addLog("log", data),
        time: () => {},
        timeEnd: () => {},
        clear: () => setLogs([]),
      };

      const trackedSDK = createTrackedSDK();
      const sdkExports = Object.keys(trackedSDK);
      const wrappedCode = `return (async (${sdkExports.join(", ")}, console) => { ${code} })(${sdkExports.map((k) => `SDK["${k}"]`).join(", ")}, console);`;
      const fn = new Function("SDK", "console", wrappedCode);
      await fn(trackedSDK, safeConsole);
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
      <div className="w-16 border-r border-gray-800 flex flex-col items-center py-4 gap-4 bg-[#252526]">
        <div className="p-2 bg-blue-600/20 rounded-lg text-blue-400">
          <Box size={24} />
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-12 border-b border-gray-800 flex items-center justify-between px-4 bg-[#2d2d2d]">
          <div className="flex items-center gap-4">
            <span className="font-semibold text-gray-200">Playground.ts</span>
            <div className="h-4 w-px bg-gray-700" />
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 rounded-md transition-colors"
              >
                <span className="text-gray-400">
                  {currentExample?.category}:
                </span>
                <span className="text-gray-200">{currentExample?.name}</span>
                <ChevronDown
                  size={14}
                  className={cn(
                    "text-gray-400 transition-transform",
                    isDropdownOpen && "rotate-180",
                  )}
                />
              </button>
              {isDropdownOpen && (
                <div className="absolute top-full left-0 mt-1 w-64 bg-[#2d2d2d] border border-gray-700 rounded-md shadow-xl z-50 max-h-80 overflow-auto">
                  {CATEGORIES.map((category) => (
                    <div key={category}>
                      <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-[#252526]">
                        {category}
                      </div>
                      {EXAMPLES.filter((e) => e.category === category).map(
                        (example) => (
                          <button
                            key={example.id}
                            type="button"
                            onClick={() => handleExampleSelect(example)}
                            className={cn(
                              "w-full text-left px-3 py-2 text-sm hover:bg-gray-700 transition-colors",
                              selectedExample === example.id
                                ? "text-blue-400 bg-blue-600/10"
                                : "text-gray-300",
                            )}
                          >
                            {example.name}
                          </button>
                        ),
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setLogs([])}
              variant="ghost"
              title="Clear Console"
            >
              <Trash2 size={16} />
            </Button>
            {isRunning ? (
              <Button onClick={handleStop} variant="danger" title="Stop">
                <Square size={14} />
                Stop
              </Button>
            ) : (
              <Button onClick={runCode} title="Run">
                <Play size={16} />
                Run
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 flex min-h-0">
          <div className="flex-1 w-1/2 border-r border-gray-800">
            <Editor
              height="100%"
              defaultLanguage="typescript"
              theme="vs-dark"
              path="file:///playground.ts"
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
              {logs.map((log) => (
                <div
                  key={log.id}
                  className={cn(
                    "flex gap-2 break-all",
                    log.type === "error" && "text-red-400",
                    log.type === "warn" && "text-yellow-400",
                    log.type === "info" && "text-blue-400",
                    log.type === "log" && "text-gray-300",
                  )}
                >
                  <span className="opacity-50 select-none shrink-0 w-[50px] text-[10px] pt-1">
                    {new Date(log.timestamp).toLocaleTimeString().split(" ")[0]}
                  </span>
                  <LogContent content={log.content} />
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
