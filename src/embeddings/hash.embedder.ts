import { tokenize, type Embedder } from '../domain/index.js';
import { EMBEDDING_DIMENSIONS } from './constants.js';

function hash(word: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) value = Math.imul(value ^ word.charCodeAt(i), 0x01000193) >>> 0;
  return value;
}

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
