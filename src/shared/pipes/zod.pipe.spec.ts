import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { ZodPipe } from './zod.pipe.js';

const pipe = new ZodPipe(
  z.object({ action: z.enum(['approve', 'deny']), reviewer: z.string().trim().min(1) }),
  'review answer',
);

describe('ZodPipe', () => {
  it('returns the parsed value, with the schema defaults and trims applied', () => {
    expect(pipe.transform({ action: 'deny', reviewer: '  Maria ' })).toEqual({ action: 'deny', reviewer: 'Maria' });
  });

  it('rejects anything else with INVALID_REQUEST and says which fields are wrong', () => {
    expect(() => pipe.transform({ action: 'maybe', reviewer: '' })).toThrow(
      expect.objectContaining({
        code: 'INVALID_REQUEST',
        message: expect.stringMatching(/^Invalid review answer: action .*; reviewer /),
      }),
    );
  });

  it('rejects a missing body', () => {
    expect(() => pipe.transform(undefined)).toThrow(expect.objectContaining({ code: 'INVALID_REQUEST' }));
  });
});
