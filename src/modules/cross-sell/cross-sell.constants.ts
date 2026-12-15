/** What a cross-sell deal can cover. A deal can have several (a website and a POS). */
export const CROSS_SELL_SERVICES = [
  'website',
  'pos',
  'app',
  'automation',
  'design',
  'marketing',
  'other',
] as const;
export type CrossSellService = (typeof CROSS_SELL_SERVICES)[number];

export const CROSS_SELL_STATUSES = [
  'proposal',
  'in_progress',
  'delivered',
  'cancelled',
] as const;
export type CrossSellStatus = (typeof CROSS_SELL_STATUSES)[number];

/** ₹2 crore in paise: fits the INTEGER column with room to spare. */
export const CROSS_SELL_MAX_AMOUNT = 20_000_000_00;
