import { EMBEDDING_DIMENSIONS } from './constants.js';
import { tokenize, type Embedder } from '../domain/index.js';

/** FNV-1a: a small, stable string hash. */
function hash(word: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) value = Math.imul(value ^ word.charCodeAt(i), 0x01000193) >>> 0;
  return value;
}

/**
 * Offline embedder with no model: each word is hashed into one of 384 slots and the vector is scaled to length 1, so
 * texts that share words are close. It captures wording, not meaning, which makes it the stand-in for the real model
 * in tests and on a machine without a download (`EMBEDDER=hash`). Deterministic.
 */
export class HashEmbedder implements Embedder {
  public readonly name = 'hash';

  public async embed(texts: readonly string[]): Promise<number[][]> {
    return texts.map((text) => this.vector(text));
  }

  private vector(text: string): number[] {
    const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
    for (const word of tokenize(text)) {
      const slot = hash(word);
      const index = slot % EMBEDDING_DIMENSIONS;
      vector[index] = (vector[index] ?? 0) + ((slot >>> 16) & 1 ? 1 : -1);
    }
    const length = Math.hypot(...vector);
    return length === 0 ? vector : vector.map((value) => value / length);
  }
}
