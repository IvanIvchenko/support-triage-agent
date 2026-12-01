import type { PolicyRule } from './policy.js';

export interface RuleHit {
  ruleId: string;
  score: number;
  via: readonly Signal[];
}
export type Signal = 'meaning' | 'words';

export const MIN_SIMILARITY = 0.35;
export const MAX_HITS = 3;
const RRF_K = 60;

export function fuseRankings(lists: Partial<Record<Signal, readonly string[]>>): RuleHit[] {
  const fused = new Map<string, { score: number; via: Signal[] }>();
  for (const [signal, ids] of Object.entries(lists) as [Signal, readonly string[]][]) {
    ids.forEach((ruleId, rank) => {
      const entry = fused.get(ruleId) ?? { score: 0, via: [] };
      entry.score += 1 / (RRF_K + rank + 1);
      entry.via.push(signal);
      fused.set(ruleId, entry);
    });
  }
  return [...fused]
    .map(([ruleId, entry]) => ({ ruleId, ...entry }))
    .sort((a, b) => b.score - a.score || a.ruleId.localeCompare(b.ruleId));
}

export function selectHits(hits: readonly RuleHit[], limit = MAX_HITS): RuleHit[] {
  return hits.slice(0, limit);
}

export const foundByBoth = (hit: RuleHit): boolean => hit.via.includes('meaning') && hit.via.includes('words');

const STOPWORDS = new Set(
  "the and for with this that have has had was were are you your our can could would should will not but all any from they them their what when where who how why about into than then there here been being its it's may must also only just very much more some such other over after before again out off too got get want need please hello thanks thank".split(
    ' ',
  ),
);

export function tokenize(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  return words
    .filter((word) => !STOPWORDS.has(word))
    .map((word) => word.replace(/(ing|ed|s)$/, (suffix) => (word.length - suffix.length >= 4 ? '' : suffix)));
}

const TITLE_WEIGHT = 2;
const KEYWORD_CUTOFF = 0.5;
const MAX_DOCUMENT_FREQUENCY_SHARE = 0.3;
const MIN_RULES_FOR_GENERIC_FILTER = 4;

interface RuleIndex {
  indexed: { rule: PolicyRule; title: Set<string>; body: Set<string> }[];
  documentFrequency: (token: string) => number;
  isDiscriminating: (token: string) => boolean;
}

function indexRules(rules: readonly PolicyRule[]): RuleIndex {
  const indexed = rules.map((rule) => ({
    rule,
    title: new Set(tokenize(rule.title)),
    body: new Set(tokenize(rule.text)),
  }));
  const documentFrequency = (token: string) =>
    indexed.filter((entry) => entry.title.has(token) || entry.body.has(token)).length;
  const isDiscriminating = (token: string) =>
    rules.length < MIN_RULES_FOR_GENERIC_FILTER ||
    documentFrequency(token) <= rules.length * MAX_DOCUMENT_FREQUENCY_SHARE;
  return { indexed, documentFrequency, isDiscriminating };
}

export function keywordRanking(rules: readonly PolicyRule[], query: string): string[] {
  const { indexed, documentFrequency, isDiscriminating } = indexRules(rules);
  const queryTokens = [...new Set(tokenize(query))].filter(isDiscriminating);

  const scored = indexed
    .map(({ rule, title, body }) => ({
      rule,
      score: queryTokens.reduce((sum, token) => {
        const weight = title.has(token) ? TITLE_WEIGHT : body.has(token) ? 1 : 0;
        return weight === 0 ? sum : sum + weight * Math.log(1 + rules.length / documentFrequency(token));
      }, 0),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.rule.id.localeCompare(b.rule.id));

  const best = scored[0]?.score ?? 0;
  return scored.filter((entry) => entry.score >= best * KEYWORD_CUTOFF).map((entry) => entry.rule.id);
}

export function pickRules(rules: readonly PolicyRule[], ids: readonly string[]): PolicyRule[] {
  const wanted = new Set(ids);
  return rules.filter((rule) => wanted.has(rule.id));
}

export function rulesOfHits(rules: readonly PolicyRule[], hits: readonly RuleHit[]): PolicyRule[] {
  const byId = new Map(rules.map((rule) => [rule.id, rule]));
  return hits.flatMap((hit) => byId.get(hit.ruleId) ?? []);
}

export function bestHits(lists: readonly (readonly RuleHit[])[]): RuleHit[] {
  const best = new Map<string, RuleHit>();
  for (const hit of lists.flat()) {
    const known = best.get(hit.ruleId);
    if (!known || hit.score > known.score || (hit.score === known.score && hit.via.length > known.via.length)) {
      best.set(hit.ruleId, hit);
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score || a.ruleId.localeCompare(b.ruleId));
}
