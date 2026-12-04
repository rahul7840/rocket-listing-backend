import { payoutWindow } from './payout-window';

const today = new Date('2026-12-03T12:00:00Z');

describe('payoutWindow', () => {
  it('ends today when the seller has a recent payout', () => {
    expect(payoutWindow(today, 30, '2026-11-20')).toEqual({
      from: '2026-11-04',
      to: '2026-12-03',
      endsAtLatestPayout: false,
    });
  });

  it('still ends today for a short period a recent seller has nothing in', () => {
    expect(payoutWindow(today, 7, '2026-11-20').to).toBe('2026-12-03');
  });

  it('counts a payout on the first of the last 30 days as recent', () => {
    expect(payoutWindow(today, 30, '2026-11-04').endsAtLatestPayout).toBe(
      false,
    );
  });

  it('ends on the latest payout when nothing is in the last 30 days', () => {
    expect(payoutWindow(today, 30, '2026-11-03')).toEqual({
      from: '2026-10-05',
      to: '2026-11-03',
      endsAtLatestPayout: true,
    });
  });

  it('ends every period on the same date, so longer periods contain shorter ones', () => {
    const [week, month, quarter] = [7, 30, 90].map((days) =>
      payoutWindow(today, days, '2026-09-18'),
    );
    expect([week.to, month.to, quarter.to]).toEqual(
      Array(3).fill('2026-09-18'),
    );
    expect(quarter.from < month.from && month.from < week.from).toBe(true);
  });

  it('shows payouts older than every period', () => {
    expect(payoutWindow(today, 7, '2025-01-10')).toEqual({
      from: '2025-01-04',
      to: '2025-01-10',
      endsAtLatestPayout: true,
    });
  });

  it('ends today when there is no latest payout to fall back to', () => {
    expect(payoutWindow(today, 90, null)).toEqual({
      from: '2026-09-05',
      to: '2026-12-03',
      endsAtLatestPayout: false,
    });
  });
});
