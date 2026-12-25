import { KEYWORD_GROUPS, KeywordGroup } from './dto/keyword-research.response';

const set = (list: string): Set<string> => new Set(list.split(' '));

/** "top" and "free" are not here: they are a product ("top for women") and a size ("free size"). */
const FILLER = set(
  'best trending trendy latest new sale offer offers discount cheap cheapest premium branded online buy viral meesho flipkart amazon myntra',
);

/** Facts a wrong guess turns into a return. A word from here must be in the seller's own text. */
const FACT_WORDS = set(
  [
    // colours
    'black white red blue green yellow pink purple orange brown grey gray beige maroon navy gold golden silver cream peach lavender mustard teal turquoise olive rust wine magenta khaki',
    // materials
    'cotton silk satin velvet georgette chiffon rayon crepe linen denim polyester nylon wool woolen net lycra organza leather steel stainless plastic wooden wood glass ceramic brass copper silicone khadi viscose jute rubber microfiber',
    // occasions and uses
    'party wedding shaadi office formal casual ethnic festive festival diwali bridal summer winter gym school college travel daily',
    // claims
    'plain solid pure handmade waterproof leakproof lightweight breathable comfortable soft durable stretchable washable',
  ].join(' '),
);

/** Words sellers and buyers use for the same fact. */
const SAME: Record<string, string> = {
  gray: 'grey',
  woolen: 'wool',
  wooden: 'wood',
  gold: 'golden',
  shaadi: 'wedding',
  festival: 'festive',
};

const AUDIENCES = [
  set('women womens woman ladies lady girls girl'),
  set('men mens man gents boys boy'),
  set('kids kid baby children child boys boy girls girl'),
];

/** Words that do not make a keyword a different search. */
const JOINERS = set(
  'for with and of the in a ke ka ki wala wali wear use design cut colour color size print printed',
);
/** A single clothing size is a filter, not something people search. */
const SINGLE_SIZES = set('s m l');

/** The most each group may take before the others had their turn; empty places go to whatever is left. */
const SHARE: Record<KeywordGroup, number> = {
  main: 6,
  detail: 8,
  buyer: 6,
  local: 3,
};

/** Words that praise instead of telling. A sentence with one is left out of the description. */
const PRAISE = set(
  'perfect ideal elegant stylish beautiful gorgeous stunning amazing classic versatile comfortable must',
);

/** What the strict second look must give a keyword to be shown at all, and what one it skipped counts as. */
const MIN_TYPED = 2;
const UNMARKED = 3;

/** English words the model likes to call Hindi. */
const NOT_HINDI = set(
  'phone mobile case cover bottle bag top suit set shirt dress partywear',
);

/** Little words that make an English phrase a Hinglish one. */
const HINDI_JOINERS = set('ka ki ke aur wala wali wale');

/** A keyword that passed the rules, with the reviewer's mark when it has one. */
export interface Candidate {
  keyword: string;
  group: KeywordGroup;
  typed?: number;
}

interface Review {
  n?: unknown;
  sameProduct?: unknown;
  true?: unknown;
  typed?: unknown;
}

export const words = (text: string): string[] =>
  text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const canonical = (word: string): string => SAME[word] ?? word;
/** Enough to see "kurtis" and "kurti" as one word. */
export const stem = (word: string): string =>
  word.length > 3 && word.endsWith('s') && !word.endsWith('ss')
    ? word.slice(0, -1)
    : word;
/** Same words in any order, singular or plural, count as the same keyword. */
export const signature = (keyword: string): string =>
  [
    ...new Set(
      words(keyword)
        .filter((word) => !JOINERS.has(word))
        .map((word) => stem(canonical(word))),
    ),
  ]
    .sort()
    .join(' ');

/** Buyer words in their stemmed form, for lists that were already stemmed. */
const BUYER_STEMS = new Set(AUDIENCES.flatMap((a) => [...a].map(stem)));

const PRICE =
  /(?:₹|\brs\.?|\binr|\bprice|\bmrp)\s*(?:is|:|-|₹|rs\.?)?\s*(\d+)|(\d+)\s*(?:\/-|rs\b|rupees\b|inr\b)/gi;
const lowestPrice = (text: string): number | null => {
  const prices = [...text.matchAll(PRICE)].map((m) => Number(m[1] ?? m[2]));
  return prices.length ? Math.min(...prices) : null;
};

const isGuess = (word: string, stated: Set<string>): boolean =>
  FACT_WORDS.has(word) && !stated.has(canonical(word));
