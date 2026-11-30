import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AxtonService } from './axton.service';
import { CreateContactInquiryDto } from './dto/create-contact-inquiry.dto';

const META = { ipAddress: '1.2.3.4', userAgent: 'jest' };

function build() {
  const create = jest.fn(async (values: Record<string, unknown>) => ({
    inquiryId: 'inq-1',
    ...values,
  }));
  const findAndCountAll = jest.fn().mockResolvedValue({ rows: [], count: 0 });
  const service = new AxtonService({ create, findAndCountAll } as any);
  return { service, create, findAndCountAll };
}

function dto(over: Record<string, unknown> = {}) {
  return plainToInstance(CreateContactInquiryDto, {
    name: '  Asha Verma ',
    email: ' Asha@Acme.com ',
    company: 'Acme',
    website: '',
    message: 'Copying orders from email into the ERP by hand.',
    budgetRange: '10k_30k',
    timeline: 'this_quarter',
    ...over,
  });
}

describe('AxtonService', () => {
  it('saves a contact message with trimmed, lower-cased fields and the request meta', async () => {
    const { service, create } = build();
    const input = dto();
    expect(await validate(input)).toHaveLength(0);

    const result = await service.createInquiry(input, META);

    expect(result).toEqual({ ok: true, inquiryId: 'inq-1' });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Asha Verma',
        email: 'asha@acme.com',
        website: null,
        budgetRange: '10k_30k',
        customBudget: null,
        timeline: 'this_quarter',
        ipAddress: '1.2.3.4',
        userAgent: 'jest',
      }),
    );
  });

  it('keeps the custom budget only when the custom range is chosen', async () => {
    const { service, create } = build();
    await service.createInquiry(
      dto({ budgetRange: 'custom', customBudget: 15000 }),
      META,
    );
    expect(create.mock.calls[0][0].customBudget).toBe('15000.00');

    await service.createInquiry(
      dto({ budgetRange: 'under_10k', customBudget: 15000 }),
      META,
    );
    expect(create.mock.calls[1][0].customBudget).toBeNull();
  });

  it('rejects a custom budget under $1,000 or missing', async () => {
    const low = await validate(
      dto({ budgetRange: 'custom', customBudget: 500 }),
    );
    expect(low.map((e) => e.property)).toContain('customBudget');

    const missing = await validate(dto({ budgetRange: 'custom' }));
    expect(missing.map((e) => e.property)).toContain('customBudget');
  });

  it('rejects an unknown budget range, timeline or a bad email', async () => {
    const errors = await validate(
      dto({ budgetRange: 'lots', timeline: 'someday', email: 'nope' }),
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'budgetRange',
      'email',
      'timeline',
    ]);
  });

  it('lists newest first with paging and a search across name, email, company and website', async () => {
    const { service, findAndCountAll } = build();
    const result = await service.listInquiries({
      page: 2,
      limit: 10,
      search: 'acme',
    });

    expect(result).toEqual({ data: [], total: 0, page: 2, limit: 10 });
    const args = findAndCountAll.mock.calls[0][0];
    expect(args.order).toEqual([['createdAt', 'DESC']]);
    expect(args.offset).toBe(10);
    expect(Object.getOwnPropertySymbols(args.where)).toHaveLength(1);
  });
});
