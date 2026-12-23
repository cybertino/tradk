import { eq } from '@tradk/db';
import { createTradk, type Tradk } from '@tradk/framework';
import shop, { ProductVariants, type Shop } from '@tradk/shop';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import loyalty from '../src/index.js';

let testDb: TestDb;
let tradk: Tradk<Shop, { loyalty: typeof loyalty }>;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({ db: testDb.driver, core: shop, plugins: { loyalty } });

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

let count = 0;

/** Places an order of `price` for the customer. Returns its id. */
async function placeOrder(
  customerId: string | null,
  price: number,
): Promise<string> {
  const sku = `mug-${++count}`;
  const { actions } = tradk;

  return tradk.run(async () => {
    const product = await actions.createProduct({
      name: 'Mug',
      slug: sku,
      variants: [{ sku, price }],
    });
    const variant = await testDb.db
      .query(ProductVariants)
      .where((v) => eq(v.productId, product.id))
      .first();
    const cart = await actions.createCart({ customerId });

    await actions.addCartItem({ cartId: cart.id, variantId: variant!.id });

    const { total } = await actions.getCart(cart.id);
    const quote = await actions.createQuoteFromCart({
      cartId: cart.id,
      total,
      currency: 'EUR',
    });

    return (await actions.placeOrder(quote.id)).id;
  });
}

async function pointsOf(customerId: string): Promise<number> {
  const customer = await tradk.run(() => tradk.actions.getCustomer(customerId));

  return customer.loyalty.points;
}

describe('points', () => {
  it('are given for a completed order: one per whole unit of its total', async () => {
    const customer = await tradk.run(() =>
      tradk.actions.createCustomer({ name: 'Ada', email: 'ada@example.com' }),
    );
    const first = await placeOrder(customer.id, 1250);
    const second = await placeOrder(customer.id, 900);

    await tradk.run(() => tradk.actions.completeOrder(first));

    expect(await pointsOf(customer.id)).toBe(12);

    await tradk.run(() => tradk.actions.completeOrder(second));
    await tradk.run(() => tradk.actions.completeOrder(second));

    expect(await pointsOf(customer.id)).toBe(21);
  });

  it("aren't given for a cancelled order, or a guest's", async () => {
    const customer = await tradk.run(() =>
      tradk.actions.createCustomer({ name: 'Bob', email: 'bob@example.com' }),
    );
    const cancelled = await placeOrder(customer.id, 900);
    const guests = await placeOrder(null, 900);

    await tradk.run(() => tradk.actions.cancelOrder(cancelled));
    await tradk.run(() => tradk.actions.completeOrder(guests));

    expect(await pointsOf(customer.id)).toBe(0);
  });
});