const statedWords = (sellerText: string): Set<string> =>
  new Set(words(sellerText).map(canonical));

/** A number the seller never gave, or a price below theirs. */
function hasUnstatedNumber(text: string, sellerText: string): boolean {
  const numbers = new Set(sellerText.match(/\d+/g) ?? []);
  const list = words(text);
  return list.some((word, i) => {
    const digits = word.match(/\d+/g);
    if (!digits) return false;
    if (list[i - 1] === 'under') {
      const price = lowestPrice(sellerText);
      return price === null || Number(word) < price;
    }
    return digits.some((digit) => !numbers.has(digit));
  });
}

/** For women when the seller said men, and so on. Nothing is refused when the seller did not say. */
function hasWrongAudience(text: string, sellerText: string): boolean {
  const seller = words(sellerText);
  const allowed = AUDIENCES.filter((a) => seller.some((word) => a.has(word)));
  if (!allowed.length) return false;
  return words(text).some(
    (word) =>
      AUDIENCES.some((a) => a.has(word)) && !allowed.some((a) => a.has(word)),
  );
}

/** Whether the text claims something about the product that the seller never gave. */
export function hasUnstatedFact(text: string, sellerText: string): boolean {
  const stated = statedWords(sellerText);
  return (
    words(text).some((word) => isGuess(word, stated)) ||
    hasUnstatedNumber(text, sellerText) ||
    hasWrongAudience(text, sellerText)
  );
}

const stemmed = (list: unknown): string[] =>
  (Array.isArray(list) ? list : [])
    .filter((name): name is string => typeof name === 'string')
    .map((name) => words(name).map(stem).join(' '))
    .filter(Boolean);

function groupOf(group: unknown, isHindi: boolean): KeywordGroup {
  if (isHindi) return 'local';
  return group !== 'local' && KEYWORD_GROUPS.includes(group as KeywordGroup)
    ? (group as KeywordGroup)
    : 'detail';
}

/**
 * Keeps the keywords that follow the rules, without repeats. The model does not always obey.
 * `productWords` name the product: a keyword without one finds something else. `hindiWords` decide what is "local",
 * because the model also files plain English there.
 */
export function cleanKeywords(
  raw: unknown,
  sellerText: string,
  vocabulary: { productWords?: unknown; hindiWords?: unknown } = {},
  existing: Candidate[] = [],
): Candidate[] {
  const kept = [...existing];
  const seen = new Set(existing.map((k) => signature(k.keyword)));
  const names = stemmed(vocabulary.productWords);
  const english = statedWords(sellerText);
  const hindi = new Set(
    stemmed(vocabulary.hindiWords).filter(
      (word) =>
        !english.has(word) && !BUYER_STEMS.has(word) && !NOT_HINDI.has(word),
    ),
  );
  for (const item of Array.isArray(raw) ? raw : []) {
    const entry = item as { keyword?: unknown; group?: unknown } | null;
    if (typeof entry?.keyword !== 'string') continue;
    const list = words(entry.keyword);
    const keyword = list.join(' ');
    if (list.length < 1 || list.length > 7 || keyword.length > 60) continue;
    if (list.some((word) => FILLER.has(word) || SINGLE_SIZES.has(word)))
      continue;
    if (hasUnstatedFact(keyword, sellerText)) continue;
    const stems = ` ${list.map(stem).join(' ')} `;
    if (names.length && !names.some((name) => stems.includes(` ${name} `)))
      continue;
    const key = signature(keyword);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    kept.push({
      keyword,
      group: groupOf(
        entry.group,
        list.some((word) => hindi.has(stem(word)) || HINDI_JOINERS.has(word)),
      ),
    });
  }
  return kept;
}

/** Keeps what the reviewer passed. A keyword it skipped counts as merely possible. */
export function applyReview(all: Candidate[], reviews: unknown): Candidate[] {
  const byNumber = new Map<number, Review>();
  for (const review of (Array.isArray(reviews) ? reviews : []) as Review[])
    if (review && typeof review.n === 'number') byNumber.set(review.n, review);
  return all.flatMap((candidate, i) => {
    const review = byNumber.get(i + 1);
    if (review?.sameProduct === false || review?.true === false) return [];
    const typed = typeof review?.typed === 'number' ? review.typed : UNMARKED;
    return typed < MIN_TYPED ? [] : [{ ...candidate, typed }];
  });
}

