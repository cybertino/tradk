import { afterAll, beforeAll, expect, test } from 'vitest';

import { createTestApp } from './helpers/testApp.js';

let app: Awaited<ReturnType<typeof createTestApp>>;
let client: (typeof app)['client'];

beforeAll(async () => {
  app = await createTestApp();
  client = app.client;

  await app.tradk.run(addProducts);
});

afterAll(() => app?.drop());

async function addProducts(): Promise<void> {
  const { createProduct } = app.tradk.actions;

  await createProduct({
    name: 'Mug',
    slug: 'mug',
    variants: [{ sku: 'MUG', price: 1200, stock: 10 }],
  });

  await createProduct({ name: 'Poster', slug: 'poster', variants: [{ sku: 'POSTER', price: 500, stock: 0 }] });
  await createProduct({ name: 'Secret', slug: 'secret', active: false, variants: [{ sku: 'SECRET', price: 1 }] });
}

/** The data of a call that has to succeed. */
async function ok<R extends [unknown, unknown]>(call: Promise<R>): Promise<Exclude<R[0], undefined>> {
  const [data, error] = await call;

  if (error) {
    throw error;
  }

  return data as Exclude<R[0], undefined>;
}

async function cartWithMugs(quantity: number): Promise<string> {
  const { id } = await ok(client.createCart());
  const mug = await ok(client.getProduct({ params: { slug: 'mug' } }));

  await ok(client.addCartItem({ params: { id }, body: { variantId: mug.variants[0]!.id, quantity } }));

  return id;
}

test('lists the products that are shown, and whether they can be bought', async () => {
  const { products, hasMore } = await ok(client.listProducts());

  expect(products.map(({ slug, variants }) => [slug, variants[0]!.available])).toEqual([
    ['mug', true],
    ['poster', false],
  ]);
  expect(hasMore).toBe(false);
});

test("doesn't tell visitors how many there are", async () => {
  const { products } = await ok(client.listProducts({ query: { search: 'mug' } }));

  expect(products).toHaveLength(1);
  expect(products[0]!.variants[0]).not.toHaveProperty('stock');
  expect(products[0]!.variants[0]).not.toHaveProperty('reserved');
});

test("doesn't find a product that isn't shown", async () => {
  const [, error] = await client.getProduct({ params: { slug: 'secret' } });

  expect(error?.code).toBe('NOT_FOUND');
});

test('goes from a cart to an order', async () => {
  const id = await cartWithMugs(1);
  const cart = await ok(client.getCart({ params: { id } }));

  expect(cart).toMatchObject({ total: 1200, quoteId: null, checkedOutAt: null });
  expect(cart).not.toHaveProperty('customerId');

  const quote = await ok(client.createQuote({ params: { id }, body: { total: 1200, email: 'ada@example.com' } }));

  expect(quote.expiresAt).toBeInstanceOf(Date);

  const order = await ok(client.placeOrder({ params: { id: quote.id } }));
  const again = await ok(client.placeOrder({ params: { id: quote.id } }));

  expect(again).toEqual(order);
  expect((await ok(client.getCart({ params: { id } }))).checkedOutAt).toBeInstanceOf(Date);
});

test('changes and removes items', async () => {
  const id = await cartWithMugs(2);
  const [item] = (await ok(client.getCart({ params: { id } }))).items;

  await ok(client.updateCartItem({ params: { id: item!.id }, body: { quantity: 1 } }));
  expect((await ok(client.getCart({ params: { id } }))).total).toBe(1200);

  await ok(client.deleteCartItem({ params: { id: item!.id } }));
  expect((await ok(client.getCart({ params: { id } }))).items).toEqual([]);
});

test('refuses with the details that the contract has', async () => {
  const id = await cartWithMugs(1);
  const mug = await ok(client.getProduct({ params: { slug: 'mug' } }));
  const variantId = mug.variants[0]!.id;

  const [, tooMany] = await client.addCartItem({ params: { id }, body: { variantId, quantity: 50 } });
  const [, otherTotal] = await client.createQuote({ params: { id }, body: { total: 1 } });

  expect(tooMany).toMatchObject({ code: 'NOT_ENOUGH_STOCK', details: { variantId, sku: 'MUG' } });
  expect(otherTotal).toMatchObject({ code: 'TOTAL_CHANGED', details: { total: 1200 } });
});

test("can't change a cart that's being paid, until its quote is cancelled", async () => {
  const id = await cartWithMugs(1);
  const [item] = (await ok(client.getCart({ params: { id } }))).items;
  const quote = await ok(client.createQuote({ params: { id }, body: { total: 1200 } }));

  const [, error] = await client.deleteCartItem({ params: { id: item!.id } });

  expect(error?.code).toBe('CART_BEING_PAID');

  await ok(client.cancelQuote({ params: { id: quote.id } }));
  await ok(client.deleteCartItem({ params: { id: item!.id } }));
});
