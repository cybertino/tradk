import { and, eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/found.js';
import { ProductVariants } from '../../products/tables/index.js';
import { checkQuantity, nextSortOrder } from '../cartItems.js';
import { checkVariantInCart } from '../cartProblems.js';
import { CartItems } from '../tables/index.js';
import { touchUnquotedCart } from '../touchCart.js';

export interface NewCartItem {
  cartId: string;
  variantId: string;
  /** 1 if left out. */
  quantity?: number;
  /** An item of its own, which others aren't added to, e.g. for one with an engraving. */
  separate?: boolean;
}

/**
 * Adds a variant to a cart: to the item that already has it, or as a new last
 * one. Fails if the variant isn't available, or there aren't enough of it.
 */
export const addCartItem = defineAction(async ({ db }, params: NewCartItem) => {
  const { cartId, variantId, quantity = 1, separate = false } = params;

  checkQuantity(quantity);
  await touchUnquotedCart(db, cartId);

  const increased = separate ? undefined : await increaseItem(db, { cartId, variantId, quantity });
  const item = increased ?? (await insertItem(db, { cartId, variantId, quantity, separate }));

  await checkVariantInCart(db, cartId, variantId);

  return item;
});

type Item = Required<NewCartItem>;

/** Adds to the cart's item of the variant, if it has one. The cart is locked, so it can't change in between. */
async function increaseItem(db: DbContext, added: Omit<Item, 'separate'>): Promise<{ id: string } | undefined> {
  const item = await db
    .query(CartItems)
    .where((t) => and(eq(t.cartId, added.cartId), eq(t.variantId, added.variantId), eq(t.separate, false)))
    .first();

  if (!item) {
    return undefined;
  }

  await db
    .update(CartItems)
    .set({ quantity: item.quantity + added.quantity })
    .where((t) => eq(t.id, item.id));

  return { id: item.id };
}

async function insertItem(db: DbContext, values: Item): Promise<{ id: string }> {
  const variant = await db
    .query(ProductVariants)
    .where((t) => eq(t.id, values.variantId))
    .first();

  found(variant, 'Product variant', values.variantId);

  const [item] = await db
    .insert(CartItems)
    .values({ ...values, sortOrder: await nextSortOrder(db, values.cartId) })
    .returning((t) => ({ id: t.id }));

  return item!;
}
