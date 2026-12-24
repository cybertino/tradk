import { eq, inArray } from '@tradk/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  ProductVariants,
  Quotes,
  type ListQuotesQuery,
  type NewCartQuote,
} from '../src/index.js';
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

async function createMug(
  fields: { price?: number; stock?: number | null } = {},
) {
  const sku = `mug-${++count}`;

  const product = await shop.run((actions) =>
    actions.createProduct({
      name: 'Mug',
      slug: sku,
      variants: [{ sku, price: 900, ...fields }],
    }),
  );

  const variant = await shop.db
    .query(ProductVariants)
    .where((v) => eq(v.productId, product.id))
    .first();

  return { productId: product.id, variantId: variant!.id, sku };
}

/** A facet with one value. */
const createOption = (code: string, value: string) =>
  shop.run((actions) =>
    actions.createProductOption({
      code,
      name: code,
      values: [{ code: value, name: value }],
    }),
  );

const add = (cartId: string, variantId: string, quantity = 1) =>
  shop.run((actions) => actions.addCartItem({ cartId, variantId, quantity }));

/** A cart with `quantity` of the variant. Returns its id. */
async function createCart(
  variantId: string,
  quantity = 1,
  customerId?: string,
): Promise<string> {
  const { id } = await shop.run((actions) =>
    actions.createCart({ customerId }),
  );

  await add(id, variantId, quantity);

  return id;
}

const getCart = (id: string) => shop.run((actions) => actions.getCart(id));

const quote = (params: Omit<NewCartQuote, 'currency'>) =>
  shop.run((actions) =>
    actions.createQuoteFromCart({ currency: 'EUR', ...params }),
  );

const cancel = (id: string) => shop.run((actions) => actions.cancelQuote(id));

const getQuote = (id: string) => shop.run((actions) => actions.getQuote(id));

/** Makes it as if the quote's time had passed. */
const expire = (id: string) =>
  shop.db
    .update(Quotes)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where((q) => eq(q.id, id));