/** How much two keywords share, 0 to 1. */
function overlap(a: Set<string>, b: Set<string>): number {
  const shared = [...a].filter((word) => b.has(word)).length;
  return shared / (a.size + b.size - shared || 1);
}

/**
 * Best first: natural searches lead, and each pick makes keywords that reuse its words worth less, so the list covers
 * different shoppers instead of the same two facts in a new order.
 */
export function pickKeywords(all: Candidate[], limit: number): Candidate[] {
  const pool = all.map((k) => ({
    k,
    parts: new Set(signature(k.keyword).split(' ')),
  }));
  const picked: typeof pool = [];
  const uses = new Map<string, number>();
  const taken: Partial<Record<KeywordGroup, number>> = {};
  const value = (item: (typeof pool)[number]): number => {
    const alike = Math.max(
      0,
      ...picked.map((p) => overlap(p.parts, item.parts)),
    );
    const worn =
      [...item.parts].reduce((sum, word) => sum + (uses.get(word) ?? 0), 0) /
      item.parts.size;
    return (item.k.typed ?? UNMARKED) - 2 * alike - 0.15 * worn;
  };
  while (picked.length < limit && pool.length) {
    const open = pool.filter(({ k }) => (taken[k.group] ?? 0) < SHARE[k.group]);
    const next = (open.length ? open : pool).reduce((best, item) =>
      value(item) > value(best) ? item : best,
    );
    pool.splice(pool.indexOf(next), 1);
    picked.push(next);
    taken[next.k.group] = (taken[next.k.group] ?? 0) + 1;
    next.parts.forEach((word) => uses.set(word, (uses.get(word) ?? 0) + 1));
  }
  return picked.map(({ k }) => k);
}

/**
 * The ones to use first: natural searches that also say what sets this product apart. The bare product type is where
 * every seller competes, so it is not enough. Hindi ones stay out: the seller is asked to check those.
 */
export function topKeywords(
  best: Candidate[],
  sellerText: string,
  category: string,
  productWords: unknown,
  limit: number,
): string[] {
  const stated = new Set(words(sellerText).map((w) => stem(canonical(w))));
  // The model also lists "velvet kurti" as a name: only its last word, or a word of the category, is the product itself.
  const product = new Set([
    ...words(category).map(stem),
    ...stemmed(productWords).map((name) => name.split(' ').pop() ?? ''),
  ]);
  const ranked = best
    .filter((k) => k.group !== 'local')
    .map((k) => {
      // "for ladies" and "for women" are one place in a list this short.
      const parts = new Set(
        signature(k.keyword)
          .split(' ')
          .map((word) => (BUYER_STEMS.has(word) ? 'buyer' : word)),
      );
      const facts = [...parts].filter(
        (word) =>
          stated.has(word) && !product.has(word) && !BUYER_STEMS.has(word),
      ).length;
      return {
        k,
        parts,
        facts,
        value: (k.typed ?? UNMARKED) + 0.6 * Math.min(facts, 2),
      };
    })
    .filter(({ facts }) => facts > 0)
    .sort((a, b) => b.value - a.value);
  const top: typeof ranked = [];
  for (const item of ranked) {
    if (top.length >= limit) break;
    if (top.every((t) => overlap(t.parts, item.parts) < 0.7)) top.push(item);
  }
  return top.map(({ k }) => k.keyword);
}

/** Whether every word that matters in the keyword is in the text. */
export function isCoveredBy(keyword: string, text: string): boolean {
  const have = new Set(words(text).map((word) => stem(canonical(word))));
  return signature(keyword)
    .split(' ')
    .every((word) => have.has(word));
}

/** The title without guessed words, cut at a word. Empty when it holds a number the seller never gave. */
export function cleanTitle(
  title: unknown,
  sellerText: string,
  maxChars: number,
): string {
  if (typeof title !== 'string') return '';
  if (
    hasUnstatedNumber(title, sellerText) ||
    hasWrongAudience(title, sellerText)
  )
    return '';
  const stated = statedWords(sellerText);
  const text = title
    .split(/\s+/)
    .filter((part) => !words(part).some((word) => isGuess(word, stated)))
    .join(' ')
    .trim();
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars + 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,|-]+$/, '');
}

/** The description without the sentences that hold a guess. */
export function cleanDescription(text: unknown, sellerText: string): string {
  if (typeof text !== 'string') return '';
  return text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter(
      (sentence) =>
        !hasUnstatedFact(sentence, sellerText) &&
        !words(sentence).some((word) => PRAISE.has(word)),
    )
    .join(' ');
}
