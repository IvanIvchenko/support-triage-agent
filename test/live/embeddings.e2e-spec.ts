import { describe, expect, it } from 'vitest';

import { DEFAULT_MODEL_CACHE_DIR } from '../../src/config/constants.js';
import { foundByBoth, selectHits } from '../../src/domain/index.js';
import { TransformersEmbedder } from '../../src/embeddings/transformers.embedder.js';
import { createTestContainer } from '../support/helpers.js';

// Opt-in: LIVE=1 npm run test:live. Downloads the embedding model (about 25 MB) the first time. No API key needed.
describe.skipIf(!process.env.LIVE)('local embedding model', () => {
  const search = async (query: string) => {
    const container = await createTestContainer({ embedder: new TransformersEmbedder(DEFAULT_MODEL_CACHE_DIR) });
    const { rules } = await container.policies.loadSnapshot();
    return selectHits(await container.policySearch.search(query, rules));
  };
  const grounding = async (query: string) => (await search(query)).filter(foundByBoth).map((hit) => hit.ruleId);

  // The queries are questions as the classifier writes them: a bare refund request is not searched at all.
  it('finds the rule a question is about, and grounds the reply on it when both signals agree', async () => {
    expect(await grounding('How long do I have to return a defective item?')).toContain('R2');
    expect(await grounding('Are digital goods and software licenses refundable?')).toEqual(['R3']);
  });

  it('finds a rule by meaning alone when the customer uses other words, as a hint but not as grounding', async () => {
    const hits = await search('Is a parcel that has not arrived after three weeks covered?');
    expect(hits.map((hit) => hit.ruleId)).toContain('S2');
    expect(hits.filter(foundByBoth)).toEqual([]);
  });

  it('suggests nothing for words that mean nothing', async () => {
    expect(await search('qwxz plugh')).toEqual([]);
  });
});
