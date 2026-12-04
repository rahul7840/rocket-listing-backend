import { CostLine, costUnits, isEnteredCost } from './product-costing';

const line = (
  orderNo: string,
  bucket: CostLine['bucket'],
  subOrderNo = '',
): CostLine => ({ orderNo, subOrderNo, bucket });

describe('costUnits', () => {
  it('counts every order that went out, and which ones came back', () => {
    const units = costUnits([
      line('1', 'delivered'),
      line('2', 'rto'),
      line('3', 'return'),
      line('4', 'other'),
    ]);

    expect(units).toEqual({ shipped: 4, cameBack: 2 });
  });

  it('counts an order delivered in one payout and returned in a later one once, as returned', () => {
    expect(costUnits([line('1', 'delivered'), line('1', 'return')])).toEqual({
      shipped: 1,
      cameBack: 1,
    });
    expect(costUnits([line('1', 'return'), line('1', 'delivered')])).toEqual({
      shipped: 1,
      cameBack: 1,
    });
  });

  it('keeps the sub-orders of one order apart', () => {
    expect(
      costUnits([line('1', 'delivered', 'a'), line('1', 'rto', 'b')]),
    ).toEqual({ shipped: 2, cameBack: 1 });
  });

  it('is zero for no lines', () => {
    expect(costUnits([])).toEqual({ shipped: 0, cameBack: 0 });
  });
});

describe('isEnteredCost', () => {
  it('is not entered when nothing is saved or every field is zero', () => {
    expect(isEnteredCost(undefined)).toBe(false);
    expect(
      isEnteredCost({ productCost: 0, packagingCost: 0, otherCost: 0 }),
    ).toBe(false);
  });

  it('is entered when any one field has a value', () => {
    expect(
      isEnteredCost({ productCost: 0, packagingCost: 4, otherCost: 0 }),
    ).toBe(true);
    expect(
      isEnteredCost({ productCost: 120, packagingCost: 0, otherCost: 0 }),
    ).toBe(true);
  });
});
