import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

import { ListQuery } from '../shared/listing.js';
import { columnsShape, type PluginsFields } from '../shared/pluginFields.js';

const OrderStatus = z.enum(['open', 'completed', 'cancelled']);

const ListOrdersQuery = ListQuery.extend({ status: OrderStatus.optional() });

export type ListOrdersQuery = z.output<typeof ListOrdersQuery>;

const orderShape = {
  id: z.uuid(),
  /** For people, e.g. on the phone. */
  number: z.int(),
  status: OrderStatus,
  /** When it was placed. */
  createdAt: dateTime(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  /** Its ISO 4217 code, e.g. `EUR`. */
  currency: z.string(),
  /** In the currency's smallest unit, e.g. cents. */
  total: z.int(),
};

/** As it was ordered: the catalog may have changed since. */
const OrderItem = z.object({
  id: z.uuid(),
  kind: z.enum(['product', 'shipping', 'fee']),
  name: z.string(),
  variantName: z.string().nullable(),
  sku: z.string().nullable(),
  unitPrice: z.int(),
  quantity: z.int(),
  total: z.int(),
});

const detailShape = {
  /** Empty for a guest. */
  customerId: z.uuid().nullable(),
  country: z.string().nullable(),
  region: z.string().nullable(),
  city: z.string().nullable(),
  address: z.string().nullable(),
  postalCode: z.string().nullable(),
  /** From the customer, e.g. for the delivery. */
  note: z.string().nullable(),
  items: z.array(OrderItem),
};

const ById = z.object({ id: z.uuid() });

export function orderRoutes<P extends PluginsFields>(pluginFields: P) {
  const ListedOrder = z.object({ ...orderShape, ...columnsShape(pluginFields, 'Orders') });
  const Order = z.object({ ...orderShape, ...detailShape, ...columnsShape(pluginFields, 'Orders') });

  return {
    /** The newest first. Finds them by number, or by the customer's name, email or phone. */
    listOrders: defineRoute({
      method: 'get',
      path: '/orders',
      query: ListOrdersQuery,
      response: { 200: z.object({ orders: z.array(ListedOrder), hasMore: z.boolean() }) },
    }),

    getOrder: defineRoute({
      method: 'get',
      path: '/orders/:id',
      params: ById,
      response: { 200: Order },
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

export type OrderRoutes = ReturnType<typeof orderRoutes<{}>>;
