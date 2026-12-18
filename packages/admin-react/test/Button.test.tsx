// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Button } from '../src/primitives.js';

afterEach(cleanup);

it('can be a link', () => {
  render(<Button render={<a href="/shop" />}>View shop</Button>);

  const link = screen.getByRole('link', { name: 'View shop' });

  expect(link.getAttribute('href')).toBe('/shop');
});
