import { expect, it } from 'vitest';

import { formatDateTime } from '../src/index.js';

it('formats a date with its time, of 24 hours', () => {
  const evening = new Date(2026, 11, 23, 22, 41, 7);

  expect(formatDateTime(evening)).toBe('23 Dec 2026, 22:41');
  expect(formatDateTime(evening, { seconds: true })).toBe(
    '23 Dec 2026, 22:41:07',
  );
  expect(formatDateTime(new Date(2026, 8, 3, 0, 5))).toBe('3 Sep 2026, 00:05');
});
