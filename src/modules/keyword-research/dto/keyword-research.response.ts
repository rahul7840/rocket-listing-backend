export const KEYWORD_GROUPS = ['main', 'detail', 'buyer', 'local'] as const;
/** main: product type. detail: colour, fabric, cut, size, pack. buyer: who or what it is for. local: Hindi words in English letters. */
export type KeywordGroup = (typeof KEYWORD_GROUPS)[number];

export interface ResearchedKeyword {
  keyword: string;
  group: KeywordGroup;
  /** Every word of it is already in the suggested title. */
  inTitle: boolean;
}

/** Suggestions written by AI from the seller's own details. It holds no search volumes, because no marketplace gives them. */
export interface KeywordResearchResponse {
  keywords: ResearchedKeyword[];
  /** The strongest few of `keywords`, best first. */
  top: string[];
  title: string;
  description: string;
  /** Details worth adding, asked instead of guessed. */
  questions: string[];
  /** How many competitor links had a product name in them, and the links that did not. */
  competitorsUsed: number;
  competitorsSkipped: string[];
}
