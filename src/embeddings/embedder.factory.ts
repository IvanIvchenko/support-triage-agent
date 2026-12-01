import { HashEmbedder } from './hash.embedder.js';
import { TransformersEmbedder } from './transformers.embedder.js';
import type { ConfigService } from '../config/config.service.js';
import type { Embedder } from '../domain/index.js';

/** The local model, or the offline hash embedder when `EMBEDDER=hash`. */
export function createEmbedder(config: ConfigService): Embedder {
  return config.get('EMBEDDER') === 'hash'
    ? new HashEmbedder()
    : new TransformersEmbedder(config.get('MODEL_CACHE_DIR'));
}
