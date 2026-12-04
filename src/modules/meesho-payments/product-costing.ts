export type OrderBucket = 'delivered' | 'return' | 'rto' | 'other';

export interface CostLine {
  orderNo: string;
  subOrderNo: string;
  bucket: OrderBucket;
}

export interface CostUnits {
  /** Orders that went out. One sub-order is one, however many payouts show it. */
  shipped: number;
  /** Of those, the ones that came back (return or RTO). */
  cameBack: number;
}

/** What a seller entered for one unit of a SKU. */
export interface UnitCost {
  productCost: number;
  packagingCost: number;
  otherCost: number;
}

/** A saved row with every field at zero is an empty form, not a cost: a "profit" worked from it is just the payout. */
export function isEnteredCost(cost: UnitCost | undefined): boolean {
  return !!cost && cost.productCost + cost.packagingCost + cost.otherCost > 0;
}

/**
 * How many units a SKU's per-unit costs apply to. Packaging and other costs are
 * spent on every order that goes out. Product cost is not spent on one that came
 * back, because the goods return to the seller. An order that was delivered in
 * one payout and returned in a later one counts once, as returned.
 */
export function costUnits(lines: CostLine[]): CostUnits {
  const cameBack = new Map<string, boolean>();
  for (const line of lines) {
    const key = `${line.orderNo}|${line.subOrderNo}`;
    const back = line.bucket === 'return' || line.bucket === 'rto';
    cameBack.set(key, back || cameBack.get(key) === true);
  }
  return {
    shipped: cameBack.size,
    cameBack: [...cameBack.values()].filter(Boolean).length,
  };
}
