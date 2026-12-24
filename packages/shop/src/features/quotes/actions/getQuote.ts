import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Orders } from '../../orders/tables/index.js';
import { quoteStatusOf } from '../internal/quoteStatus.js';
import { Quotes } from '../tables/index.js';

/** With its items, what became of it, and its order if there is one. */
export const getQuote = defineAction(async ({ db }, id: string) => {
  const row = await db
    .query(Quotes)
    .where((t) => eq(t.id, id))
    .with({ items: true })
    .first();

  const quote = found(row, Quotes, id);

  const order = await db
    .query(Orders)
    .where((t) => eq(t.quoteId, id))
    .select((t) => ({ id: t.id, number: t.number }))
    .first();

  return {
    ...quote,
    status: quoteStatusOf(quote, Boolean(order)),
    order: order ?? null,
  };
});
