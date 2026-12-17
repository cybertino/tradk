import { and, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { ProductCategories } from '../tables/index.js';

/** Does nothing if the product isn't in the category. */
export const removeProductFromCategory = defineAction(
  async (
    { db },
    { categoryId, productId }: { categoryId: string; productId: string },
  ) => {
    await db
      .delete(ProductCategories)
      .where((t) =>
        and(eq(t.categoryId, categoryId), eq(t.productId, productId)),
      );
  },
);
