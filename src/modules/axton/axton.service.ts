import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, WhereOptions } from 'sequelize';
import { CreateContactInquiryDto } from './dto/create-contact-inquiry.dto';
import { ListContactInquiriesQueryDto } from './dto/list-contact-inquiries-query.dto';
import { AxtonContactInquiry } from './models/axton-contact-inquiry.model';

export interface InquiryRequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

/** Axton site: stores contact-form messages and lists them for the back office. Never deletes. */
@Injectable()
export class AxtonService {
  constructor(
    @InjectModel(AxtonContactInquiry)
    private readonly inquiryModel: typeof AxtonContactInquiry,
  ) {}

  async createInquiry(
    dto: CreateContactInquiryDto,
    meta: InquiryRequestMeta,
  ): Promise<{ ok: true; inquiryId: string }> {
    const isCustom = dto.budgetRange === 'custom';
    const row = await this.inquiryModel.create({
      name: dto.name,
      email: dto.email,
      company: dto.company,
      website: dto.website ? dto.website : null,
      message: dto.message,
      budgetRange: dto.budgetRange,
      customBudget:
        isCustom && dto.customBudget !== undefined
          ? dto.customBudget.toFixed(2)
          : null,
      timeline: dto.timeline,
      ipAddress: meta.ipAddress ? meta.ipAddress.slice(0, 64) : null,
      userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
    });
    return { ok: true, inquiryId: row.inquiryId };
  }

  async listInquiries(query: ListContactInquiriesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: WhereOptions = {};
    if (query.status) Object.assign(where, { status: query.status });

    const search = query.search?.trim();
    if (search) {
      const like = { [Op.iLike]: `%${search}%` };
      Object.assign(where, {
        [Op.or]: [
          { name: like },
          { email: like },
          { company: like },
          { website: like },
        ],
      });
    }

    const { rows, count } = await this.inquiryModel.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });
    return { data: rows, total: count, page, limit };
  }
}
