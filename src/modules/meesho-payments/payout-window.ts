export interface PayoutWindow {
  from: string;
  to: string;
  /** True when the seller has nothing recent, so the period ends on their newest synced payout instead of today. */
  endsAtLatestPayout: boolean;
}

export const toDateOnly = (date: Date): string =>
  date.toISOString().slice(0, 10);

/** First date of the `days`-day period that ends on `end` (both ends included). */
export const rangeStart = (end: Date, days: number): string => {
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return toDateOnly(start);
};

/** The default period. A seller with no payout this recent has every period end on their newest one. */
const RECENT_DAYS = 30;

/**
 * The dates a "last `days` days" request covers: normally the period ending today. When `latestPaymentDate` is older
 * than the last 30 days, the period ending on it, so a seller's synced payouts are not hidden just because they are
 * not recent. That is decided per seller, not per period, so 90 days always contains 30, and 30 contains 7.
 * Pass null to always end today.
 */
export function payoutWindow(
  today: Date,
  days: number,
  latestPaymentDate: string | null,
): PayoutWindow {
  const endsAtLatestPayout =
    !!latestPaymentDate && latestPaymentDate < rangeStart(today, RECENT_DAYS);
  const to = endsAtLatestPayout ? latestPaymentDate : toDateOnly(today);
  return { from: rangeStart(new Date(to), days), to, endsAtLatestPayout };
}
