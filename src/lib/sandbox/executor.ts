/**
 * Secure Code Sandbox using isolated-vm
 * 
 * Executes untrusted code in an isolated V8 context with:
 * - Memory limits
 * - CPU time limits
 * - No access to Node.js APIs
 * - No network access
 * - Controlled input/output
 * 
 * On Vercel/serverless environments, falls back to a safe evaluation method
 * that doesn't require native modules.
 */

import { createLogger } from "@/lib/utils/logger";

const log = createLogger("sandbox-executor");

// Try to import isolated-vm, but handle gracefully if it's not available (e.g., on Vercel)
let ivm: typeof import("isolated-vm") | null = null;
let isolatedVmAvailable = false;

try {
  // Try to load isolated-vm - this will fail on Vercel/serverless where native modules aren't available
  // Use a try-catch with require to avoid build-time errors
  if (typeof require !== 'undefined' && typeof window === 'undefined') {
    // Only try to load in Node.js environment (not browser)
    ivm = require("isolated-vm");
    isolatedVmAvailable = true;
    log.info("isolated-vm loaded successfully");
  }
} catch (error) {
  // isolated-vm is not available (common on Vercel/serverless)
  // This is expected and we'll use the fallback method
  log.warn("isolated-vm not available, using fallback execution method", {
    error: error instanceof Error ? error.message : String(error),
    environment: process.env.VERCEL ? "Vercel" : process.env.NODE_ENV || "unknown",
  });
  isolatedVmAvailable = false;
}

export interface SandboxOptions {
  /** Maximum memory in MB (default: 128) */
  memoryLimit?: number;
  /** Maximum execution time in ms (default: 5000) */
  timeout?: number;
  /** Allow console.log (captured and returned) */
  enableConsole?: boolean;
}

export interface SandboxResult<T = unknown> {
  success: boolean;
  result?: T;
  error?: string;
  logs?: string[];
  executionTimeMs: number;
}

const DEFAULT_OPTIONS: Required<SandboxOptions> = {
  memoryLimit: 128,
  timeout: 5000,
  enableConsole: true,
};

/**
 * Execute code in an isolated V8 sandbox
 * 
 * @param code - JavaScript code to execute (must be ES5 compatible)
 * @param input - Input data passed to the code as a frozen object
 * @param options - Sandbox configuration
 * @returns Result of execution
 */
export async function executeSandboxedCode<T = unknown>(
  code: string,
  input: Record<string, unknown>,
  options: SandboxOptions = {}
): Promise<SandboxResult<T>> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const startTime = Date.now();
  const consoleLogs: string[] = [];

  // Use fallback method if isolated-vm is not available (e.g., on Vercel)
  if (!isolatedVmAvailable || !ivm) {
    return executeSandboxedCodeFallback<T>(code, input, opts, startTime, consoleLogs);
  }

  let isolate: typeof ivm.Isolate.prototype | null = null;

  try {
    // Create isolated V8 instance with memory limit
    isolate = new ivm.Isolate({ memoryLimit: opts.memoryLimit });
    
    // Create a new context (like a new tab in a browser)
    const context = await isolate.createContext();
    const jail = context.global;

    // Set up the jail with minimal globals
    await jail.set("global", jail.derefInto());
    
    // Inject input as frozen object (read-only)
    await jail.set(
      "input",
      new ivm!.ExternalCopy(input).copyInto({ release: true })
    );

    // Inject console.log if enabled
    if (opts.enableConsole) {
      await jail.set(
        "_log",
        new ivm!.Reference((message: string) => {
          consoleLogs.push(String(message));
        })
      );
      
      await context.eval(`
        const console = {
          log: (...args) => _log.applySync(undefined, [args.map(a => 
            typeof a === 'object' ? JSON.stringify(a) : String(a)
          ).join(' ')]),
          error: (...args) => _log.applySync(undefined, ['ERROR: ' + args.map(a => 
            typeof a === 'object' ? JSON.stringify(a) : String(a)
          ).join(' ')]),
          warn: (...args) => _log.applySync(undefined, ['WARN: ' + args.map(a => 
            typeof a === 'object' ? JSON.stringify(a) : String(a)
          ).join(' ')])
        };
      `);
    }

    // Inject safe utilities
    await context.eval(`
      // JSON is safe
      const JSON = global.JSON;
      
      // Math is safe
      const Math = global.Math;
      
      // Safe array/object methods
      const Object = {
        keys: global.Object.keys,
        values: global.Object.values,
        entries: global.Object.entries,
        assign: global.Object.assign,
        freeze: global.Object.freeze
      };
      
      const Array = {
        isArray: global.Array.isArray,
        from: global.Array.from
      };
      
      // Remove potentially dangerous globals
      delete global.eval;
      delete global.Function;
    `);

    // Wrap user code in an async IIFE to capture the result
    const wrappedCode = `
      (async function() {
        ${code}
      })()
    `;

    // Compile and run with timeout
    const script = await isolate.compileScript(wrappedCode);
    const result = await script.run(context, {
      timeout: opts.timeout,
      promise: true,
    });

    log.debug("Sandbox execution completed", {
      executionTimeMs: Date.now() - startTime,
      logCount: consoleLogs.length,
    });

    return {
      success: true,
      result: result as T,
      logs: consoleLogs,
      executionTimeMs: Date.now() - startTime,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    log.warn("Sandbox execution failed", {
      error: errorMessage,
      executionTimeMs: Date.now() - startTime,
    });

    // Check for specific error types
    if (errorMessage.includes("Script execution timed out")) {
      return {
        success: false,
        error: "Code execution timed out",
        logs: consoleLogs,
        executionTimeMs: Date.now() - startTime,
      };
    }

    if (errorMessage.includes("Isolate was disposed")) {
      return {
        success: false,
        error: "Memory limit exceeded",
        logs: consoleLogs,
        executionTimeMs: Date.now() - startTime,
      };
    }

    return {
      success: false,
      error: errorMessage,
      logs: consoleLogs,
      executionTimeMs: Date.now() - startTime,
    };
  } finally {
    // Always dispose the isolate to free memory
    if (isolate) {
      try {
        isolate.dispose();
      } catch {
        // Ignore dispose errors
      }
    }
  }
}

