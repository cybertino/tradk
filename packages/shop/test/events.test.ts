import { eq } from '@tradk/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { Orders, ProductVariants } from '../src/index.js';
import { createTestShop, type TestShop } from './helpers/testShop.js';

let shop: TestShop;

/** The events the shop emitted, in order. */
const emitted: string[] = [];

beforeAll(async () => {
  shop = await createTestShop({
    orderPlaced: (_context, { orderId }) => {
      emitted.push(`placed ${orderId}`);
    },
    orderCompleted: (_context, { orderId }) => {
      emitted.push(`completed ${orderId}`);
    },
    orderCancelled: (_context, { orderId }) => {
      emitted.push(`cancelled ${orderId}`);
    },
  });
});

afterAll(async () => {
  await shop?.drop();
});

beforeEach(() => {
  emitted.length = 0;
});

let count = 0;

/** Places an order for a mug. Returns its id. */
async function placeOrder(): Promise<string> {
  const sku = `mug-${++count}`;

  return shop.run(async (actions) => {
    const product = await actions.createProduct({
      name: 'Mug',
      slug: sku,
      variants: [{ sku, price: 900 }],
    });
    const variant = await shop.db
      .query(ProductVariants)
      .where((v) => eq(v.productId, product.id))
      .first();
    const cart = await actions.createCart({});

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

describe('order events', () => {
  it('tell that an order was placed', async () => {
    const id = await placeOrder();

    expect(emitted).toEqual([`placed ${id}`]);
  });

  it('tell that an order was completed, once', async () => {
    const id = await placeOrder();

    await shop.run((actions) => actions.completeOrder(id));
    await shop.run((actions) => actions.completeOrder(id));

    expect(emitted).toEqual([`placed ${id}`, `completed ${id}`]);
  });

  it('tell that an order was cancelled, once', async () => {
    const id = await placeOrder();

    await shop.run((actions) => actions.cancelOrder(id));
    await shop.run((actions) => actions.cancelOrder(id));

    expect(emitted).toEqual([`placed ${id}`, `cancelled ${id}`]);
  });

  it("don't tell about an order that is placed twice", async () => {
    const id = await placeOrder();
    const [order] = await shop.db.query(Orders).where((o) => eq(o.id, id));

    emitted.length = 0;
    await shop.run((actions) => actions.placeOrder(order!.quoteId));

    expect(emitted).toEqual([]);
  });
});
