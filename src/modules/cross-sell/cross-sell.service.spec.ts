import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { cleanWebsite, CrossSellService } from './cross-sell.service';
import { CreateCrossSellDealDto } from './dto/cross-sell-deal.dto';

function build(existing?: Record<string, unknown>) {
  const create = jest.fn(async (values: Record<string, unknown>) => ({
    crossSellDealId: 'deal-1',
    ...values,
  }));
  const update = jest.fn(async (values: Record<string, unknown>) => ({
    ...existing,
    ...values,
  }));
  const findByPk = jest
    .fn()
    .mockResolvedValue(existing ? { ...existing, update } : null);
  const destroy = jest.fn().mockResolvedValue(existing ? 1 : 0);
  const query = jest.fn();
  const service = new CrossSellService({
    create,
    findByPk,
    destroy,
    sequelize: { query },
  } as any);
  return { service, create, update, query };
}

function dto(over: Record<string, unknown> = {}) {
  return plainToInstance(CreateCrossSellDealDto, {
    clientName: ' Dotgol ',
    website: 'https://www.Dotgol.in/',
    project: 'Website + POS system',
    services: ['website', 'pos'],
    amount: 4000000,
    received: 4000000,
    wonAt: '2026-12-01',
    contactEmail: '',
    imageUrl: '',
    ...over,
  });
}

describe('CrossSellService', () => {
  it('saves a deal with a bare domain, blank fields as null, and today as the payment day', async () => {
    const { service, create } = build();
    const input = dto();
    expect(await validate(input)).toHaveLength(0);

    await service.create(input);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        clientName: 'Dotgol',
        website: 'dotgol.in',
        amount: 4000000,
        received: 4000000,
        status: 'in_progress',
        contactEmail: null,
        imageUrl: null,
        paidAt: new Date().toISOString().slice(0, 10),
      }),
    );
  });

  it('rejects unknown services, bad dates and non-http images', async () => {
    const errors = await validate(
      dto({
        services: ['website', 'crypto'],
        wonAt: '01/12/2026',
        imageUrl: 'javascript:alert(1)',
      }),
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'imageUrl',
      'services',
      'wonAt',
    ]);
  });

  it('refuses more received than the deal amount', async () => {
    const { service } = build();
    await expect(
      service.create(dto({ amount: 100, received: 200 })),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stamps today when an update brings in more money and keeps the date otherwise', async () => {
    const { service, update } = build({
      crossSellDealId: 'deal-1',
      amount: 4000000,
      received: 2000000,
    });
    await service.update('deal-1', { received: 4000000 });
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        received: 4000000,
        paidAt: new Date().toISOString().slice(0, 10),
      }),
    );

    await service.update('deal-1', { notes: 'Handed over' });
    expect(update.mock.lastCall?.[0]).not.toHaveProperty('paidAt');
  });

  it('404s for a deal that does not exist', async () => {
    const { service } = build();
    await expect(service.update('nope', { notes: 'x' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('puts the totals, months and services together', async () => {
    const { service, query } = build();
    query
      .mockResolvedValueOnce([{ earned: 4000000, pending: 0, deals: 1 }])
      .mockResolvedValueOnce([{ month: '2026-12', earned: 4000000, deals: 1 }])
      .mockResolvedValueOnce([
        { service: 'website', deals: 1, earned: 4000000 },
      ]);

    const summary = await service.summary();

    expect(summary).toMatchObject({
      earned: 4000000,
      monthly: [{ month: '2026-12', earned: 4000000 }],
      byService: [{ service: 'website' }],
    });
  });

  it('cleans websites to a bare domain', () => {
    expect(cleanWebsite('HTTPS://www.dotgol.in//')).toBe('dotgol.in');
    expect(cleanWebsite('shop.dotgol.in/pos')).toBe('shop.dotgol.in/pos');
  });
});
