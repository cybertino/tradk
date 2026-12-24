import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

import { ById, ListQuery } from '../../listing.routes.js';

const QuoteStatus = z.enum(['open', 'ordered', 'expired', 'cancelled']);

/** Who buys, and for how much. An order has them of its quote. */
export const purchaseFields = {
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  /** Its ISO 4217 code, e.g. `EUR`. */
  currency: z.string(),
  /** In the currency's smallest unit, e.g. cents. */
  total: z.int(),
};

/** As it was agreed: the catalog may have changed since. */
const LineItem = z.object({
  id: z.uuid(),
  kind: z.enum(['product', 'shipping', 'fee']),
  name: z.string(),
  variantName: z.string().nullable(),
  sku: z.string().nullable(),
  unitPrice: z.int(),
  quantity: z.int(),
  total: z.int(),
});

/** What only one quote or order has, besides what the lists have. */
export const purchaseDetails = {
  /** Empty for a guest. */
  customerId: z.uuid().nullable(),
  country: z.string().nullable(),
  region: z.string().nullable(),
  city: z.string().nullable(),
  address: z.string().nullable(),
  postalCode: z.string().nullable(),
  /** From the customer, e.g. for the delivery. */
  note: z.string().nullable(),
  items: z.array(LineItem),
};

const quoteFields = {
  id: z.uuid(),
  ...purchaseFields,
  /** `open` while it can still be ordered. */
  status: QuoteStatus,
  createdAt: dateTime(),
};

const ListedQuote = z.object(quoteFields);

const FullQuote = z.object({
  ...quoteFields,
  ...purchaseDetails,
  /** Until then its items are kept in stock. */
  expiresAt: dateTime().nullable(),
  cancelledAt: dateTime().nullable(),
  /** What it became. */
  order: z.object({ id: z.uuid(), number: z.int() }).nullable(),
});

export function quoteRoutes() {
  return {
    /** The newest first. Finds them by the customer's name, email or phone. */
    listQuotes: defineRoute({
      method: 'get',
      path: '/quotes',
      query: ListQuery.extend({ status: QuoteStatus.optional() }),
      response: {
        200: z.object({ quotes: z.array(ListedQuote), hasMore: z.boolean() }),
      },
    }),

    getQuote: defineRoute({
      method: 'get',
      path: '/quotes/:id',
      params: ById,
      response: { 200: FullQuote },
      errors: { NOT_FOUND: 404 },
    }),
  };
}
