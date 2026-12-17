import { eq } from '@tradk/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { orderFromQuote } from '../src/features/orders/internal/orderFromQuote.js';
import { lockVariants } from '../src/features/products/internal/lockVariants.js';
import { lockQuote } from '../src/features/quotes/internal/lockQuote.js';
import { CartItems, Orders, ProductVariants, Quotes } from '../src/index.js';
import {
  createTestShop,
  unknownId,
  type TestShop,
} from './helpers/testShop.js';

let shop: TestShop;

beforeAll(async () => {
  shop = await createTestShop();
});

afterAll(async () => {
  await shop?.drop();
});

let count = 0;

/** A variant for 900. Returns its id. */
async function createMug(stock: number | null = null): Promise<string> {
  const sku = `mug-${++count}`;

  const product = await shop.run((actions) =>
    actions.createProduct({
      name: 'Mug',
      slug: sku,
      variants: [{ sku, price: 900, stock }],
    }),
  );

  const variant = await shop.db
    .query(ProductVariants)
    .where((v) => eq(v.productId, product.id))
    .first();

  return variant!.id;
}

const add = (
  cartId: string,
  variantId: string,
  quantity = 1,
  separate = false,
) =>
  shop.run((actions) =>
    actions.addCartItem({ cartId, variantId, quantity, separate }),
  );

const getCart = (id: string) => shop.run((actions) => actions.getCart(id));
const place = (quoteId: string) =>
  shop.run((actions) => actions.placeOrder(quoteId));
const cancel = (quoteId: string) =>
  shop.run((actions) => actions.cancelQuote(quoteId));

const quoteCart = async (cartId: string) => {
  const { total } = await getCart(cartId);

  return (
    await shop.run((actions) =>
      actions.createQuoteFromCart({ cartId, total, currency: 'EUR' }),
    )
  ).id;
};

/** A cart with `quantity` of the variant, being paid. */
async function createQuote(variantId: string, quantity = 1) {
  const { id: cartId } = await shop.run((actions) => actions.createCart({}));

  await add(cartId, variantId, quantity);

  return { cartId, quoteId: await quoteCart(cartId) };
}

const reservedOf = async (id: string) =>
  (await shop.db
    .query(ProductVariants)
    .where((v) => eq(v.id, id))
    .first())!.reserved;

const expire = (id: string) =>
  shop.db
    .update(Quotes)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where((q) => eq(q.id, id));

/** As when a payment arrives: whether the quote is active or not. */
const orderPaid = (quoteId: string) =>
  shop.transaction(async () => orderFromQuote(await lockQuote(quoteId)));

