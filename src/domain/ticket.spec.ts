import { describe, expect, it } from 'vitest';

import { classificationSchema, MAX_QUESTION_LENGTH, MAX_QUESTIONS } from './ticket.js';

const classification = {
  intent: 'refund_request',
  refundReason: 'defective',
  urgency: 'normal',
  orderIdMentioned: null,
  refundRequestQuote: null,
};
const parse = (extra: object) => classificationSchema.safeParse({ ...classification, ...extra });
const quoteOf = (refundRequestQuote: unknown) => {
  const result = parse({ questions: [], refundRequestQuote });
  expect(result.success).toBe(true);
  return result.data?.refundRequestQuote;
};
const questionsOf = (extra: object) => {
  const result = parse(extra);
  expect(result.success).toBe(true);
  return result.data?.questions;
};

describe('classification questions never fail a classification', () => {
  it('keeps the first few when there are too many', () => {
    expect(questionsOf({ questions: ['a?', 'b?', 'c?', 'd?'] })).toHaveLength(MAX_QUESTIONS);
  });

  it('shortens one that is too long', () => {
    expect(questionsOf({ questions: ['x'.repeat(MAX_QUESTION_LENGTH + 300)] })).toEqual([
      'x'.repeat(MAX_QUESTION_LENGTH),
    ]);
  });

  it('drops empty and blank ones, and trims the rest', () => {
    expect(questionsOf({ questions: ['', '   ', '  is it final sale?  '] })).toEqual(['is it final sale?']);
  });

  it('treats a missing or malformed field as no questions', () => {
    expect(questionsOf({})).toEqual([]);
    expect(questionsOf({ questions: 'is it final sale?' })).toEqual([]);
    expect(questionsOf({ questions: [1, 2] })).toEqual([]);
  });

  it('keeps the strings when only some elements are wrong', () => {
    expect(questionsOf({ questions: [1, 'is it final sale?', null] })).toEqual(['is it final sale?']);
  });

  it('still rejects a classification whose other fields are wrong', () => {
    expect(parse({ intent: 'nonsense', questions: [] }).success).toBe(false);
  });
});

describe('classification refund quote', () => {
  it('shortens one that is too long to a prefix, which is still a quote from the ticket', () => {
    expect(quoteOf('y'.repeat(900))).toBe('y'.repeat(500));
  });

  it('keeps null and short quotes as they are', () => {
    expect(quoteOf(null)).toBeNull();
    expect(quoteOf('refund me')).toBe('refund me');
  });
});
