import { createHash } from 'node:crypto';

import { TICKET_ID_PATTERN } from '../domain/index.js';

const EMAIL_DIGEST_CHARS = 16;

export function reviewKeyOf(raw: unknown): string | undefined {
  const { ticketId, customerEmail } = (raw ?? {}) as Record<string, unknown>;
  if (typeof ticketId !== 'string' || !TICKET_ID_PATTERN.test(ticketId)) return undefined;
  if (typeof customerEmail !== 'string' || customerEmail.length > 200 || !customerEmail.includes('@')) return undefined;
  const sender = createHash('sha256')
    .update(customerEmail.trim().toLowerCase())
    .digest('hex')
    .slice(0, EMAIL_DIGEST_CHARS);
  return `${ticketId}:${sender}`;
}
