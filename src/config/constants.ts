export const DEFAULT_MODEL = 'claude-haiku-5-5';
export const DEFAULT_LLM_TIMEOUT_MS = 20_000;
export const DEFAULT_LLM_MAX_RETRIES = 2;
export const DEFAULT_LLM_RETRY_BASE_MS = 200;
export const DEFAULT_PORT = 3000;
export const DEFAULT_HOST = '127.0.0.1';
export const DEFAULT_BODY_LIMIT_BYTES = 16 * 1024;

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
export const DEFAULT_SERVER_DATABASE_PATH = 'data/store.db';

export const EMBEDDERS = ['local', 'hash'] as const;
export const DEFAULT_MODEL_CACHE_DIR = 'data/models';
