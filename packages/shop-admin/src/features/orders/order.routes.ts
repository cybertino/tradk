import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

import { ById, ListQuery } from '../../listing.routes.js';
import { fieldsOf } from '../../utils/routes.js';
import { purchaseDetails, purchaseFields } from '../quotes/quote.routes.js';

const OrderStatus = z.enum(['open', 'completed', 'cancelled']);

/** As the list has it, without its items. */
const orderFields = {
  id: z.uuid(),
  /** For people, e.g. on the phone. */
  number: z.int(),
  status: OrderStatus,
  /** When it was placed. */
  createdAt: dateTime(),
  ...purchaseFields,
};

export interface OrderFields {
  /** Also in the list. */
  order?: z.ZodRawShape;
}

export function orderRoutes<F extends OrderFields>(fields: F) {
  const ListedOrder = z.object({
    ...orderFields,
    ...fieldsOf(fields, 'order'),
  });
  const FullOrder = z.object({
    ...orderFields,
    ...purchaseDetails,
    ...fieldsOf(fields, 'order'),
  });

  return {
    /** The newest first. Finds them by number, or by the customer's name, email or phone. */
    listOrders: defineRoute({
      method: 'get',
      path: '/orders',
      query: ListQuery.extend({ status: OrderStatus.optional() }),
      response: {
        200: z.object({ orders: z.array(ListedOrder), hasMore: z.boolean() }),
      },
    }),

    getOrder: defineRoute({
      method: 'get',
      path: '/orders/:id',
      params: ById,
      response: { 200: FullOrder },
      errors: { NOT_FOUND: 404 },
    }),

    /** Its items can be sold again. */
    cancelOrder: defineRoute({
      method: 'post',
      path: '/orders/:id/cancel',
      params: ById,
      response: { 204: null },
      errors: { NOT_FOUND: 404, ORDER_COMPLETED: 409 },
    }),

    /** For when the customer has the items: they're taken out of stock. */
    completeOrder: defineRoute({
      method: 'post',
      path: '/orders/:id/complete',
      params: ById,
      response: { 204: null },
      errors: { NOT_FOUND: 404, ORDER_CANCELLED: 409 },
    }),
  };
}
