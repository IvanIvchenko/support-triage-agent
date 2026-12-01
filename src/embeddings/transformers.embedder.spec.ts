import { describe, expect, it, vi } from 'vitest';

import { EMBEDDING_DIMENSIONS, RETRY_AFTER_FAILURE_MS } from './constants.js';
import { TransformersEmbedder, type ExtractorLoader } from './transformers.embedder.js';

const vector = () => new Array<number>(EMBEDDING_DIMENSIONS).fill(0.1);

describe('TransformersEmbedder (with a stand-in for the model)', () => {
  it('loads the model once, on first use, and gives one vector per text', async () => {
    const load = vi.fn<ExtractorLoader>(async () => async (texts) => texts.map(vector));
    const embedder = new TransformersEmbedder('unused', load);
    expect(load).not.toHaveBeenCalled();
    expect(await embedder.embed(['a', 'b'])).toHaveLength(2);
    await embedder.embed(['c']);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not retry a failing load for a while, then tries again', async () => {
    let clock = 0;
    let broken = true;
    const load = vi.fn<ExtractorLoader>(async () => {
      if (broken) throw new Error('offline');
      return async (texts) => texts.map(vector);
    });
    const embedder = new TransformersEmbedder('unused', load, () => clock);

    await expect(embedder.embed(['a'])).rejects.toMatchObject({ code: 'EMBEDDING_FAILED' });
    await expect(embedder.embed(['a'])).rejects.toMatchObject({ code: 'EMBEDDING_FAILED' });
    expect(load).toHaveBeenCalledTimes(1); // the second call did not touch the network

    broken = false;
    clock = RETRY_AFTER_FAILURE_MS;
    expect(await embedder.embed(['a'])).toHaveLength(1);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('rejects vectors of the wrong size instead of storing them', async () => {
    const embedder = new TransformersEmbedder('unused', async () => async (texts) => texts.map(() => [1, 2, 3]));
    await expect(embedder.embed(['a'])).rejects.toMatchObject({ code: 'EMBEDDING_FAILED' });
  });
});
