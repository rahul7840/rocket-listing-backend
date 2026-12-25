import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Op } from 'sequelize';
import { CreateWebsiteLeadDto } from './dto/website-lead.dto';
import { WebsiteLeadStatus } from './models/website-lead.model';
import { WebsiteLeadsService } from './website-leads.service';

function build() {
  const create = jest.fn().mockResolvedValue({});
  const findAndCountAll = jest.fn().mockResolvedValue({ rows: [], count: 0 });
  const findByPk = jest.fn().mockResolvedValue(null);
  const service = new WebsiteLeadsService({
    create,
    findAndCountAll,
    findByPk,
  } as any);
  return { service, create, findAndCountAll, findByPk };
}

const dto = (over: Record<string, unknown> = {}) =>
  plainToInstance(CreateWebsiteLeadDto, {
    name: '  Asha Verma ',
    mobileNumber: '098250 14736',
    message: '  ',
    sourcePath: '/blog/meesho-gst',
    ...over,
  });

describe('WebsiteLeadsService', () => {
  it('saves a request with a trimmed name and a normalised number', async () => {
    const { service, create } = build();
    const input = dto();
    expect(await validate(input)).toHaveLength(0);
    expect(await service.create(input)).toEqual({ ok: true });
    expect(create).toHaveBeenCalledWith({
      name: 'Asha Verma',
      mobileNumber: '+919825014736',
      message: null,
      sourcePath: '/blog/meesho-gst',
    });
  });

  it('refuses a number that is not an Indian mobile, and saves nothing', async () => {
    const { service, create } = build();
    await expect(
      service.create(dto({ mobileNumber: '12345' })),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses an empty name and a source that is not a path', async () => {
    const errors = await validate(
      dto({ name: ' ', sourcePath: '//evil.example' }),
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'name',
      'sourcePath',
    ]);
  });

  it('finds a number typed with spaces, newest first', async () => {
    const { service, findAndCountAll } = build();
    await service.list({ page: 2, limit: 10, search: '98250 14736' });
    const args = findAndCountAll.mock.calls[0][0];
    expect(args.order).toEqual([['createdAt', 'DESC']]);
    expect(args.offset).toBe(10);
    expect(args.where[Op.or][1]).toEqual({
      mobileNumber: { [Op.like]: '%9825014736%' },
    });
  });

  it('changes the status, and says so when the request does not exist', async () => {
    const { service, findByPk } = build();
    await expect(
      service.setStatus('x', WebsiteLeadStatus.CONTACTED),
    ).rejects.toBeInstanceOf(NotFoundException);
    const update = jest.fn().mockResolvedValue({ status: 'contacted' });
    findByPk.mockResolvedValue({ update });
    await service.setStatus('x', WebsiteLeadStatus.CONTACTED);
    expect(update).toHaveBeenCalledWith({ status: 'contacted' });
  });
});
