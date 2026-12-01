export const STEP = {
  VALIDATE: 'validate',
  LOAD_POLICIES: 'load_policies',
  SCAN_INJECTION: 'scan_injection',
  CLASSIFY: 'classify',
  GATHER: 'gather',
  CHECK_ELIGIBILITY: 'check_eligibility',
  DECIDE: 'decide',
  EXECUTE_REFUND: 'execute_refund',
  CITE_POLICIES: 'cite_policies',
  DRAFT_REPLY: 'draft_reply',
  FINALIZE: 'finalize',
  HUMAN_REVIEW: 'human_review',
  APPLY_REVIEW: 'apply_review',
  SEARCH_POLICIES: 'search_policies',
  LOOKUP_ORDER: 'lookup_order',
} as const;

export const TOOL = {
  LOAD_POLICY_SNAPSHOT: 'loadPolicySnapshot',
  SEARCH_POLICIES: 'searchPolicies',
  GET_POLICY_RULES: 'getPolicyRules',
  LOOKUP_ORDER: 'lookupOrder',
  RECORD_REFUND: 'recordRefund',
  CHECK_REFUND_ELIGIBILITY: 'checkRefundEligibility',
} as const;

export const QUOTABLE_DECISIONS: ReadonlySet<string> = new Set(['approve', 'deny', 'escalate']);

export const UNKNOWN_TICKET_ID = 'unknown';
export const MAX_TICKET_ID_LENGTH = 40;
