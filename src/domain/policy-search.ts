import type { PolicyRule } from './policy.js';

/*
 * The policy search has two signals, merged. By meaning: the query and each rule are embedded and compared (cosine
 * similarity), which finds a rule even when the customer uses other words. By words: TF-IDF over the rule text, which
 * knows that "license" is rare and "refund" is in every rule. Each alone is wrong in a way the other is not: meaning
 * alone puts "already refunded" first for any refund message, so the search is run on the customer's questions,
 * not on the whole message, above a similarity floor; a rule is shown to the reply model only when both signals found it.
 */

/** A rule the search found. `score` is only comparable between hits of one search. */
export interface RuleHit {
  ruleId: string;
  score: number;
  /** Which signals found it. */
  via: readonly Signal[];
}
export type Signal = 'meaning' | 'words';

/**
 * By meaning, a rule must be at least this similar (cosine) to the question. Picked on the sample
 * tickets with the real model, and tight: 0.3 let one more off-topic rule in, and a rule the ticket is about can score
 * just under 0.35 (sample 03's digital-goods rule), in which case only the words find it.
 */
export const MIN_SIMILARITY = 0.35;
export const MAX_HITS = 3;
/** Reciprocal rank fusion: a rule scores 1 / (RRF_K + rank) in each list it appears in. */
const RRF_K = 60;

/** Merge ranked lists: a rule both found beats a rule only one found. Best first, ties by rule id. */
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

/** The best hits, at most `limit`. Weak ones are already gone: each signal cuts its own list before the merge. */
export function selectHits(hits: readonly RuleHit[], limit = MAX_HITS): RuleHit[] {
  return hits.slice(0, limit);
}

/** Found by both signals: the words name it and the meaning agrees. Only these are sure enough for a customer's reply. */
export const foundByBoth = (hit: RuleHit): boolean => hit.via.includes('meaning') && hit.via.includes('words');

const STOPWORDS = new Set(
  "the and for with this that have has had was were are you your our can could would should will not but all any from they them their what when where who how why about into than then there here been being its it's may must also only just very much more some such other over after before again out off too got get want need please hello thanks thank".split(
    ' ',
  ),
);

/** Lowercase words of 3+ letters, minus stopwords, with -s / -ed / -ing trimmed ("refunded" matches "refund"). */
export function tokenize(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  return words
    .filter((word) => !STOPWORDS.has(word))
    .map((word) => word.replace(/(ing|ed|s)$/, (suffix) => (word.length - suffix.length >= 4 ? '' : suffix)));
}

const TITLE_WEIGHT = 2;
/** A keyword hit must score at least this fraction of the best keyword hit. */
const KEYWORD_CUTOFF = 0.5;
/** Query words found in more than this share of the rules are treated as generic and ignored. */
const MAX_DOCUMENT_FREQUENCY_SHARE = 0.3;
/** With fewer rules than this, document frequencies are too noisy to filter on. */
const MIN_RULES_FOR_GENERIC_FILTER = 4;

interface RuleIndex {
  indexed: { rule: PolicyRule; title: Set<string>; body: Set<string> }[];
  documentFrequency: (token: string) => number;
  /** A word present in most rules ("refund") cannot tell them apart. */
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

/** Rules matching the query's words, best first. Ties break by rule id so the order is stable. */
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

/** The rules with these ids, in rule order. Unknown ids are ignored. */
export function pickRules(rules: readonly PolicyRule[], ids: readonly string[]): PolicyRule[] {
  const wanted = new Set(ids);
  return rules.filter((rule) => wanted.has(rule.id));
}

/** The rules the hits point at, in the order of the hits (best first). */
export function rulesOfHits(rules: readonly PolicyRule[], hits: readonly RuleHit[]): PolicyRule[] {
  const byId = new Map(rules.map((rule) => [rule.id, rule]));
  return hits.flatMap((hit) => byId.get(hit.ruleId) ?? []);
}

/** One list of hits from the search for each question: a rule keeps its best hit, best first, ties by rule id. */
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
