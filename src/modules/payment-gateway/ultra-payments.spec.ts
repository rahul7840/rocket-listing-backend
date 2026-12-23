import { ConflictException } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PLAN_PRICING } from './plan-pricing';
import { BillingInterval, PaymentStatus } from './models/payment.model';

const FUTURE = new Date(Date.now() + 10 * 86_400_000);

function build(current: unknown, planCode = 'PRO') {
  const payment: any = {
    userId: 'u1',
    planCode,
    interval: BillingInterval.MONTHLY,
    amount: PLAN_PRICING[planCode].monthly.amount,
    fulfilledAt: null,
    update: jest.fn(function (this: any, patch: object) {
      return Promise.resolve(Object.assign(this, patch));
    }),
  };
  const subscriptions: any = {
    getCurrentSubscription: jest.fn().mockResolvedValue(current),
    assignPlan: jest.fn(),
    extendCurrentPeriod: jest.fn(),
  };
  const model: any = {
    findOne: jest.fn().mockResolvedValue(payment),
    sequelize: {
      transaction: (cb: (t: unknown) => unknown) =>
        cb({ LOCK: { UPDATE: 'UPDATE' } }),
    },
  };
  const service = new PaymentsService({} as any, model, subscriptions);
  return { service, payment, subscriptions };
}

describe('selling Ultra', () => {
  it('is priced at Rs 699 for 30 days and Rs 6,708 for 365', () => {
    expect(PLAN_PRICING.ROCKET).toEqual({
      monthly: { amount: 69900, days: 30 },
      yearly: { amount: 670800, days: 365 },
    });
  });

  it.each(['PRO', 'MAX'])('refuses %s to someone on Ultra', async (code) => {
    const { service } = build({
      plan: { code: 'ROCKET' },
      currentPeriodEnd: FUTURE,
    });
    await expect(service.assertKeepsUltra('u1', code)).rejects.toThrow(
      ConflictException,
    );
  });

  it('lets a dated Ultra renew, but not one without an end date', async () => {
    const dated = build({ plan: { code: 'ROCKET' }, currentPeriodEnd: FUTURE });
    await expect(
      dated.service.assertKeepsUltra('u1', 'ROCKET'),
    ).resolves.toBeUndefined();
    const open = build({ plan: { code: 'ROCKET' }, currentPeriodEnd: null });
    await expect(open.service.assertKeepsUltra('u1', 'ROCKET')).rejects.toThrow(
      'no end date',
    );
  });

  it("keeps Ultra when an old Pro autopay's charge arrives", async () => {
    const { service, payment, subscriptions } = build({
      plan: { code: 'ROCKET' },
      currentPeriodEnd: FUTURE,
    });
    await service.fulfill('order_1', 'pay_1');
    expect(subscriptions.assignPlan).not.toHaveBeenCalled();
    expect(subscriptions.extendCurrentPeriod).not.toHaveBeenCalled();
    expect(payment.status).toBe(PaymentStatus.PAID);
  });
});
