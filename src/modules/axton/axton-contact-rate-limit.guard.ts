import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';
import { AXTON_CONTACT_RATE_LIMIT } from './axton.constants';

/**
 * The contact form is open to anyone, and every submission is a row, so a script could fill the
 * table. This keeps one IP address to AXTON_CONTACT_RATE_LIMIT.max submissions per window. It lives
 * in this process's memory (one dyno), which is enough to stop casual abuse.
 */
@Injectable()
export class AxtonContactRateLimitGuard implements CanActivate {
  private readonly hits = new Map<string, number[]>();

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const { max, windowMs } = AXTON_CONTACT_RATE_LIMIT;

    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      this.hits.set(key, recent);
      throw new HttpException(
        'Too many messages from this address. Please try again in a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    this.hits.set(key, recent);

    // Keep the map small: drop addresses that have gone quiet.
    if (this.hits.size > 5000) {
      for (const [ip, times] of this.hits) {
        if (!times.some((t) => now - t < windowMs)) this.hits.delete(ip);
      }
    }
    return true;
  }
}
