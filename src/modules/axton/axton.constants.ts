/**
 * Axton (axton-core-logic, the Axton marketing site) - the choices its contact form offers. The site
 * sends these codes, not the labels; keep both lists in step with src/routes/contact.tsx there.
 */
export const AXTON_BUDGET_RANGES = [
  'not_sure',
  'under_10k',
  '10k_30k',
  '30k_75k',
  '75k_plus',
  'custom',
] as const;
export type AxtonBudgetRange = (typeof AXTON_BUDGET_RANGES)[number];

export const AXTON_TIMELINES = [
  'exploring',
  'next_30_days',
  'this_quarter',
  'this_year',
] as const;
export type AxtonTimeline = (typeof AXTON_TIMELINES)[number];

/** A custom budget is in US dollars; the form asks for at least this much. */
export const AXTON_MIN_CUSTOM_BUDGET = 1000;
export const AXTON_MAX_CUSTOM_BUDGET = 100_000_000;

/** Public contact submissions allowed per IP address in one window. */
export const AXTON_CONTACT_RATE_LIMIT = { max: 5, windowMs: 10 * 60 * 1000 };
