import { eq } from '@tradk/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CartItems, Carts, ProductVariants, type NewCartItem } from '../src/index.js';
import { createTestShop, unknownId, type TestShop } from './helpers/testShop.js';

let shop: TestShop;

beforeAll(async () => {
  shop = await createTestShop();
});

afterAll(async () => {
  await shop?.drop();
});

let count = 0;

/** A product with one variant. Returns both ids. */
async function createMug(fields: { price?: number; stock?: number | null } = {}) {
  const sku = `mug-${++count}`;

  const product = await shop.run((actions) =>
    actions.createProduct({ name: 'Mug', slug: sku, variants: [{ sku, price: 900, ...fields }] }),
  );

  const variant = await shop.db
    .query(ProductVariants)
    .where((v) => eq(v.productId, product.id))
    .first();

  return { productId: product.id, variantId: variant!.id, sku };
}

const createCart = (customerId?: string) => shop.run((actions) => actions.createCart({ customerId }));
const createCustomer = () => shop.run((actions) => actions.createCustomer({ name: 'Ada' }));
const add = (item: NewCartItem) => shop.run((actions) => actions.addCartItem(item));
const getCart = (id: string) => shop.run((actions) => actions.getCart(id));

/** `[variantId, quantity]` of each item. */
const contents = async (id: string) => (await getCart(id)).items.map((item) => [item.variantId, item.quantity]);

const setVariant = (id: string, changes: { price?: number; stock?: number; unavailable?: boolean }) =>
  shop.run((actions) => actions.updateProductVariant({ id, ...changes }));

describe('a cart', () => {
  it('shows what its items cost now, in the order they were added', async () => {
    const cart = await createCart();
    const mug = await createMug({ price: 900 });
    const cup = await createMug({ price: 250 });

    await add({ cartId: cart.id, variantId: mug.variantId });
    await add({ cartId: cart.id, variantId: cup.variantId, quantity: 3 });
    await setVariant(mug.variantId, { price: 1000 });

    expect(await getCart(cart.id)).toMatchObject({
      customerId: null,
      items: [
        { sku: mug.sku, productName: 'Mug', quantity: 1, price: 1000, total: 1000, problem: null },
        { sku: cup.sku, quantity: 3, price: 250, total: 750, problem: null },
      ],
      total: 1750,
    });
  });

  it('is empty at first', async () => {
    expect(await getCart((await createCart()).id)).toMatchObject({ items: [], total: 0 });
  });

  it('has to exist', async () => {
    const { variantId } = await createMug();

    await expect(getCart(unknownId)).rejects.toThrow("doesn't exist");
    await expect(add({ cartId: unknownId, variantId })).rejects.toThrow("doesn't exist");
  });
});

describe('addCartItem', () => {
  it('adds to the item the variant already has', async () => {
    const { id: cartId } = await createCart();
    const { variantId } = await createMug();

    const first = await add({ cartId, variantId, quantity: 2 });
    const second = await add({ cartId, variantId });

    expect(second).toEqual(first);
    expect(await contents(cartId)).toEqual([[variantId, 3]]);
  });

  it("doesn't add to separate items", async () => {
    const { id: cartId } = await createCart();
    const { variantId } = await createMug();

    await add({ cartId, variantId, separate: true });
    await add({ cartId, variantId, separate: true });
    await add({ cartId, variantId });
    await add({ cartId, variantId });

    expect(await contents(cartId)).toEqual([[variantId, 1], [variantId, 1], [variantId, 2]]);
  });

  it('loses nothing when run at the same time', async () => {
    const { id: cartId } = await createCart();
    const { variantId } = await createMug();

    await Promise.all(Array.from({ length: 8 }, () => add({ cartId, variantId })));

    expect(await contents(cartId)).toEqual([[variantId, 8]]);
  });

  it('refuses more than there are, counting all items of the variant', async () => {
    const { id: cartId } = await createCart();
    const { variantId } = await createMug({ stock: 3 });

    await add({ cartId, variantId, quantity: 2, separate: true });

    await expect(add({ cartId, variantId, quantity: 2 })).rejects.toThrow("aren't enough");

    await add({ cartId, variantId });

    expect(await contents(cartId)).toEqual([[variantId, 2], [variantId, 1]]);
  });

  it("doesn't count what others ordered", async () => {
    const { id: cartId } = await createCart();
    const { variantId } = await createMug({ stock: 3 });

    await shop.db.update(ProductVariants).set({ reserved: 2 }).where((v) => eq(v.id, variantId));

    await expect(add({ cartId, variantId, quantity: 2 })).rejects.toThrow("aren't enough");
    await add({ cartId, variantId });
  });

  it("refuses what isn't sold", async () => {
    const { id: cartId } = await createCart();
    const unavailable = await createMug();
    const hidden = await createMug();

    await setVariant(unavailable.variantId, { unavailable: true });
    await shop.run((actions) => actions.updateProduct({ id: hidden.productId, active: false }));

    await expect(add({ cartId, variantId: unavailable.variantId })).rejects.toThrow("isn't available");
    await expect(add({ cartId, variantId: hidden.variantId })).rejects.toThrow("isn't available");

    expect(await contents(cartId)).toEqual([]);
  });

  it.each([0, -1, 1.5, NaN])('refuses a quantity of %s', async (quantity) => {
    const { id: cartId } = await createCart();
    const { variantId } = await createMug();

    await expect(add({ cartId, variantId, quantity })).rejects.toThrow('whole number');
  });
});

