import { describe, expect, it } from 'vitest';

import {
  bestHits,
  foundByBoth,
  fuseRankings,
  keywordRanking,
  pickRules,
  rulesOfHits,
  selectHits,
  tokenize,
  type RuleHit,
} from './policy-search.js';
import type { PolicyRule } from './policy.js';

// A tiny rule set built by hand: no database involved.
const rules: PolicyRule[] = [
  { id: 'A1', title: 'Return window', text: 'Physical items may be refunded within 30 days of delivery.' },
  { id: 'A2', title: 'Digital goods', text: 'Software licenses are non-refundable once delivered.' },
  { id: 'A3', title: 'Final sale', text: 'Final sale items cannot be refunded or returned.' },
  { id: 'A4', title: 'Shipping delays', text: 'A late parcel may be refunded after a week.' },
  { id: 'A5', title: 'Tracking', text: 'Customers may see the tracking status of an order.' },
];
/** Rules about other things, so a word in two rules is rare enough to count. */
const fillers: PolicyRule[] = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map((id) => ({
  id,
  title: `Topic ${id}`,
  text: `About ${id}.`,
}));
const top = (query: string) => keywordRanking(rules, query);
const hit = (ruleId: string, score: number): RuleHit => ({ ruleId, score, via: ['meaning'] });

describe('tokenize', () => {
  it('lowercases, drops stopwords and short words, and trims -s / -ed / -ing', () => {
    expect(tokenize('The Items were REFUNDED, refunding refunds!')).toEqual(['item', 'refund', 'refund', 'refund']);
    expect(tokenize('the and you with')).toEqual([]);
    expect(tokenize('is it ok')).toEqual([]);
  });
});

describe('keywordRanking', () => {
  it('puts the rule matching the rare words first', () => {
    expect(top('my software license')[0]).toBe('A2');
    expect(top('where is my tracking status')[0]).toBe('A5');
    expect(top('the parcel is late')[0]).toBe('A4');
  });

  it('counts a title match for more than a body match', () => {
    const tied: PolicyRule[] = [
      { id: 'T1', title: 'Alpha', text: 'Mentions gamma in the body.' },
      { id: 'T2', title: 'Gamma', text: 'Mentions alpha in the body.' },
      ...fillers,
    ];
    expect(keywordRanking(tied, 'gamma')).toEqual(['T2', 'T1']);
  });

  it('ignores words found in most rules, since they cannot tell rules apart', () => {
    expect(top('refund')).toEqual([]); // "refund" appears in 4 of 5 rules
    expect(top('refund the software license')).toEqual(['A2']);
  });

  it('returns nothing for gibberish or stopword-only queries', () => {
    expect(top('zzzz qqqq')).toEqual([]);
    expect(top('the and you with this')).toEqual([]);
    expect(top('')).toEqual([]);
  });

  it('is deterministic and breaks ties by rule id', () => {
    const twins: PolicyRule[] = [
      { id: 'B2', title: 'Twin', text: 'identical zebra text' },
      { id: 'B1', title: 'Twin', text: 'identical zebra text' },
      ...fillers,
    ];
    expect(keywordRanking(twins, 'zebra')).toEqual(['B1', 'B2']);
    expect(top('late parcel')).toEqual(top('late parcel'));
  });

  it('does not filter generic words when the rule set is too small to judge', () => {
    const few = rules.slice(0, 3);
    expect(keywordRanking(few, 'refunded').length).toBeGreaterThan(0);
  });
});

describe('fuseRankings', () => {
  it('puts a rule both signals found above a rule only one found', () => {
    const fused = fuseRankings({ meaning: ['R6', 'R1', 'R3'], words: ['R3'] });
    expect(fused.map((entry) => entry.ruleId)).toEqual(['R3', 'R6', 'R1']);
    expect(fused[0]?.via).toEqual(['meaning', 'words']);
  });
  it('keeps the order of a single list, and breaks ties by rule id', () => {
    expect(fuseRankings({ meaning: ['B', 'A'] }).map((entry) => entry.ruleId)).toEqual(['B', 'A']);
    expect(fuseRankings({ meaning: ['B'], words: ['A'] }).map((entry) => entry.ruleId)).toEqual(['A', 'B']);
  });
  it('finds nothing when neither signal did', () => {
    expect(fuseRankings({ meaning: [], words: [] })).toEqual([]);
  });
});

describe('selectHits', () => {
  it('keeps the best hits in order, at most the limit', () => {
    const fused = fuseRankings({ meaning: ['A', 'B', 'C', 'D', 'E'], words: ['C'] });
    expect(selectHits(fused).map((entry) => entry.ruleId)).toEqual(['C', 'A', 'B']);
    expect(selectHits(fused, 2)).toHaveLength(2);
  });
  it('shows nothing for no hits', () => {
    expect(selectHits([])).toEqual([]);
  });
});

describe('foundByBoth', () => {
  it('is true only for a rule the words and the meaning both found', () => {
    const [both, one] = fuseRankings({ meaning: ['A', 'B'], words: ['A'] });
    expect(foundByBoth(both!)).toBe(true);
    expect(foundByBoth(one!)).toBe(false);
  });
});

describe('bestHits', () => {
  it('keeps each rule once with its best hit, best first', () => {
    const merged = bestHits([[hit('A1', 0.01), hit('A2', 0.03)], [hit('A1', 0.02)], []]);
    expect(merged.map((h) => [h.ruleId, h.score])).toEqual([
      ['A2', 0.03],
      ['A1', 0.02],
    ]);
  });
  it('is empty when no question found anything', () => {
    expect(bestHits([])).toEqual([]);
  });
});

describe('picking rules', () => {
  it('pickRules keeps rule order and ignores unknown ids', () => {
    expect(pickRules(rules, ['A3', 'A1', 'nope']).map((rule) => rule.id)).toEqual(['A1', 'A3']);
  });
  it('rulesOfHits follows the order of the hits', () => {
    expect(rulesOfHits(rules, [hit('A3', 0.9), hit('gone', 0.8), hit('A1', 0.7)]).map((rule) => rule.id)).toEqual([
      'A3',
      'A1',
    ]);
  });
});
