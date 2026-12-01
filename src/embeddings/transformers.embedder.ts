import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';

import { EMBEDDING_DIMENSIONS, LOCAL_MODEL, RETRY_AFTER_FAILURE_MS } from './constants.js';
import type { Embedder } from '../domain/index.js';
import { BusinessLogicError } from '../shared/errors/business-logic-error.js';
import { ErrorCodes } from '../shared/errors/error-codes.js';
import { Logger } from '../shared/logger/logger.js';

type Extract = (texts: string[]) => Promise<number[][]>;
export type ExtractorLoader = () => Promise<Extract>;

/** Loads the real model into `cacheDir`; downloads it the first time. */
const loadModel =
  (cacheDir: string): ExtractorLoader =>
  async () => {
    env.cacheDir = cacheDir;
    new Logger(TransformersEmbedder.name).log('loading the embedding model', { model: LOCAL_MODEL, cacheDir });
    // The library's overloads are too many for the compiler to resolve; the task name fixes the type.
    const extractor = (await pipeline('feature-extraction', LOCAL_MODEL, {
      dtype: 'fp32',
    })) as unknown as FeatureExtractionPipeline;
    return async (texts) => (await extractor(texts, { pooling: 'mean', normalize: true })).tolist() as number[][];
  };

/**
 * A sentence-embedding model (all-MiniLM-L6-v2) running in this process. No API key and no per-call cost. The model
 * (about 25 MB) is downloaded on first use into `cacheDir`; after that it runs offline. Loaded once, on first use.
 * If it fails (no network on the first start), it is not tried again for a minute: a ticket must not wait on a
 * download that is failing, and the policy search it serves is only a suggestion.
 */
export class TransformersEmbedder implements Embedder {
  public readonly name = LOCAL_MODEL;
  private readonly logger = new Logger(TransformersEmbedder.name);
  private extract?: Promise<Extract>;
  private failed?: { at: number; error: BusinessLogicError };

  public constructor(
    cacheDir: string,
    private readonly load: ExtractorLoader = loadModel(cacheDir),
    private readonly now: () => number = Date.now,
  ) {}

  public async embed(texts: readonly string[]): Promise<number[][]> {
    if (this.failed && this.now() - this.failed.at < RETRY_AFTER_FAILURE_MS) throw this.failed.error;
    try {
      this.extract ??= this.load();
      const vectors = await (await this.extract)([...texts]);
      if (vectors.length !== texts.length || vectors.some((vector) => vector.length !== EMBEDDING_DIMENSIONS)) {
        throw new BusinessLogicError(
          `${LOCAL_MODEL} did not return ${EMBEDDING_DIMENSIONS} numbers for each text`,
          ErrorCodes.EMBEDDING_FAILED,
        );
      }
      this.failed = undefined;
      return vectors;
    } catch (error) {
      this.extract = undefined;
      const failure =
        error instanceof BusinessLogicError
          ? error
          : new BusinessLogicError(`The embedding model failed: ${String(error)}`, ErrorCodes.EMBEDDING_FAILED);
      this.failed = { at: this.now(), error: failure };
      this.logger.warn('embedding failed', { err: failure.message, retryInMs: RETRY_AFTER_FAILURE_MS });
      throw failure;
    }
  }
}
