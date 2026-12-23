import { and, eq, type DbContext } from '@tradk/db';
import { defineAction, emit } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { orderCancelled, orderCompleted } from '../events.js';
import { Orders, type OrderStatus } from '../tables/index.js';

type ClosedStatus = Exclude<OrderStatus, 'open'>;

/**
 * Closes an open order, and emits `orderCompleted` or `orderCancelled`.
 * Returns its quote's id, or `undefined` if it had the status already, so
 * there's nothing left to do. Fails if it's closed with the other one.
 */
export const closeOrder = defineAction(
  async ({ db }, { id, status }: { id: string; status: ClosedStatus }) => {
    // Also locks it: of two changes at the same time, the second finds it closed
    const [closed] = await db
      .update(Orders)
      .set({ status })
      .where((t) => and(eq(t.id, id), eq(t.status, 'open')))
      .returning((t) => ({ quoteId: t.quoteId }));

    if (closed) {
      await emit(status === 'completed' ? orderCompleted : orderCancelled, {
        orderId: id,
      });

      return closed.quoteId;
    }

    await checkHasStatus(db, id, status);

    return undefined;
  },
);

async function checkHasStatus(
  db: DbContext,
  id: string,
  status: ClosedStatus,
): Promise<void> {
  const row = await db
    .query(Orders)
    .where((t) => eq(t.id, id))
    .first();

  const order = found(row, Orders, id);

  if (order.status === status) {
    return;
  }

  const code =
    order.status === 'cancelled' ? 'ORDER_CANCELLED' : 'ORDER_COMPLETED';

  throw shopError(code, `Order "${id}" is ${order.status} already.`, {
    orderId: id,
  });
}
