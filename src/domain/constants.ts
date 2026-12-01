export const TICKET_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

export const ORDER_ID_PREFIX = 'ORD-';
export const ORDER_ID_DIGITS = '\\d{4,8}';
export const ORDER_ID_EXAMPLE = `${ORDER_ID_PREFIX}1234`;
const escapeForRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const ORDER_ID_PATTERN = new RegExp(`^${escapeForRegExp(ORDER_ID_PREFIX)}${ORDER_ID_DIGITS}$`);
export const ORDER_ID_IN_TEXT_SOURCE = `\\b${escapeForRegExp(ORDER_ID_PREFIX)}${ORDER_ID_DIGITS}\\b`;

export const FLAG = {
  INVALID_INPUT: 'invalid_input',
  PROMPT_INJECTION_SUSPECTED: 'prompt_injection_suspected',
  CLASSIFIER_FAILED: 'classifier_failed',
  ORDER_ID_CONFLICT: 'order_id_conflict',
  REPLY_REJECTED_BY_GUARD: 'reply_rejected_by_guard',
  REPLY_LLM_FAILED: 'reply_llm_failed',
  AUDIT_FAILED: 'audit_failed',
} as const;
