import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions } from 'sequelize';
import { normalizeIndianMobile } from '../users/mobile-number';
import {
  CreateWebsiteLeadDto,
  ListWebsiteLeadsQueryDto,
} from './dto/website-lead.dto';
import { WebsiteLead, WebsiteLeadStatus } from './models/website-lead.model';

/** Call-back requests for the website-building offer. Never deletes. */
@Injectable()
export class WebsiteLeadsService {
  constructor(
    @InjectModel(WebsiteLead)
    private readonly leadModel: typeof WebsiteLead,
  ) {}

  async create(dto: CreateWebsiteLeadDto): Promise<{ ok: true }> {
    const mobileNumber = normalizeIndianMobile(dto.mobileNumber);
    if (!mobileNumber) {
      throw new BadRequestException({
        code: 'INVALID_MOBILE_NUMBER',
        message: 'Enter a valid 10-digit Indian mobile number.',
      });
    }
    await this.leadModel.create({
      name: dto.name,
      mobileNumber,
      message: dto.message || null,
      sourcePath: dto.sourcePath || null,
    });
    return { ok: true };
  }

  async list(query: ListWebsiteLeadsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: WhereOptions = {};
    if (query.status) Object.assign(where, { status: query.status });

    const search = query.search?.trim();
    if (search) {
      const or: WhereOptions[] = [{ name: { [Op.iLike]: `%${search}%` } }];
      // Numbers are stored without spaces, however they are typed here.
      const digits = search.replace(/\D/g, '');
      if (digits) or.push({ mobileNumber: { [Op.like]: `%${digits}%` } });
      Object.assign(where, { [Op.or]: or });
    }

    const { rows, count } = await this.leadModel.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });
    return { data: rows, total: count, page, limit };
  }

  async setStatus(id: string, status: WebsiteLeadStatus): Promise<WebsiteLead> {
    const lead = await this.leadModel.findByPk(id);
    if (!lead) throw new NotFoundException('Request not found');
    return lead.update({ status });
  }
}
