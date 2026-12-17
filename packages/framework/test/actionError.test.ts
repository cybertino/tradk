import { describe, expect, it } from 'vitest';

import { ActionError } from '../src/index.js';

describe('ActionError', () => {
  it('has a code and details', () => {
    const error = new ActionError('NOT_ENOUGH_STOCK', 'Too few.', {
      sku: 'mug',
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      code: 'NOT_ENOUGH_STOCK',
      message: 'Too few.',
      details: { sku: 'mug' },
    });
    expect(new ActionError('EMPTY', 'Empty.').details).toEqual({});
  });

  it.each(['notEnough', 'NOT-ENOUGH', '_NOT', 'NOT__ENOUGH', ''])(
    'refuses the code "%s"',
    (code) => {
      expect(() => new ActionError(code as 'CODE', '')).toThrow(
        'has to be like',
      );
    },
  );

  it('only takes codes in upper case', () => {
    // @ts-expect-error: not in upper case
    expect(() => new ActionError('not_enough', '')).toThrow();
  });
});
