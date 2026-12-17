import { createClient } from '@tradk/api';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { createTestAdmin, routes } from './helpers/testAdmin.js';

const admin = await createTestAdmin();
const client = createClient(routes, admin.apiUrl);

let variantId: string;

beforeAll(async () => {
  const [product] = await client.createProduct({
    body: { name: 'Mug', slug: 'mug', variants: [{ sku: 'MUG', price: 1250, stock: 100 }] },
  });

  const [mug] = await client.getProduct({ params: { id: product!.id } });

  variantId = mug!.variants[0]!.id;
});

afterAll(() => admin.drop());

/** Orders two mugs. */
function order(name: string, email: string): Promise<{ id: string; number: number }> {
  const { actions } = admin.tradk;

  return admin.tradk.run(async () => {
    const { id: cartId } = await actions.createCart({});

    await actions.addCartItem({ cartId, variantId, quantity: 2 });

    const charges = [{ kind: 'shipping' as const, name: 'Courier', price: 500 }];

    const quote = await actions.createQuoteFromCart({
      cartId,
      total: 3000,
      currency: 'EUR',
      charges,
      name,
      email,
      city: 'Riga',
      note: 'Ring twice',
    });

    return actions.placeOrder(quote.id);
  });
}

const variant = async () => {
  const [found] = await client.listProducts({ query: { search: 'MUG' } });

  return found!.products[0]!.variants[0]!;
};

it('gives an order with who ordered, what and for how much', async () => {
  const { id, number } = await order('Ada', 'ada@example.com');
  const [found] = await client.getOrder({ params: { id } });

  expect(found).toMatchObject({
    id,
    number,
    status: 'open',
    customerId: null,
    name: 'Ada',
    city: 'Riga',
    note: 'Ring twice',
    currency: 'EUR',
    total: 3000,
    items: [
      { kind: 'product', name: 'Mug', sku: 'MUG', unitPrice: 1250, quantity: 2, total: 2500 },
      { kind: 'shipping', name: 'Courier', total: 500 },
    ],
  });
  expect(found!.createdAt).toBeInstanceOf(Date);
});

it('lists the newest first, and finds them by number, name and email', async () => {
  const first = await order('Bob', 'bob@example.com');
  const second = await order('Bobby', 'b@example.org');

  const numbers = async (search: string) => {
    const [found] = await client.listOrders({ query: { search } });

    return found!.orders.map((found) => found.number);
  };

  expect(await numbers('bob')).toEqual([second.number, first.number]);
  expect(await numbers('EXAMPLE.ORG')).toEqual([second.number]);
  expect(await numbers(`#${first.number}`)).toEqual([first.number]);
  expect(await numbers('99999999999')).toEqual([]);
  expect(await numbers('nobody')).toEqual([]);
});

it('filters by status', async () => {
  const { id } = await order('Cleo', 'cleo@example.com');

  await client.completeOrder({ params: { id } });

  const statusOf = async (status: 'open' | 'completed') => {
    const [found] = await client.listOrders({ query: { search: 'cleo', status } });

    return found!.orders.map((found) => found.status);
  };

  expect(await statusOf('completed')).toEqual(['completed']);
  expect(await statusOf('open')).toEqual([]);
});

it('gives pages', async () => {
  for (let i = 0; i < 21; i++) {
    await order('Dan', 'dan@example.com');
  }

  const [first] = await client.listOrders({ query: { search: 'dan' } });
  const [second] = await client.listOrders({ query: { search: 'dan', page: 2 } });

  expect([first!.orders.length, first!.hasMore]).toEqual([20, true]);
  expect([second!.orders.length, second!.hasMore]).toEqual([1, false]);
});

it('makes the items available again when an order is cancelled', async () => {
  const before = await variant();
  const { id } = await order('Eve', 'eve@example.com');

  expect((await variant()).reserved).toBe(before.reserved + 2);

  const [, error] = await client.cancelOrder({ params: { id } });

  expect(error).toBeUndefined();
  expect(await variant()).toMatchObject({ stock: before.stock, reserved: before.reserved });
});

it('takes the items out of stock when an order is completed', async () => {
  const before = await variant();
  const { id } = await order('Fay', 'fay@example.com');

  await client.completeOrder({ params: { id } });

  expect(await variant()).toMatchObject({ stock: before.stock! - 2, reserved: before.reserved });
});

it("refuses to change an order that's closed the other way", async () => {
  const { id: completed } = await order('Gus', 'gus@example.com');
  const { id: cancelled } = await order('Gus', 'gus@example.com');

  await client.completeOrder({ params: { id: completed } });
  await client.cancelOrder({ params: { id: cancelled } });

  const [, cancelError] = await client.cancelOrder({ params: { id: completed } });
  const [, completeError] = await client.completeOrder({ params: { id: cancelled } });

  expect(cancelError?.code).toBe('ORDER_COMPLETED');
  expect(completeError?.code).toBe('ORDER_CANCELLED');
});

it("says when there's no such order", async () => {
  const params = { id: crypto.randomUUID() };
  const calls = [client.getOrder({ params }), client.cancelOrder({ params }), client.completeOrder({ params })];

  for (const [, error] of await Promise.all(calls)) {
    expect(error?.code).toBe('NOT_FOUND');
  }
});