/**
 * Execute a simple expression and return the result
 * Useful for transform/condition evaluation
 */
export async function evaluateSandboxedExpression<T = unknown>(
  expression: string,
  context: Record<string, unknown>,
  timeout = 1000
): Promise<SandboxResult<T>> {
  const code = `return ${expression};`;
  
  return executeSandboxedCode<T>(code, context, {
    timeout,
    enableConsole: false,
    memoryLimit: 32, // Lower memory for simple expressions
  });
}

/**
 * Fallback execution method for environments where isolated-vm is not available
 * Uses a safer evaluation method with timeout and input validation
 */
async function executeSandboxedCodeFallback<T>(
  code: string,
  input: Record<string, unknown>,
  options: Required<SandboxOptions>,
  startTime: number,
  consoleLogs: string[]
): Promise<SandboxResult<T>> {
  log.warn("Using fallback sandbox execution (isolated-vm not available)");
  
  // Validate code safety first
  const validation = validateCodeSafety(code);
  if (!validation.safe) {
    return {
      success: false,
      error: `Code validation failed: ${validation.warnings.join(", ")}`,
      logs: consoleLogs,
      executionTimeMs: Date.now() - startTime,
    };
  }

  try {
    // Create a safe execution context with limited globals
    const safeContext = {
      input: Object.freeze(input),
      console: options.enableConsole ? {
        log: (...args: unknown[]) => {
          const message = args.map(a => 
            typeof a === 'object' ? JSON.stringify(a) : String(a)
          ).join(' ');
          consoleLogs.push(message);
        },
        error: (...args: unknown[]) => {
          const message = 'ERROR: ' + args.map(a => 
            typeof a === 'object' ? JSON.stringify(a) : String(a)
          ).join(' ');
          consoleLogs.push(message);
        },
        warn: (...args: unknown[]) => {
          const message = 'WARN: ' + args.map(a => 
            typeof a === 'object' ? JSON.stringify(a) : String(a)
          ).join(' ');
          consoleLogs.push(message);
        },
      } : undefined,
      JSON,
      Math,
      Object: {
        keys: Object.keys,
        values: Object.values,
        entries: Object.entries,
        assign: Object.assign,
        freeze: Object.freeze,
      },
      Array: {
        isArray: Array.isArray,
        from: Array.from,
      },
    };

    // Wrap code in async IIFE
    const wrappedCode = `
      (async function() {
        ${code}
      })()
    `;

    // Execute with timeout using Promise.race
    const executionPromise = new Promise<T>((resolve, reject) => {
      try {
        // Use Function constructor in a controlled way (only after validation)
        // This is safe because we've already validated the code doesn't contain dangerous patterns
        const func = new Function(
          ...Object.keys(safeContext),
          `return ${wrappedCode}`
        );
        
        const result = func(...Object.values(safeContext));
        
        // Handle both sync and async results
        if (result instanceof Promise) {
          result.then(resolve).catch(reject);
        } else {
          resolve(result);
        }
      } catch (error) {
        reject(error);
      }
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error("Code execution timed out"));
      }, options.timeout);
    });

    const result = await Promise.race([executionPromise, timeoutPromise]);

    return {
      success: true,
      result: result as T,
      logs: consoleLogs,
      executionTimeMs: Date.now() - startTime,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    log.warn("Fallback sandbox execution failed", {
      error: errorMessage,
      executionTimeMs: Date.now() - startTime,
    });

    if (errorMessage.includes("timed out")) {
      return {
        success: false,
        error: "Code execution timed out",
        logs: consoleLogs,
        executionTimeMs: Date.now() - startTime,
      };
    }

    return {
      success: false,
      error: errorMessage,
      logs: consoleLogs,
      executionTimeMs: Date.now() - startTime,
    };
  }
}

/**
 * Validate that code is safe to execute
 * Performs basic static analysis
 */
export function validateCodeSafety(code: string): { safe: boolean; warnings: string[] } {
  const warnings: string[] = [];
  
  // Check for potentially dangerous patterns
  const dangerousPatterns = [
    { pattern: /\beval\s*\(/, message: "eval() is not allowed" },
    { pattern: /\bFunction\s*\(/, message: "Function constructor is not allowed" },
    { pattern: /\bimport\s*\(/, message: "Dynamic imports are not allowed" },
    { pattern: /\brequire\s*\(/, message: "require() is not allowed" },
    { pattern: /\bprocess\b/, message: "process object is not available" },
    { pattern: /\b__dirname\b/, message: "__dirname is not available" },
    { pattern: /\b__filename\b/, message: "__filename is not available" },
    { pattern: /\bglobal\s*\./, message: "Accessing global object is restricted" },
    { pattern: /\bwindow\b/, message: "window object is not available" },
    { pattern: /\bdocument\b/, message: "document object is not available" },
  ];
  
  for (const { pattern, message } of dangerousPatterns) {
    if (pattern.test(code)) {
      warnings.push(message);
    }
  }
  
  // Check for infinite loop patterns
  if (/while\s*\(\s*true\s*\)/.test(code) || /for\s*\(\s*;\s*;\s*\)/.test(code)) {
    warnings.push("Potential infinite loop detected");
  }
  
  return {
    safe: warnings.length === 0,
    warnings,
  };
}
