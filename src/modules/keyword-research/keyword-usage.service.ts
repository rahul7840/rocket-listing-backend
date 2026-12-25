import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { createHash } from 'crypto';
import { Op } from 'sequelize';
import {
  EntitlementReason,
  EntitlementResult,
} from '../subscriptions/entitlement.types';
import { SubscriptionDeniedException } from '../subscriptions/exceptions/subscription-denied.exception';
import { KEYWORD_RESEARCH_FEATURE } from '../subscriptions/listing-pro-features';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { KeywordSearch, KeywordSearchKind } from './keyword-search.model';

const HOUR_MS = 60 * 60 * 1000;
/** The same search within this time opens the saved answer and uses nothing. */
export const REPEAT_FREE_MS = 24 * HOUR_MS;
/** A failed search is not counted against the plan, so failures get their own ceiling: each one still costs an AI call. */
export const MAX_FAILED_PER_HOUR = 10;

export interface KeywordUsage {
  /** null: unlimited. */
  limit: number | null;
  used: number | null;
  remaining: number | null;
  /** False when this was a repeat of a recent search. */
  counted: boolean;
}

export interface KeywordSearchInput {
  kind: KeywordSearchKind;
  platform: string;
  /** What the admin panel shows for it. */
  query: string;
  /** Everything that decides the answer. */
  input: unknown;
}

const usageOf = (s: EntitlementResult, counted: boolean): KeywordUsage => ({
  limit: s.limit,
  used: s.used,
  remaining: s.remaining,
  counted,
});

/** The plan's gate and counter around a keyword search, and its log. */
@Injectable()
export class KeywordUsageService {
  private readonly logger = new Logger(KeywordUsageService.name);
  /** Searches running now, so a double click is one search. */
  private readonly running = new Map<string, Promise<unknown>>();

  constructor(
    @InjectModel(KeywordSearch)
    private readonly searchModel: typeof KeywordSearch,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  /**
   * Runs `generate` for a user whose plan has keyword research and has some left this month (403 otherwise). A repeat
   * within a day is answered from the saved one, a failure gives the use back.
   */
  async run<T extends object>(
    userId: string,
    search: KeywordSearchInput,
    generate: () => Promise<{ reply: T; count: number }>,
  ): Promise<T & { usage: KeywordUsage }> {
    const inputHash = createHash('sha256')
      .update(JSON.stringify([search.kind, search.platform, search.input]))
      .digest('hex');
    const key = `${userId}:${inputHash}`;
    const same = this.running.get(key);
    if (same) return same as Promise<T & { usage: KeywordUsage }>;

    const job = this.start(userId, search, inputHash, generate).finally(() =>
      this.running.delete(key),
    );
    this.running.set(key, job);
    return job;
  }

  private async start<T extends object>(
    userId: string,
    search: KeywordSearchInput,
    inputHash: string,
    generate: () => Promise<{ reply: T; count: number }>,
  ): Promise<T & { usage: KeywordUsage }> {
    // The plan first: someone who went back to Free cannot open old answers here either.
    const standing = await this.subscriptions.checkLimit(
      userId,
      KEYWORD_RESEARCH_FEATURE,
    );
    if (
      !standing.allowed &&
      standing.reason !== EntitlementReason.LIMIT_REACHED
    ) {
      throw new SubscriptionDeniedException(standing);
    }

    const saved = await this.searchModel.findOne({
      where: {
        userId,
        inputHash,
        status: 'done',
        createdAt: { [Op.gt]: new Date(Date.now() - REPEAT_FREE_MS) },
      },
      order: [['createdAt', 'DESC']],
    });
    if (saved?.result) {
      return { ...(saved.result as T), usage: usageOf(standing, false) };
    }

    const failed = await this.searchModel.count({
      where: {
        userId,
        status: 'failed',
        createdAt: { [Op.gt]: new Date(Date.now() - HOUR_MS) },
      },
    });
    if (failed >= MAX_FAILED_PER_HOUR) {
      throw new HttpException(
        {
          code: 'TOO_MANY_FAILED',
          message: 'Too many failed searches. Please try again in an hour.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const use = await this.subscriptions.takeUse(
      userId,
      KEYWORD_RESEARCH_FEATURE,
    );
    const row = {
      userId,
      kind: search.kind,
      platform: search.platform,
      query: search.query.slice(0, 200),
      inputHash,
    };
    let made: { reply: T; count: number };
    try {
      made = await generate();
    } catch (error) {
      await use.giveBack();
      await this.log({ ...row, status: 'failed' });
      throw error;
    }
    await this.log({
      ...row,
      status: 'done',
      keywordsCount: made.count,
      result: made.reply,
    });
    await use.done();
    return { ...made.reply, usage: usageOf(use.standing, true) };
  }

  /** The seller has their answer either way: a log that could not be written must not take it from them. */
  private async log(row: object): Promise<void> {
    try {
      await this.searchModel.create({ ...row });
    } catch (error) {
      this.logger.error(
        'keyword search not logged',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
