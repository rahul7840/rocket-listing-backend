import { normalizeIndianMobile } from './mobile-number';

describe('normalizeIndianMobile', () => {
  it.each([
    ['9123456780', '+919123456780'],
    ['91234 56780', '+919123456780'],
    ['+91 91234-56780', '+919123456780'],
    ['919123456780', '+919123456780'],
    ['09123456780', '+919123456780'],
    ['(912) 345-6780', '+919123456780'],
    ['6123456789', '+916123456789'],
  ])('accepts %s', (raw, expected) => {
    expect(normalizeIndianMobile(raw)).toBe(expected);
  });

  it.each([
    '',
    '12345',
    '5123456789', // Indian mobiles start 6 to 9
    '91234567801', // 11 digits without a leading 0
    '+1 9123456780', // not India
    '9999999999',
    '9876543210',
    '91234abc80',
  ])('rejects %s', (raw) => {
    expect(normalizeIndianMobile(raw)).toBeNull();
  });
});
