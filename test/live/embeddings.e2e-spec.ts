import { describe, expect, it } from 'vitest';

import { DEFAULT_MODEL_CACHE_DIR } from '../../src/config/constants.js';
import { foundByBoth, selectHits } from '../../src/domain/index.js';
import { TransformersEmbedder } from '../../src/embeddings/transformers.embedder.js';
import { createTestContainer } from '../support/helpers.js';

describe.skipIf(!process.env.LIVE)('local embedding model', () => {
  const search = async (query: string) => {
    const container = await createTestContainer({ embedder: new TransformersEmbedder(DEFAULT_MODEL_CACHE_DIR) });
    const { rules } = await container.policies.loadSnapshot();
    return selectHits(await container.policySearch.search(query, rules));
  };
  const grounding = async (query: string) => (await search(query)).filter(foundByBoth).map((hit) => hit.ruleId);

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

  it('known limit: a shared word can ground the reply on the wrong rule, so both signals do not guarantee precision', async () => {
    const ebook = await search('Can I return an e-book I already downloaded?');
    expect(ebook.filter(foundByBoth).map((hit) => hit.ruleId)).toContain('R1');
    expect(ebook.find((hit) => hit.ruleId === 'R3')?.via).toEqual(['meaning']);

    const delivery = await grounding('How long will the refund take to arrive?');
    expect(delivery).toContain('R2');
  });
});
