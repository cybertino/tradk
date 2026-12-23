import { describe, expect, it } from 'vitest';

import { countParts } from '../src/countParts.js';
import { phoneNumber } from '../src/phoneNumber.js';

describe('phoneNumber()', () => {
  it.each(['0491 570 156', '(0491) 570-156', '+61 491 570 156', '61491570156'])(
    'understands %s in Australia',
    (phone) => {
      expect(phoneNumber(phone, 'AU')).toBe('+61491570156');
    },
  );

  it("takes another country's number with its code", () => {
    expect(phoneNumber('+371 21 234 567', 'AU')).toBe('+37121234567');
  });

  it.each(['02 5550 1234', '12345', 'call me', ''])(
    "doesn't take %j, which isn't a mobile number",
    (phone) => {
      expect(phoneNumber(phone, 'AU')).toBeUndefined();
    },
  );

  it('needs the code if there is no country', () => {
    expect(phoneNumber('0491 570 156', undefined)).toBeUndefined();
    expect(phoneNumber('+61491570156', undefined)).toBe('+61491570156');
  });
});

describe('countParts()', () => {
  it.each([
    ['a'.repeat(160), 1],
    ['a'.repeat(161), 2],
    ['a'.repeat(306), 2],
    ['a'.repeat(307), 3],
    // Two places each
    ['€'.repeat(80), 1],
    ['€'.repeat(81), 2],
    ['я'.repeat(70), 1],
    ['я'.repeat(71), 2],
    ['🫖'.repeat(35), 1],
    ['🫖'.repeat(36), 2],
    ['', 1],
  ])('of %j is %i', (text, parts) => {
    expect(countParts(text)).toBe(parts);
  });
});
