import { CreateSalesLogDto } from './dto/sales.dto';
import { SalesService } from './sales.service';

const admin = { adminUserId: 'a1', name: 'Asha' };
const dto = (over: Partial<CreateSalesLogDto> = {}): CreateSalesLogDto => ({
  response: 'interested',
  channel: 'whatsapp',
  interests: ['website'],
  ...over,
});

describe('SalesService.add', () => {
  const setup = (user: unknown = { mobileNumber: '+919898909906' }) => {
    const create = jest.fn((row: Record<string, unknown>) =>
      Promise.resolve(row),
    );
    const service = new SalesService(
      { create } as never,
      { findByPk: () => Promise.resolve(user) } as never,
    );
    return { service, create };
  };

  it('works out contacted from the response and signs with the admin name', async () => {
    const { service } = setup();
    expect(await service.add('u1', dto(), admin)).toMatchObject({
      contacted: true,
      salesPerson: 'Asha',
      adminUserId: 'a1',
    });
    expect(
      await service.add(
        'u1',
        dto({ response: 'no_answer', salesPerson: 'Ravi' }),
        admin,
      ),
    ).toMatchObject({ contacted: false, salesPerson: 'Ravi' });
  });

  it('keeps no follow-up for someone who asked not to be contacted', async () => {
    const { service } = setup();
    expect(
      await service.add(
        'u1',
        dto({
          response: 'do_not_contact',
          followUpOn: '2026-12-30',
          followUpNote: 'call',
        }),
        admin,
      ),
    ).toMatchObject({ followUpOn: null, followUpNote: null });
  });

  it('refuses a user without a mobile number, and an unknown user', async () => {
    await expect(
      setup({ mobileNumber: null }).service.add('u1', dto(), admin),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      setup(null).service.add('u1', dto(), admin),
    ).rejects.toMatchObject({ status: 404 });
  });
});
