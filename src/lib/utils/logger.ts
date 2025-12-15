/**
 * Structured Logger Utility
 * 
 * Provides consistent, level-aware logging across the application.
 * Outputs JSON in production for better log aggregation.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogMeta {
  [key: string]: unknown;
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  [key: string]: unknown;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevel = (process.env.LOG_LEVEL || 'info') as LogLevel;
const isProduction = process.env.NODE_ENV === 'production';

/**
 * Format and output a log entry
 */
function formatLog(level: LogLevel, message: string, meta?: LogMeta): void {
  if (LOG_LEVELS[level] < LOG_LEVELS[currentLevel]) {
    return;
  }

  const timestamp = new Date().toISOString();
  const entry: LogEntry = {
    timestamp,
    level,
    message,
    ...meta,
  };

  if (isProduction) {
    // JSON format for production (better for log aggregation)
    console.log(JSON.stringify(entry));
  } else {
    // Human-readable format for development
    const prefix = getPrefix(level);
    const metaStr = meta && Object.keys(meta).length > 0 
      ? ` ${JSON.stringify(meta)}` 
      : '';
    console.log(`${prefix} [${timestamp}] ${message}${metaStr}`);
  }
}

/**
 * Get colored prefix for development logs
 */
function getPrefix(level: LogLevel): string {
  switch (level) {
    case 'debug':
      return '🔍 DEBUG';
    case 'info':
      return '📘 INFO ';
    case 'warn':
      return '⚠️  WARN ';
    case 'error':
      return '❌ ERROR';
  }
}

/**
 * Logger instance with level-based methods
 */
export const logger = {
  /**
   * Debug-level logging (development only by default)
   */
  debug: (message: string, meta?: LogMeta): void => {
    formatLog('debug', message, meta);
  },

  /**
   * Info-level logging
   */
  info: (message: string, meta?: LogMeta): void => {
    formatLog('info', message, meta);
  },

  /**
   * Warning-level logging
   */
  warn: (message: string, meta?: LogMeta): void => {
    formatLog('warn', message, meta);
  },

  /**
   * Error-level logging
   */
  error: (message: string, meta?: LogMeta): void => {
    formatLog('error', message, meta);
  },

  /**
   * Log with explicit level
   */
  log: (level: LogLevel, message: string, meta?: LogMeta): void => {
    formatLog(level, message, meta);
  },

  /**
   * Create a child logger with preset context
   */
  child: (context: LogMeta) => ({
    debug: (message: string, meta?: LogMeta) => 
      formatLog('debug', message, { ...context, ...meta }),
    info: (message: string, meta?: LogMeta) => 
      formatLog('info', message, { ...context, ...meta }),
    warn: (message: string, meta?: LogMeta) => 
      formatLog('warn', message, { ...context, ...meta }),
    error: (message: string, meta?: LogMeta) => 
      formatLog('error', message, { ...context, ...meta }),
  }),
};

/**
 * Create a logger for a specific module/component
 */
export function createLogger(component: string) {
  return logger.child({ component });
}

export default logger;