describe('placeOrder', () => {
  it("makes an order with the quote's items", async () => {
    const variantId = await createMug();
    const { quoteId } = await createQuote(variantId, 2);

    const { id, number } = await place(quoteId);

    const order = await shop.db
      .query(Orders)
      .where((o) => eq(o.id, id))
      .with({ items: true, quote: true })
      .first();

    expect(number).toBeGreaterThan(0);
    expect(order).toMatchObject({
      number,
      status: 'open',
      quote: { id: quoteId, total: 1800 },
      items: [{ quoteId, variantId, quantity: 2, unitPrice: 900 }],
    });
  });

  it('gives each order the next number', async () => {
    const variantId = await createMug();
    const first = await place((await createQuote(variantId)).quoteId);
    const second = await place((await createQuote(variantId)).quoteId);

    expect(second.number).toBe(first.number + 1);
  });

  it('checks out the cart', async () => {
    const variantId = await createMug();
    const { cartId, quoteId } = await createQuote(variantId);

    await place(quoteId);

    expect(await getCart(cartId)).toMatchObject({
      checkedOutAt: expect.any(Date),
      quoteId: null,
    });
    await expect(add(cartId, variantId)).rejects.toThrow('is ordered already');
    await expect(quoteCart(cartId)).rejects.toThrow('is ordered already');
  });

  it('leaves no problem in the cart when it took the last ones', async () => {
    const { cartId, quoteId } = await createQuote(await createMug(1));

    await place(quoteId);

    expect((await getCart(cartId)).items[0]!.problem).toBeNull();
  });

  it('reserves all items of a variant, once', async () => {
    const variantId = await createMug(5);
    const { id: cartId } = await shop.run((actions) => actions.createCart({}));

    await add(cartId, variantId, 2);
    await add(cartId, variantId, 1, true);
    await place(await quoteCart(cartId));

    expect(await reservedOf(variantId)).toBe(3);

    // Not counted for both the order and its quote
    await place((await createQuote(variantId, 2)).quoteId);

    expect(await reservedOf(variantId)).toBe(5);
    await expect(createQuote(variantId)).rejects.toThrow("aren't enough");
  });

  it('orders a quote only once, also at the same time', async () => {
    const variantId = await createMug();
    const { quoteId } = await createQuote(variantId);

    const placed = await Promise.all(
      Array.from({ length: 5 }, () => place(quoteId)),
    );

    expect(new Set(placed.map(({ id }) => id)).size).toBe(1);
    expect(await reservedOf(variantId)).toBe(1);

    // Also once the quote would have expired
    await expire(quoteId);

    expect(await place(quoteId)).toEqual(placed[0]);
  });

  it('refuses quotes that ended', async () => {
    const variantId = await createMug();
    const cancelled = await createQuote(variantId);
    const expired = await createQuote(variantId);

    await cancel(cancelled.quoteId);
    await expire(expired.quoteId);

    await expect(place(cancelled.quoteId)).rejects.toThrow('is cancelled');
    await expect(place(expired.quoteId)).rejects.toThrow('is expired');
    await expect(place(unknownId)).rejects.toThrow("doesn't exist");

    expect(await reservedOf(variantId)).toBe(0);
  });

  it('never sells more than there are while others are paying', async () => {
    const variantId = await createMug(3);

    const buy = async () => place((await createQuote(variantId)).quoteId);
    const results = await Promise.allSettled(Array.from({ length: 8 }, buy));

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(
      3,
    );
    expect(await reservedOf(variantId)).toBe(3);
  });
});

describe('an order placed as its quote expires', () => {
  it("doesn't take items others can have by then", async () => {
    const variantId = await createMug(1);
    const { quoteId } = await createQuote(variantId);
    const { id: otherCart } = await shop.run((actions) =>
      actions.createCart({}),
    );

    // Added past the action, which would refuse it while the quote is active
    await shop.db
      .insert(CartItems)
      .values({ cartId: otherCart, variantId, quantity: 1 });
    await shop.db
      .update(Quotes)
      .set({ expiresAt: new Date(Date.now() + 300) })
      .where((q) => eq(q.id, quoteId));

    let placed: Promise<unknown>;

    // The order starts in time, but has to wait for the variant until it's too late
    await shop.transaction(async () => {
      await lockVariants([variantId]);

      placed = place(quoteId).catch((error: unknown) => error);

      await new Promise((resolve) => setTimeout(resolve, 400));
    });

    expect(await placed!).toMatchObject({ code: 'QUOTE_EXPIRED' });

    await place(await quoteCart(otherCart));

    expect(await reservedOf(variantId)).toBe(1);
  });
});

describe('signing in while paying', () => {
  const claim = (cartId: string, customerId: string) =>
    shop.run((actions) => actions.claimCart({ cartId, customerId }));

  it("makes the order the customer's", async () => {
    const { cartId, quoteId } = await createQuote(await createMug());
    const customer = await shop.run((actions) =>
      actions.createCustomer({ name: 'Ada' }),
    );

    await claim(cartId, customer.id);
    await place(quoteId);

    const quote = await shop.db
      .query(Quotes)
      .where((q) => eq(q.id, quoteId))
      .first();

    expect(quote!.customerId).toBe(customer.id);
  });

  it('can happen at the same time as ordering', async () => {
    const variantId = await createMug();

    for (let i = 0; i < 10; i++) {
      const { cartId, quoteId } = await createQuote(variantId);
      const customer = await shop.run((actions) =>
        actions.createCustomer({ name: 'Ada' }),
      );

      const [placed, claimed] = await Promise.allSettled([
        place(quoteId),
        claim(cartId, customer.id),
      ]);

      expect(placed.status).toBe('fulfilled');

      // Refused if the order was first
      if (claimed.status === 'rejected') {
        expect(claimed.reason).toMatchObject({ code: 'CART_ORDERED' });
      }
    }
  });
});

