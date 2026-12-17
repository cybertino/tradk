import { columnsOf, eq, sql, type DbContext, type SqlExpression } from '@tradk/db';

import { ProductVariants } from '../products/tables/index.js';
import { LineItems } from '../quotes/tables/index.js';

/** Keeps a quote's items in stock for its order. The quote did so until now. */
export async function reserveItems(db: DbContext, quoteId: string): Promise<void> {
  await updateVariants(db, quoteId, (quantity) => ({ reserved: plus('reserved', quantity) }));
}

/** Makes reserved items available again. */
export async function releaseItems(db: DbContext, quoteId: string): Promise<void> {
  await updateVariants(db, quoteId, (quantity) => ({ reserved: plus('reserved', -quantity) }));
}

/** Takes reserved items out of stock. `stock` stays empty if it isn't tracked. */
export async function takeItems(db: DbContext, quoteId: string): Promise<void> {
  await updateVariants(db, quoteId, (quantity) => ({
    reserved: plus('reserved', -quantity),
    stock: plus('stock', -quantity),
  }));
}

/** Calculated by the database, so changes at the same time don't overwrite each other. */
function plus(column: 'reserved' | 'stock', quantity: number): SqlExpression<number> {
  return sql<number>`${columnsOf(ProductVariants)[column]} + ${quantity}`;
}

/** Updates each variant of a quote's items once, with the quantity of all its items. */
async function updateVariants(
  db: DbContext,
  quoteId: string,
  changes: (quantity: number) => { reserved: SqlExpression<number>; stock?: SqlExpression<number> },
): Promise<void> {
  const quantities = await variantQuantities(db, quoteId);

  // Always in the same order, or two orders could wait for each other forever
  for (const id of [...quantities.keys()].sort()) {
    await db
      .update(ProductVariants)
      .set(changes(quantities.get(id)!))
      .where((t) => eq(t.id, id));
  }
}

/** Without charges, and variants that are deleted. */
async function variantQuantities(db: DbContext, quoteId: string): Promise<Map<string, number>> {
  const items = await db
    .query(LineItems)
    .where((t) => eq(t.quoteId, quoteId));

  const quantities = new Map<string, number>();

  for (const { variantId, quantity } of items) {
    if (variantId !== null) {
      quantities.set(variantId, (quantities.get(variantId) ?? 0) + quantity);
    }
  }

  return quantities;
}
