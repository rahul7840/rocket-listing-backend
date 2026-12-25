import { LISTING_FEATURE } from '../listings/listing.constants';
import {
  KEYWORD_RESEARCH_FEATURE,
  LISTING_IMAGES_FEATURE,
  LISTING_PRICE_FEATURE,
  LISTING_REPORT_FEATURE,
  LISTING_SCORE_FEATURE,
  LISTING_SUPPLIER_FEATURE,
} from '../subscriptions/listing-pro-features';

/** Plan feature: how many people the owner can add. A plan without it cannot have a team. */
export const TEAM_MEMBERS_FEATURE = 'team.members';

/** The plan a member gets while the owner's plan includes teams. */
export const TEAM_MEMBER_PLAN = 'MAX';

/** Plans at least as good as TEAM_MEMBER_PLAN: a member who has one of their own keeps it. */
export const PLANS_NOT_BELOW_MEMBER_PLAN: string[] = ['MAX', 'ROCKET'];

/** The website's built-in pictures (public/avatars), or the person's initials. */
export const TEAM_AVATARS = ['p1', 'p2', 'p3', 'p4', 'initials'] as const;

/**
 * Work that is counted per day for team members, so the owner can see it. Usage is otherwise only counted against a
 * plan's limit, and Max has none for these.
 */
export const TEAM_ACTIVITY_FEATURES: Record<string, string> = {
  [LISTING_FEATURE]: 'listings',
  [LISTING_SCORE_FEATURE]: 'scores',
  [LISTING_IMAGES_FEATURE]: 'images',
  [LISTING_PRICE_FEATURE]: 'estimates',
  [LISTING_REPORT_FEATURE]: 'reports',
  [LISTING_SUPPLIER_FEATURE]: 'suppliers',
  [KEYWORD_RESEARCH_FEATURE]: 'keywords',
};