describe('a quote that is ordered', () => {
  it("can't be cancelled", async () => {
    const { quoteId } = await createQuote(await createMug());

    await place(quoteId);

    await expect(cancel(quoteId)).rejects.toThrow('is ordered already');
  });

  it('is either ordered or cancelled when both happen at the same time', async () => {
    const { quoteId } = await createQuote(await createMug());

    const results = await Promise.allSettled([place(quoteId), cancel(quoteId)]);

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(
      1,
    );
  });
});

describe('a late payment', () => {
  it('still makes an order, and checks out the cart if it is the same', async () => {
    const variantId = await createMug();
    const { cartId, quoteId } = await createQuote(variantId);

    await expire(quoteId);
    await orderPaid(quoteId);

    expect((await getCart(cartId)).checkedOutAt).not.toBeNull();
    expect(await reservedOf(variantId)).toBe(1);
  });

  it('leaves the customer a cart that changed since', async () => {
    const variantId = await createMug();
    const { cartId, quoteId } = await createQuote(variantId);

    await cancel(quoteId);
    await add(cartId, variantId);
    await orderPaid(quoteId);

    expect(await getCart(cartId)).toMatchObject({
      checkedOutAt: null,
      items: [{ quantity: 2 }],
    });
    expect(await reservedOf(variantId)).toBe(1);
  });
});

describe('closing an order', () => {
  const cancelOrder = (id: string) =>
    shop.run((actions) => actions.cancelOrder(id));
  const complete = (id: string) =>
    shop.run((actions) => actions.completeOrder(id));

  const stockOf = async (id: string) => {
    const variant = await shop.db
      .query(ProductVariants)
      .where((v) => eq(v.id, id))
      .first();

    return { stock: variant!.stock, reserved: variant!.reserved };
  };

  const statusOf = async (id: string) =>
    (await shop.db
      .query(Orders)
      .where((o) => eq(o.id, id))
      .first())!.status;

  /** Places an order of `quantity`. Returns its id. */
  const order = async (variantId: string, quantity = 1) =>
    (await place((await createQuote(variantId, quantity)).quoteId)).id;

  it('makes the items of a cancelled one available again, once', async () => {
    const variantId = await createMug(3);
    const id = await order(variantId, 2);

    await order(variantId);
    await cancelOrder(id);
    await cancelOrder(id);

    expect(await statusOf(id)).toBe('cancelled');
    expect(await stockOf(variantId)).toEqual({ stock: 3, reserved: 1 });

    await order(variantId, 2);
  });

  it('takes the items of a completed one out of stock, once', async () => {
    const variantId = await createMug(3);
    const id = await order(variantId, 2);

    await Promise.all([complete(id), complete(id), complete(id)]);

    expect(await statusOf(id)).toBe('completed');
    expect(await stockOf(variantId)).toEqual({ stock: 1, reserved: 0 });
  });

  it("doesn't start tracking stock", async () => {
    const variantId = await createMug(null);

    await complete(await order(variantId));

    expect(await stockOf(variantId)).toEqual({ stock: null, reserved: 0 });
  });

  it('works when the product is deleted', async () => {
    const variantId = await createMug(3);
    const id = await order(variantId);
    const variant = await shop.db
      .query(ProductVariants)
      .where((v) => eq(v.id, variantId))
      .first();

    await shop.run((actions) => actions.deleteProduct(variant!.productId));
    await complete(id);

    expect(await statusOf(id)).toBe('completed');
  });

  it("can't be done both ways", async () => {
    const variantId = await createMug(5);
    const [cancelled, completed, raced] = [
      await order(variantId),
      await order(variantId),
      await order(variantId),
    ];

    await cancelOrder(cancelled);
    await complete(completed);

    await expect(complete(cancelled)).rejects.toMatchObject({
      code: 'ORDER_CANCELLED',
      details: { orderId: cancelled },
    });
    await expect(cancelOrder(completed)).rejects.toMatchObject({
      code: 'ORDER_COMPLETED',
    });
    await expect(complete(unknownId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    const results = await Promise.allSettled([
      cancelOrder(raced),
      complete(raced),
    ]);

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(
      1,
    );
  });
});
