/** What the user said once the sales person got through. */
export const REACHED_RESPONSES = [
  'interested',
  'thinking',
  'needs_help',
  'not_interested',
  'do_not_contact',
] as const;
/** Why they did not get through. */
export const MISSED_RESPONSES = ['no_answer', 'wrong_number'] as const;
export const SALES_RESPONSES = [
  ...REACHED_RESPONSES,
  ...MISSED_RESPONSES,
] as const;
export type SalesResponse = (typeof SALES_RESPONSES)[number];

export const SALES_CHANNELS = ['whatsapp', 'call', 'other'] as const;
export type SalesChannel = (typeof SALES_CHANNELS)[number];

/** A Rocket Listing plan, or one of the cross-selling services (same codes as cross-sell.constants.ts). */
export const SALES_INTERESTS = [
  'rocket_plan',
  'website',
  'pos',
  'app',
  'automation',
  'design',
  'marketing',
  'other',
] as const;
export type SalesInterest = (typeof SALES_INTERESTS)[number];

/** `new`: nobody has written anything down yet. `contacted`: somebody got through, whatever the answer. */
export const LEAD_STATUSES = ['new', 'contacted', ...SALES_RESPONSES] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** `due`: today or already late. */
export const FOLLOW_UP_FILTERS = ['due', 'upcoming', 'any'] as const;
export type FollowUpFilter = (typeof FOLLOW_UP_FILTERS)[number];

/** After these there is nothing to follow up. */
export const CLOSED_RESPONSES: readonly SalesResponse[] = [
  'do_not_contact',
  'wrong_number',
];
