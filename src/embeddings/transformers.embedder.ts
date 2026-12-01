import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';

import type { Embedder } from '../domain/index.js';
import { BusinessLogicError } from '../shared/errors/business-logic-error.js';
import { ErrorCodes } from '../shared/errors/error-codes.js';
import { Logger } from '../shared/logger/logger.js';
import { EMBEDDING_DIMENSIONS, LOCAL_MODEL, RETRY_AFTER_FAILURE_MS } from './constants.js';

type Extract = (texts: string[]) => Promise<number[][]>;
export type ExtractorLoader = () => Promise<Extract>;

const loadModel =
  (cacheDir: string): ExtractorLoader =>
  async () => {
    env.cacheDir = cacheDir;
    new Logger(TransformersEmbedder.name).log('loading the embedding model', { model: LOCAL_MODEL, cacheDir });
    const extractor = (await pipeline('feature-extraction', LOCAL_MODEL, {
      dtype: 'fp32',
    })) as unknown as FeatureExtractionPipeline;
    return async (texts) => (await extractor(texts, { pooling: 'mean', normalize: true })).tolist() as number[][];
  };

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