describe('items', () => {
  it('are changed and deleted', async () => {
    const { id: cartId } = await createCart();
    const { variantId } = await createMug({ stock: 5 });
    const { id } = await add({ cartId, variantId });

    const setQuantity = (quantity: number) => shop.run((actions) => actions.updateCartItem({ id, quantity }));

    await setQuantity(5);
    await expect(setQuantity(6)).rejects.toThrow("aren't enough");

    expect(await contents(cartId)).toEqual([[variantId, 5]]);

    await shop.run((actions) => actions.deleteCartItem(id));

    expect(await contents(cartId)).toEqual([]);
    await expect(setQuantity(1)).rejects.toThrow("doesn't exist");
  });

  it('show their problem, and can still be lowered', async () => {
    const { id: cartId } = await createCart();
    const { variantId } = await createMug({ stock: 5 });
    const { id } = await add({ cartId, variantId, quantity: 5 });

    await setVariant(variantId, { stock: 1 });

    expect((await getCart(cartId)).items[0]!.problem).toBe('not_enough_stock');

    await shop.run((actions) => actions.updateCartItem({ id, quantity: 2 }));
    await setVariant(variantId, { unavailable: true });

    expect((await getCart(cartId)).items[0]).toMatchObject({ quantity: 2, problem: 'unavailable' });
  });

  it('go when their variant is deleted', async () => {
    const { id: cartId } = await createCart();
    const { productId, variantId } = await createMug();

    await add({ cartId, variantId });
    await shop.run((actions) => actions.deleteProduct(productId));

    expect(await contents(cartId)).toEqual([]);
  });
});

describe('claimCart', () => {
  const claim = (cartId: string, customerId: string) =>
    shop.run((actions) => actions.claimCart({ cartId, customerId }));

  it("makes a guest's cart the customer's", async () => {
    const customer = await createCustomer();
    const cart = await createCart();

    expect(await claim(cart.id, customer.id)).toEqual(cart);
    expect(await claim(cart.id, customer.id)).toEqual(cart);
    expect(await getCart(cart.id)).toMatchObject({ customerId: customer.id });
  });

  it("adds the guest's items to the cart the customer has", async () => {
    const customer = await createCustomer();
    const [both, own, guests, engraved] = [
      await createMug({ stock: 3 }),
      await createMug(),
      await createMug(),
      await createMug(),
    ];

    const existing = await createCart(customer.id);
    const guest = await createCart();

    await add({ cartId: existing.id, variantId: both.variantId, quantity: 2 });
    await add({ cartId: existing.id, variantId: own.variantId });
    await add({ cartId: existing.id, variantId: engraved.variantId });

    await add({ cartId: guest.id, variantId: guests.variantId });
    await add({ cartId: guest.id, variantId: both.variantId, quantity: 2 });
    await add({ cartId: guest.id, variantId: engraved.variantId, separate: true });

    expect(await claim(guest.id, customer.id)).toEqual(existing);

    expect(await contents(existing.id)).toEqual([
      [both.variantId, 4],
      [own.variantId, 1],
      [engraved.variantId, 1],
      [guests.variantId, 1],
      [engraved.variantId, 1],
    ]);

    expect((await getCart(existing.id)).items[0]!.problem).toBe('not_enough_stock');
    expect(await shop.db.query(Carts).where((c) => eq(c.id, guest.id))).toEqual([]);
  });

  it("refuses another customer's cart", async () => {
    const cart = await createCart((await createCustomer()).id);
    const other = await createCustomer();

    await expect(claim(cart.id, other.id)).rejects.toThrow('belongs to another customer');
  });
});

describe('deleteAbandonedCarts', () => {
  it('deletes carts with their items, but not those used since', async () => {
    const { variantId } = await createMug();
    const old = await createCart();
    const used = await createCart();

    await add({ cartId: old.id, variantId });
    await add({ cartId: used.id, variantId });

    const longAgo = new Date('2020-01-01');
    const unusedSince = new Date('2020-02-01');

    await shop.db.update(Carts).set({ updatedAt: longAgo }).where((c) => eq(c.id, old.id));
    await shop.db.update(Carts).set({ updatedAt: longAgo }).where((c) => eq(c.id, used.id));

    // Changing an item counts as using the cart
    await add({ cartId: used.id, variantId });

    expect(await shop.run((actions) => actions.deleteAbandonedCarts({ unusedSince }))).toEqual({ count: 1 });

    expect(await shop.db.query(CartItems).where((i) => eq(i.cartId, old.id))).toEqual([]);
    expect(await contents(used.id)).toEqual([[variantId, 2]]);
  });
});
