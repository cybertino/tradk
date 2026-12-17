import { expect, it } from 'vitest';

import { formatMoney, isMoneyText, parseMoney } from '../src/utils/money.js';

it('reads and writes amounts exactly', () => {
  expect(['19.99', '19,9', '19', '.5', '', '.'].map(parseMoney)).toEqual([
    1999,
    1990,
    1900,
    50,
    null,
    null,
  ]);
  expect([1999, 5, 0, null].map(formatMoney)).toEqual([
    '19.99',
    '0.05',
    '0.00',
    '',
  ]);
});

it('only lets amounts be typed', () => {
  expect(['', '1', '1.', '1.2', '1,23'].every(isMoneyText)).toBe(true);
  expect(['a', '-1', '1.234', '1.2.3', '1e5'].some(isMoneyText)).toBe(false);
});
