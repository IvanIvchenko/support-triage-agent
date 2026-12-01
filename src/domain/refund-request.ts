import type { Ticket } from './ticket.js';

const MIN_QUOTE_CHARS = 6;
const WRAPPING = /^[\s"'“”‘’`.…,;:!?-]+|[\s"'“”‘’`.…,;:!?-]+$/g;

const normalise = (text: string): string => text.toLowerCase().replace(/\s+/g, ' ').replace(WRAPPING, '');

export function refundQuoteIsInTicket(ticket: Pick<Ticket, 'subject' | 'body'>, quote: string | null): boolean {
  if (quote === null) return false;
  const wanted = normalise(quote);
  if (wanted.length < MIN_QUOTE_CHARS) return false;
  return [ticket.subject, ticket.body].some((text) => normalise(text).includes(wanted));
}
