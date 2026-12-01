import { z } from 'zod';

import {
  DEFAULT_BODY_LIMIT_BYTES,
  DEFAULT_HOST,
  DEFAULT_LLM_MAX_RETRIES,
  DEFAULT_LLM_RETRY_BASE_MS,
  DEFAULT_LLM_TIMEOUT_MS,
  DEFAULT_MODEL,
  DEFAULT_MODEL_CACHE_DIR,
  DEFAULT_PORT,
  EMBEDDERS,
  LOG_LEVELS,
} from './constants.js';

const fromEnv = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema);

const flag = z.enum(['true', 'false', '1', '0']).transform((value) => value === 'true' || value === '1');

const environmentSchema = z.object({
  NODE_ENV: fromEnv(z.string().trim().default('development')),

  LOG_LEVEL: fromEnv(z.enum(LOG_LEVELS).default('info')),

  ANTHROPIC_API_KEY: fromEnv(z.string().trim().optional()),
  REQUIRE_LLM: fromEnv(flag.optional()),
  ANTHROPIC_MODEL: fromEnv(z.string().trim().default(DEFAULT_MODEL)),
  LLM_TIMEOUT_MS: fromEnv(z.coerce.number().int().positive().default(DEFAULT_LLM_TIMEOUT_MS)),
  LLM_MAX_RETRIES: fromEnv(z.coerce.number().int().min(0).default(DEFAULT_LLM_MAX_RETRIES)),
  LLM_RETRY_BASE_MS: fromEnv(z.coerce.number().int().min(0).default(DEFAULT_LLM_RETRY_BASE_MS)),

  EMBEDDER: fromEnv(z.enum(EMBEDDERS).default('local')),
  MODEL_CACHE_DIR: fromEnv(z.string().trim().default(DEFAULT_MODEL_CACHE_DIR)),

  DATABASE_PATH: fromEnv(z.string().trim().optional()),
  SEED_SAMPLE_ORDERS: fromEnv(flag.optional()),
  API_DOCS: fromEnv(flag.optional()),

  REVIEW_TOKEN: fromEnv(z.string().trim().min(16).optional()),

  HOST: fromEnv(z.string().trim().default(DEFAULT_HOST)),
  PORT: fromEnv(z.coerce.number().int().positive().default(DEFAULT_PORT)),
  BODY_LIMIT_BYTES: fromEnv(z.coerce.number().int().positive().default(DEFAULT_BODY_LIMIT_BYTES)),
});

export const configSchema = environmentSchema.transform((env) => {
  const production = env.NODE_ENV === 'production';
  return {
    ...env,
    REQUIRE_LLM: env.REQUIRE_LLM ?? production,
    SEED_SAMPLE_ORDERS: env.SEED_SAMPLE_ORDERS ?? !production,
    API_DOCS: env.API_DOCS ?? !production,
  };
});

export type Config = z.infer<typeof configSchema>;
