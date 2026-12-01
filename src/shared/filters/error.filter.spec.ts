import { ForbiddenException, HttpException, type ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { ErrorFilter } from './error.filter.js';

const run = (thrown: unknown) => {
  const send = vi.fn();
  const status = vi.fn((_code: number) => ({ send }));
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => ({ log: { error: vi.fn() } }) }),
  } as unknown as ArgumentsHost;
  new ErrorFilter().catch(thrown, host);
  return { status: status.mock.calls[0]?.[0], body: send.mock.calls[0]?.[0] };
};

describe('ErrorFilter client errors without a code', () => {
  it('names the status the exception carries, not a blanket BAD_REQUEST', () => {
    expect(run(new ForbiddenException('no'))).toEqual({ status: 403, body: { code: 'FORBIDDEN', message: 'no' } });
    expect(run(new HttpException('slow down', 429))).toEqual({
      status: 429,
      body: { code: 'CLIENT_ERROR', message: 'slow down' },
    });
  });

  it('keeps the framework code when the cause has one', () => {
    const cause = Object.assign(new Error('bad body'), { code: 'FST_ERR_CTP_INVALID_JSON_BODY' });
    expect(run(new HttpException('x', 400, { cause }))).toEqual({
      status: 400,
      body: { code: 'FST_ERR_CTP_INVALID_JSON_BODY', message: 'bad body' },
    });
  });
});
