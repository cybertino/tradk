import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Orders } from '../tables/index.js';
import { withQuote } from '../utils/withQuote.js';

/** With who ordered, where to, for how much, and its items as they were ordered. */
export const getOrder = defineAction(async ({ db }, id: string) => {
  const order = await db
    .query(Orders)
    .where((t) => eq(t.id, id))
    .with({ quote: true, items: true })
    .first();

  return withQuote(found(order, Orders, id));
});