describe('createQuoteFromCart', () => {
  it('copies the cart, with the charges after its items', async () => {
    const mug = await createMug({ price: 900 });
    const cup = await createMug({ price: 250 });
    const customer = await shop.run((actions) =>
      actions.createCustomer({ name: 'Ada' }),
    );
    const cartId = await createCart(mug.variantId, 2, customer.id);

    await add(cartId, cup.variantId);

    const { id } = await quote({
      cartId,
      total: 2550,
      charges: [{ kind: 'shipping', name: 'Delivery', price: 500 }],
      email: ' Ada@Example.com',
      city: 'Paris',
    });

    const cart = await getCart(cartId);

    expect(await getQuote(id)).toMatchObject({
      source: 'cart',
      cartId,
      customerId: customer.id,
      email: 'ada@example.com',
      city: 'Paris',
      currency: 'EUR',
      total: 2550,
      cancelledAt: null,
      items: [
        {
          kind: 'product',
          cartItemId: cart.items[0]!.id,
          variantId: mug.variantId,
          name: 'Mug',
          sku: mug.sku,
          unitPrice: 900,
          quantity: 2,
          total: 1800,
          sortOrder: 10,
        },
        {
          kind: 'product',
          variantId: cup.variantId,
          unitPrice: 250,
          total: 250,
          sortOrder: 20,
        },
        {
          kind: 'shipping',
          variantId: null,
          name: 'Delivery',
          unitPrice: 500,
          quantity: 1,
          total: 500,
          sortOrder: 30,
        },
      ],
    });

    expect(cart.quoteId).toBe(id);
  });

  it('names a variant after its options, in their order', async () => {
    // Created in the other order than the product shows them in
    const color = await createOption('color', 'Red');
    const size = await createOption('size', 'M');

    const product = await shop.run((actions) =>
      actions.createProduct({
        name: 'Shirt',
        slug: 'shirt',
        options: [{ optionId: size.id }, { optionId: color.id }],
        variants: [
          {
            sku: 'shirt',
            price: 2000,
            options: { color: 'Red', size: 'M' },
          },
        ],
      }),
    );

    const variant = await shop.db
      .query(ProductVariants)
      .where((v) => eq(v.productId, product.id))
      .first();

    const { id } = await quote({
      cartId: await createCart(variant!.id),
      total: 2000,
    });

    expect((await getQuote(id))!.items[0]!.variantName).toBe('M, Red');
  });

  it('keeps its prices and names when the catalog changes', async () => {
    const { productId, variantId } = await createMug();
    const { id } = await quote({
      cartId: await createCart(variantId),
      total: 900,
    });

    await shop.run((actions) =>
      actions.updateProductVariant({ id: variantId, price: 1200 }),
    );
    await shop.run((actions) => actions.deleteProduct(productId));

    expect(await getQuote(id)).toMatchObject({
      total: 900,
      items: [
        { name: 'Mug', unitPrice: 900, variantId: null, cartItemId: null },
      ],
    });
  });

  it('expires in 30 minutes, or when told to', async () => {
    const { variantId } = await createMug();
    const expiresAt = new Date(Date.now() + 60_000);

    const byDefault = await quote({
      cartId: await createCart(variantId),
      total: 900,
    });
    const given = await quote({
      cartId: await createCart(variantId),
      total: 900,
      expiresAt,
    });

    const minutes = (byDefault.expiresAt.getTime() - Date.now()) / 60_000;

    expect(minutes).toBeGreaterThan(29);
    expect(minutes).toBeLessThanOrEqual(30);
    expect((await getQuote(given.id))!.expiresAt).toEqual(expiresAt);
  });

  it('refuses another total than the customer saw, and leaves the cart as it was', async () => {
    const { variantId } = await createMug();
    const cartId = await createCart(variantId);

    await shop.run((actions) =>
      actions.updateProductVariant({ id: variantId, price: 1200 }),
    );

    await expect(quote({ cartId, total: 900 })).rejects.toThrow(
      'The total is 1200 by now, not 900',
    );

    expect((await getCart(cartId)).quoteId).toBeNull();
    await add(cartId, variantId);
  });

  it("refuses what can't be ordered", async () => {
    const { variantId } = await createMug({ stock: 2 });
    const cartId = await createCart(variantId, 2);
    const empty = await shop.run((actions) => actions.createCart({}));

    await shop.run((actions) =>
      actions.updateProductVariant({ id: variantId, stock: 1 }),
    );

    await expect(quote({ cartId, total: 1800 })).rejects.toThrow(
      "aren't enough",
    );
    await expect(quote({ cartId: empty.id, total: 0 })).rejects.toThrow(
      'is empty',
    );
    await expect(quote({ cartId: unknownId, total: 0 })).rejects.toThrow(
      "doesn't exist",
    );
  });

  it('refuses invalid input', async () => {
    const { variantId } = await createMug();
    const params = { cartId: await createCart(variantId), total: 900 };

    const withPrice = (price: number) =>
      quote({ ...params, charges: [{ kind: 'fee', name: 'Wrapping', price }] });

    await expect(
      shop.run((a) => a.createQuoteFromCart({ ...params, currency: 'eur' })),
    ).rejects.toThrow('currency');
    await expect(quote({ ...params, expiresAt: new Date(0) })).rejects.toThrow(
      'in the future',
    );
    await expect(
      quote({ ...params, expiresAt: new Date('x') }),
    ).rejects.toThrow('in the future');
    await expect(withPrice(-1)).rejects.toThrow('whole number');
    await expect(withPrice(0.5)).rejects.toThrow('whole number');
  });
});

describe('an active quote', () => {
  it('keeps its items in stock for its cart only', async () => {
    const { variantId } = await createMug({ stock: 3 });
    const cartId = await createCart(variantId, 2);
    const other = await createCart(variantId, 2);

    await quote({ cartId, total: 1800 });

    expect((await getCart(cartId)).items[0]!.problem).toBeNull();
    expect((await getCart(other)).items[0]!.problem).toBe('not_enough_stock');

    await expect(quote({ cartId: other, total: 1800 })).rejects.toThrow(
      "aren't enough",
    );
    await expect(add(other, variantId)).rejects.toThrow("aren't enough");
  });

  it('is the only one to get the last item when several are made at the same time', async () => {
    const { variantId } = await createMug({ stock: 1 });
    const carts = await Promise.all(
      Array.from({ length: 6 }, () => createCart(variantId)),
    );

    const results = await Promise.allSettled(
      carts.map((cartId) => quote({ cartId, total: 900 })),
    );

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(
      1,
    );
  });

  it('is the only one of its cart, also when made at the same time', async () => {
    const { variantId } = await createMug();
    const cartId = await createCart(variantId);

    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () => quote({ cartId, total: 900 })),
    );

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(
      1,
    );
  });

  it("doesn't let its cart be changed", async () => {
    const { variantId } = await createMug();
    const cartId = await createCart(variantId);
    const itemId = (await getCart(cartId)).items[0]!.id;

    await quote({ cartId, total: 900 });

    await expect(add(cartId, variantId)).rejects.toThrow('is being paid');
    await expect(
      shop.run((a) => a.updateCartItem({ id: itemId, quantity: 2 })),
    ).rejects.toThrow('is being paid');
    await expect(shop.run((a) => a.deleteCartItem(itemId))).rejects.toThrow(
      'is being paid',
    );
  });

  it("lets a guest's cart be claimed, without joining it with another", async () => {
    const { variantId } = await createMug();
    const customer = await shop.run((actions) =>
      actions.createCustomer({ name: 'Ada' }),
    );
    const existing = await createCart(variantId, 1, customer.id);
    const cartId = await createCart(variantId);
    const { id } = await quote({ cartId, total: 900 });

    const claimed = await shop.run((actions) =>
      actions.claimCart({ cartId, customerId: customer.id }),
    );

    expect(claimed).toEqual({ id: cartId });
    expect((await getQuote(id))!.customerId).toBe(customer.id);
    expect((await getCart(existing)).items).toHaveLength(1);
  });

  it("doesn't let a guest's items be added to its cart", async () => {
    const { variantId } = await createMug();
    const customer = await shop.run((actions) =>
      actions.createCustomer({ name: 'Ada' }),
    );
    const guest = await createCart(variantId);

    await quote({
      cartId: await createCart(variantId, 1, customer.id),
      total: 900,
    });

    await expect(
      shop.run((actions) =>
        actions.claimCart({ cartId: guest, customerId: customer.id }),
      ),
    ).rejects.toMatchObject({ code: 'CART_BEING_PAID' });
  });
});

