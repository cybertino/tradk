// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  Admin,
  definePage,
  defineComponents,
  defineSlot,
  type AdminComponents,
} from '../src/index.js';

interface CardProps {
  product: { id: string; name: string };
}

const Card = defineSlot<CardProps>('Card', ({ product }) => (
  <p>{product.name}</p>
));
const slots = { Card };

const products = ['a', 'b', 'c'].map((id) => ({ id, name: `Product ${id}` }));

function List() {
  return products.map((product) => <Card key={product.id} product={product} />);
}

const RatedCard = ({ product, rating }: CardProps & { rating: number }) => (
  <p>
    {product.name}: {rating}
  </p>
);

const pages = { list: definePage({ path: '/', component: List }) };

function show(components?: AdminComponents): ReactNode {
  render(<Admin pages={pages} apiUrl="/api" components={components} />);

  return null;
}

afterEach(cleanup);

describe('defineComponents()', () => {
  it('replaces a component that has the same props', () => {
    show(
      defineComponents(slots, { Card: ({ product }) => <b>{product.id}</b> }),
    );

    expect(screen.getByText('a').tagName).toBe('B');
  });

  it('adds props at once when getProps is sync', () => {
    show(
      defineComponents(slots, {
        Card: {
          component: RatedCard,
          getProps: ({ product }) => ({ rating: product.id.length }),
        },
      }),
    );

    expect(screen.getByText('Product a: 1')).toBeTruthy();
  });

  it('loads props for each component when getProps is async, once', async () => {
    const getRating = vi.fn(async (id: string) => id.charCodeAt(0));

    show(
      defineComponents(slots, {
        Card: {
          component: RatedCard,
          getProps: async ({ product }) => ({
            rating: await getRating(product.id),
          }),
        },
      }),
    );

    expect(await screen.findByText('Product c: 99')).toBeTruthy();
    expect(getRating.mock.calls.flat().sort()).toEqual(['a', 'b', 'c']);
  });

  it('loads props for all components in one call with getBatchProps', async () => {
    const getRatings = vi.fn(
      async (ids: string[]) => new Map(ids.map((id) => [id, id.charCodeAt(0)])),
    );

    show(
      defineComponents(slots, {
        Card: {
          component: RatedCard,

          getBatchProps: async (cards) => {
            const ratings = await getRatings(
              cards.map(({ product }) => product.id),
            );

            return ({ product }) => ({ rating: ratings.get(product.id) ?? 0 });
          },
        },
      }),
    );

    expect(await screen.findByText('Product c: 99')).toBeTruthy();
    expect(getRatings.mock.calls).toEqual([[['a', 'b', 'c']]]);
  });

  it('keeps the other components when one fails', async () => {
    show(
      defineComponents(slots, {
        Card: {
          component: RatedCard,

          getProps: async ({ product }) => {
            if (product.id === 'b') {
              throw new Error('No rating');
            }

            return { rating: 5 };
          },
        },
      }),
    );

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe('No rating'),
    );
    expect(screen.getByText('Product a: 5')).toBeTruthy();
    expect(screen.getByText('Product c: 5')).toBeTruthy();
  });

  it('checks the types', () => {
    // @ts-expect-error RatedCard needs a rating
    defineComponents(slots, { Card: RatedCard });

    defineComponents(slots, {
      // @ts-expect-error The rating has to be a number
      Card: { component: RatedCard, getProps: () => ({ rating: 'high' }) },
    });

    // @ts-expect-error There's no such component
    expect(() => defineComponents(slots, { Cart: RatedCard })).toThrow('Cart');
  });
});
