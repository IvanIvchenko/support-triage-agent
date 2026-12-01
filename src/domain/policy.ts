import type { Order } from './order.js';

export const RULE = {
  ALREADY_REFUNDED: 'R6',
  IDENTITY: 'R7',
  ORDER_STATUS: 'S1',
  OUT_OF_SCOPE: 'S3',
} as const;

export interface PolicyRule {
  id: string;
  title: string;
  text: string;
}

export const ruleNote = (rule: PolicyRule): string => `${rule.id} ${rule.title}: ${rule.text}`;

export interface CategoryRule {
  verdict: 'deny' | 'escalate';
  ruleId: string;
  reason: string;
}

export interface PolicyConfig {
  returnWindow: { days: number; ruleId: string };
  defectWindow: { days: number; ruleId: string };
  autoApproveLimit: { amount: number; ruleId: string };
  categoryRules: Partial<Record<Order['category'], CategoryRule>>;
}
