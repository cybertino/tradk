import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Quotes } from '../tables/index.js';

/** With its items. Also one that expired, or was cancelled or ordered. */
export const getQuote = defineAction(async ({ db }, id: string) => {
  const quote = await db
    .query(Quotes)
    .where((t) => eq(t.id, id))
    .with({ items: true })
    .first();

  return found(quote, Quotes, id);
});
