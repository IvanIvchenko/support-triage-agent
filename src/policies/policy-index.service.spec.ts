import { describe, expect, it, vi } from 'vitest';

import { createTestContainer } from '../../test/support/helpers.js';
import { selectHits, type Embedder } from '../domain/index.js';
import { HashEmbedder } from '../embeddings/hash.embedder.js';

/** The hash embedder, counting how many texts it was asked to embed. */
function countingEmbedder() {
  const inner = new HashEmbedder();
  const embed = vi.fn((texts: readonly string[]) => inner.embed(texts));
  const embedder: Embedder = { name: inner.name, embed };
  return { embedder, embedded: () => embed.mock.calls.flatMap(([texts]) => texts) };
}

async function setup() {
  const { embedder, embedded } = countingEmbedder();
  const container = await createTestContainer({ embedder });
  const { rules } = await container.policies.loadSnapshot();
  const top = async (query: string) =>
    selectHits(await container.policySearch.search(query, rules)).map((h) => h.ruleId);
  return { container, rules, top, embedded };
}

describe('PolicyIndexService', () => {
  it('finds the seeded rule a customer is asking about, and nothing for words that mean nothing', async () => {
    const { top } = await setup();
    expect((await top('I bought a software license by mistake'))[0]).toBe('R3');
    expect(await top('qwxz plugh')).toEqual([]);
  });

  it('says which signal found a rule: the words, the meaning, or both', async () => {
    const { container, rules } = await setup();
    const hits = await container.policySearch.search('digital goods software licenses', rules);
    expect(hits[0]).toMatchObject({ ruleId: 'R3', via: ['meaning', 'words'] });
  });

  it('embeds every rule the first time and none again while the rules are unchanged', async () => {
    const { container, rules, embedded } = await setup();
    await container.policySearch.search('software license', rules);
    expect(embedded()).toHaveLength(rules.length + 1); // each rule once, and the query
    await container.policySearch.search('software license', rules);
    expect(embedded()).toHaveLength(rules.length + 2); // only the query
  });

  it('embeds again only the rule whose text changed, and finds it by its new words', async () => {
    const { container, top, embedded } = await setup();
    await top('refund');
    const before = embedded().length;
    await container.database('policy_rules').where({ id: 'R4' }).update({ text: 'Vouchers are never refundable.' });
    const changed = (await container.policies.loadSnapshot()).rules;
    expect(selectHits(await container.policySearch.search('voucher', changed))[0]?.ruleId).toBe('R4');
    expect(embedded().slice(before)).toEqual([expect.stringContaining('Vouchers'), 'voucher']);
  });

  it('forgets a rule that no longer exists', async () => {
    const { container, rules } = await setup();
    await container.policySearch.search('refund', rules);
    const without = rules.filter((rule) => rule.id !== 'R3');
    const hits = await container.policySearch.search('software license digital goods', without);
    expect(hits.map((hit) => hit.ruleId)).not.toContain('R3');
  });

  it('searches nothing, and says so, when there are no rules', async () => {
    const { container } = await setup();
    expect(await container.policySearch.search('refund', [])).toEqual([]);
  });

  it('does not mix vectors from another embedding model', async () => {
    const { container, rules } = await setup();
    await container.policySearch.search('software license', rules);
    const other = countingEmbedder();
    const container2 = await createTestContainer({
      database: container.database,
      embedder: { ...other.embedder, name: 'another-model' },
    });
    await container2.policySearch.search('software license', rules);
    expect(other.embedded()).toHaveLength(rules.length + 1); // every rule embedded again by the new model
  });
});