describe.each([
  ['cancelled', cancel],
  ['expired', expire],
])('a quote that is %s', (_, end) => {
  it('frees its items and its cart, and is kept', async () => {
    const { variantId } = await createMug({ stock: 2 });
    const cartId = await createCart(variantId);
    const other = await createCart(variantId);
    const { id } = await quote({ cartId, total: 900 });

    await end(id);

    expect((await getCart(cartId)).quoteId).toBeNull();

    await add(other, variantId);
    await quote({ cartId: other, total: 1800 });

    expect(await getQuote(id)).toMatchObject({
      total: 900,
      items: [{ quantity: 1 }],
    });
  });
});

describe('cancelQuote', () => {
  it('keeps when it was cancelled first', async () => {
    const { variantId } = await createMug();
    const { id } = await quote({
      cartId: await createCart(variantId),
      total: 900,
    });

    await cancel(id);

    const first = (await getQuote(id))!.cancelledAt;

    await cancel(id);

    expect(first).not.toBeNull();
    expect((await getQuote(id))!.cancelledAt).toEqual(first);
  });

  it('needs a quote', async () => {
    await expect(cancel(unknownId)).rejects.toThrow("doesn't exist");
  });
});

describe('listQuotes', () => {
  const quoteFor = async (name: string, expiresAt?: Date) => {
    const { variantId } = await createMug();
    const cartId = await createCart(variantId);

    return shop.run((actions) =>
      actions.createQuoteFromCart({
        cartId,
        total: 900,
        currency: 'EUR',
        name,
        email: `${name}@example.com`,
        expiresAt,
      }),
    );
  };

  const listed = async (query: ListQuotesQuery) =>
    (await shop.run((actions) => actions.listQuotes(query))).quotes.map(
      ({ name, status }) => [name, status],
    );

  it('gives the newest first, with what became of them', async () => {
    const ordered = await quoteFor('list-ordered');
    const cancelled = await quoteFor('list-cancelled');
    const expired = await quoteFor('list-expired');

    await quoteFor('list-open');

    const order = await shop.run(async (actions) => {
      await actions.cancelQuote(cancelled.id);

      return actions.placeOrder(ordered.id);
    });

    // An order is what counts, also when its quote has expired since
    await shop.db
      .update(Quotes)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where((t) => inArray(t.id, [ordered.id, expired.id]));

    const all = [
      ['list-open', 'open'],
      ['list-expired', 'expired'],
      ['list-cancelled', 'cancelled'],
      ['list-ordered', 'ordered'],
    ] as const;

    expect(await listed({ search: 'LIST-' })).toEqual(all);

    for (const [name, status] of all) {
      expect(await listed({ search: 'list-', status })).toEqual([
        [name, status],
      ]);
    }

    expect(
      await shop.run((actions) => actions.getQuote(ordered.id)),
    ).toMatchObject({
      status: 'ordered',
      order: { id: order.id, number: order.number },
    });
    expect(
      await shop.run((actions) => actions.getQuote(expired.id)),
    ).toMatchObject({ status: 'expired', order: null });
  });
});
