import { createClient } from '@tradk/api';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';

import * as shopRouteFile from '../src/app/api/shop/[...path]/route';
import { shopRoutes } from '../src/contract/shop';
import { tradk } from '../src/server/tradk';
import { dropTestDbs, routeFilesFetch } from './helpers/testTradk';

vi.mock('../src/server/tradk', () =>
  import('./helpers/testTradk').then((test) => test.testTradkModule()),
);

const client = createClient(shopRoutes, '/api/shop');

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.stubGlobal('fetch', routeFilesFetch({ '/api/shop': shopRouteFile }));

  await tradk.start();

  await tradk.run(async () => {
    const { createProduct } = tradk.actions;

    await createProduct({
      name: 'Mug',
      slug: 'mug',
      variants: [{ sku: 'MUG', price: 1200, stock: 10 }],
    });
    await createProduct({
      name: 'Poster',
      slug: 'poster',
      variants: [{ sku: 'POSTER', price: 500, stock: 0 }],
    });
    await createProduct({
      name: 'Secret',
      slug: 'secret',
      active: false,
      variants: [{ sku: 'SECRET', price: 1 }],
    });
  });
});

afterAll(() => dropTestDbs());

/** The data of a call that has to succeed. */
async function ok<R extends [unknown, unknown]>(
  call: Promise<R>,
): Promise<Exclude<R[0], undefined>> {
  const [data, error] = await call;

  if (error) {
    throw error;
  }

  return data as Exclude<R[0], undefined>;
}

async function cartWithMugs(quantity: number): Promise<string> {
  const { id } = await ok(client.createCart());
  const mug = await ok(client.getProduct({ params: { slug: 'mug' } }));

  await ok(
    client.addCartItem({
      params: { id },
      body: { variantId: mug.variants[0]!.id, quantity },
    }),
  );

  return id;
}

test('lists the products that are shown, and whether they can be bought, but not how many there are', async () => {
  const { products } = await ok(client.listProducts());

  expect(
    products.map(({ slug, variants }) => [slug, variants[0]!.available]),
  ).toEqual([
    ['mug', true],
    ['poster', false],
  ]);
  expect(products[0]!.variants[0]).not.toHaveProperty('stock');
});

test("doesn't find a product that isn't shown", async () => {
  const [, error] = await client.getProduct({ params: { slug: 'secret' } });

  expect(error?.code).toBe('NOT_FOUND');
});

test('goes from a cart to an order', async () => {
  const id = await cartWithMugs(1);
  const quote = await ok(
    client.createQuote({
      params: { id },
      body: { total: 1200, email: 'ada@example.com' },
    }),
  );

  expect(quote.expiresAt).toBeInstanceOf(Date);

  const order = await ok(client.placeOrder({ params: { id: quote.id } }));

  expect(await ok(client.placeOrder({ params: { id: quote.id } }))).toEqual(
    order,
  );
  expect(
    (await ok(client.getCart({ params: { id } }))).checkedOutAt,
  ).toBeInstanceOf(Date);
});

test('refuses with the details that the contract has', async () => {
  const id = await cartWithMugs(1);
  const mug = await ok(client.getProduct({ params: { slug: 'mug' } }));
  const variantId = mug.variants[0]!.id;

  const [, tooMany] = await client.addCartItem({
    params: { id },
    body: { variantId, quantity: 50 },
  });
  const [, otherTotal] = await client.createQuote({
    params: { id },
    body: { total: 1 },
  });

  expect(tooMany).toMatchObject({
    code: 'NOT_ENOUGH_STOCK',
    details: { variantId, sku: 'MUG' },
  });
  expect(otherTotal).toMatchObject({
    code: 'TOTAL_CHANGED',
    details: { total: 1200 },
  });
});
