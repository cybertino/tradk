import { eq } from '@tradk/db';
import { ActionError } from '@tradk/framework';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ProductVariants, Quotes, type ShopErrorCode } from '../src/index.js';
import { createTestShop, unknownId, type Actions, type TestShop } from './helpers/testShop.js';

let shop: TestShop;
let variantId: string;

beforeAll(async () => {
  shop = await createTestShop();

  await shop.run((actions) =>
    actions.createProduct({ name: 'Mug', slug: 'mug', variants: [{ sku: 'mug', price: 900, stock: 5 }] }),
  );

  variantId = (await shop.db.query(ProductVariants).first())!.id;
});

afterAll(async () => {
  await shop?.drop();
});

/** Checks what an action refuses with. */
async function expectError(
  fn: (actions: Actions) => Promise<unknown>,
  code: ShopErrorCode,
  details: Record<string, unknown>,
): Promise<void> {
  const error = await shop.run(fn).catch((e: unknown) => e);

  expect(error).toBeInstanceOf(ActionError);
  expect(error).toMatchObject({ code, details });
}

async function createCart(): Promise<string> {
  return shop.run(async (actions) => {
    const { id } = await actions.createCart({});

    await actions.addCartItem({ cartId: id, variantId });

    return id;
  });
}

const quote = (cartId: string, total = 900) =>
  shop.run((actions) => actions.createQuoteFromCart({ cartId, total, currency: 'EUR' }));

describe('errors', () => {
  it('say what was not found', async () => {
    const cartId = await createCart();

    await expectError((a) => a.getCart(unknownId), 'NOT_FOUND', { entity: 'Cart', id: unknownId });

    await expectError((a) => a.addCartItem({ cartId, variantId: unknownId }), 'NOT_FOUND', {
      entity: 'Product variant',
      id: unknownId,
    });
  });

  it('say which variant there are too few of', async () => {
    const cartId = await createCart();

    await expectError((a) => a.addCartItem({ cartId, variantId, quantity: 5 }), 'NOT_ENOUGH_STOCK', {
      variantId,
      sku: 'mug',
    });
  });

  it('say what the total is now', async () => {
    const cartId = await createCart();

    await expectError((a) => a.createQuoteFromCart({ cartId, total: 1, currency: 'EUR' }), 'TOTAL_CHANGED', {
      total: 900,
    });
  });

  it('say which quote a cart is being paid with', async () => {
    const cartId = await createCart();
    const { id: quoteId } = await quote(cartId);

    await expectError((a) => a.addCartItem({ cartId, variantId }), 'CART_BEING_PAID', { cartId, quoteId });

    await shop.run((actions) => actions.cancelQuote(quoteId));
    await expectError((a) => a.placeOrder(quoteId), 'QUOTE_CANCELLED', { quoteId });
  });

  it('tell an expired quote from an ordered one', async () => {
    const cartId = await createCart();
    const { id: expired } = await quote(cartId);

    await shop.db.update(Quotes).set({ expiresAt: new Date(0) }).where((q) => eq(q.id, expired));
    await expectError((a) => a.placeOrder(expired), 'QUOTE_EXPIRED', { quoteId: expired });

    const { id: ordered } = await quote(cartId);

    await shop.run((actions) => actions.placeOrder(ordered));
    await expectError((a) => a.cancelQuote(ordered), 'QUOTE_ORDERED', { quoteId: ordered });
    await expectError((a) => a.addCartItem({ cartId, variantId }), 'CART_ORDERED', { cartId });
  });
});
