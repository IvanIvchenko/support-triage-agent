import { describe, expect, it } from 'vitest';

import { EMBEDDING_DIMENSIONS } from './constants.js';
import { HashEmbedder } from './hash.embedder.js';

const cosine = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * (b[i] ?? 0), 0);

describe('HashEmbedder', () => {
  const embedder = new HashEmbedder();

  it('gives vectors of the size the index expects, scaled to length 1, the same every time', async () => {
    const [first] = await embedder.embed(['refund for a defective item']);
    const [again] = await embedder.embed(['refund for a defective item']);
    expect(first).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(first).toEqual(again);
    expect(Math.hypot(...(first ?? []))).toBeCloseTo(1);
  });

  it('puts texts that share words closer than texts that share none', async () => {
    const [a, b, c] = await embedder.embed(['defective headphones refund', 'refund defective item', 'tracking status']);
    expect(cosine(a ?? [], b ?? [])).toBeGreaterThan(cosine(a ?? [], c ?? []));
  });

  it('gives a text with no usable words the zero vector, not a failure', async () => {
    const [empty] = await embedder.embed(['!!! ???']);
    expect(empty?.every((value) => value === 0)).toBe(true);
  });
});
