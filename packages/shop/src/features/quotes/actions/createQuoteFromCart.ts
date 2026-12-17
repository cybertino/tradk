import { columnsOf, eq, sql, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { shopError } from '../../../shared/shopError.js';
import { SORT_ORDER_STEP } from '../../../shared/sortOrder.js';
import { cartContents } from '../../carts/cartContents.js';
import { checkProblem } from '../../carts/cartProblems.js';
import { CartItems } from '../../carts/tables/index.js';
import { touchUnquotedCart } from '../../carts/touchCart.js';
import { normalizedEmail } from '../../customers/normalizedEmail.js';
import { ProductVariants } from '../../products/tables/index.js';
import { LineItems, Quotes, type LineItemKind } from '../tables/index.js';

const DEFAULT_MINUTES = 30;

/** What's paid besides the products. */
export interface QuoteCharge {
  kind: Exclude<LineItemKind, 'product'>;
  /** As the customer sees it, e.g. "Delivery by courier". */
  name: string;
  /** In the currency's smallest unit. 0 if it's free. */
  price: number;
}

export interface NewCartQuote {
  cartId: string;
  /** The total the customer saw, with the charges. Fails if it's another by now. */
  total: number;
  /** Its ISO 4217 code, e.g. `EUR`. */
  currency: string;
  charges?: QuoteCharge[];
  /** In 30 minutes if left out. The payment should expire by then too. */
  expiresAt?: Date;

  name?: string | null;
  email?: string | null;
  phone?: string | null;

  country?: string | null;
  region?: string | null;
  city?: string | null;
  address?: string | null;
  postalCode?: string | null;

  note?: string | null;
}

type Cart = Awaited<ReturnType<typeof cartContents>>;

/**
 * Fixes what a cart has and costs now, for the customer to pay. Until the quote
 * expires or is cancelled, its items are kept in stock and the cart can't be
 * changed.
 */
export const createQuoteFromCart = defineAction(async ({ db }, params: NewCartQuote) => {
  const { cartId, total, charges = [], expiresAt = defaultExpiry(), email, ...details } = params;

  checkCurrency(details.currency);
  checkExpiry(expiresAt);
  charges.forEach(checkCharge);

  await touchUnquotedCart(db, cartId);
  await lockVariants(db, cartId);

  const cart = await cartContents(db, cartId);

  checkItems(cart);

  const items = [...cart.items.map(productItem), ...charges.map(chargeItem)];

  checkTotal(total, items);

  const [quote] = await db
    .insert(Quotes)
    .values({
      ...details,
      source: 'cart',
      cartId,
      customerId: cart.customerId,
      email: normalizedEmail(email),
      total,
      expiresAt,
    })
    .returning((t) => ({ id: t.id }));

  await db
    .insert(LineItems)
    .values(items.map((item, i) => ({ ...item, quoteId: quote!.id, sortOrder: (i + 1) * SORT_ORDER_STEP })));

  return { id: quote!.id, expiresAt };
});

function defaultExpiry(): Date {
  return new Date(Date.now() + DEFAULT_MINUTES * 60_000);
}

function checkCurrency(currency: string): void {
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error(`The currency has to be a code like "EUR", not "${currency}".`);
  }
}

function checkExpiry(expiresAt: Date): void {
  // Not `<=`, so an invalid date is refused too
  if (!(expiresAt.getTime() > Date.now())) {
    throw new Error('A quote has to expire in the future.');
  }
}

function checkCharge({ name, price }: QuoteCharge): void {
  if (!Number.isSafeInteger(price) || price < 0) {
    throw new Error(`The price of "${name}" has to be a whole number from 0, not ${price}.`);
  }
}

function checkItems(cart: Cart): void {
  if (cart.items.length === 0) {
    throw shopError('CART_EMPTY', `Cart "${cart.id}" is empty.`, { cartId: cart.id });
  }

  for (const item of cart.items) {
    checkProblem(item.problem, item);
  }
}

function checkTotal(expected: number, items: { total: number }[]): void {
  const total = items.reduce((sum, item) => sum + item.total, 0);

  if (total !== expected) {
    throw shopError('TOTAL_CHANGED', `The total is ${total} by now, not ${expected}.`, { total });
  }
}

/**
 * Makes quotes with the same variants wait for each other, so they can't both
 * get the last one. Always in the same order, or they could wait forever.
 */
async function lockVariants(db: DbContext, cartId: string): Promise<void> {
  const items = await db
    .query(CartItems)
    .where((t) => eq(t.cartId, cartId));

  const ids = [...new Set(items.map((item) => item.variantId))].sort();

  for (const id of ids) {
    await db
      .update(ProductVariants)
      .set({ updatedAt: sql<Date>`${columnsOf(ProductVariants).updatedAt}` })
      .where((t) => eq(t.id, id));
  }
}

function productItem(item: Cart['items'][number]) {
  return {
    cartItemId: item.id,
    variantId: item.variantId,
    kind: 'product' as const,
    name: item.productName,
    variantName: item.variantName,
    sku: item.sku,
    unitPrice: item.price,
    quantity: item.quantity,
    total: item.total,
  };
}

function chargeItem({ kind, name, price }: QuoteCharge) {
  return { kind, name, unitPrice: price, quantity: 1, total: price };
}
