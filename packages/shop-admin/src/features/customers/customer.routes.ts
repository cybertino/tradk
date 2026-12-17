import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

import { ALREADY_EXISTS, ById, ListQuery } from '../../listing.routes.js';
import { fieldsOf } from '../../utils/routes.js';

const customerFields = {
  id: z.uuid(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  createdAt: dateTime(),
};

const customerChanges = {
  name: z.string().nullish(),
  email: z.email().nullish(),
  phone: z.string().nullish(),
};

export interface CustomerFields {
  customer?: z.ZodRawShape;
  /** What `updateCustomer` takes besides the shop's own. */
  customerChanges?: z.ZodRawShape;
}

export function customerRoutes<F extends CustomerFields>(fields: F) {
  const AppCustomer = z.object({
    ...customerFields,
    ...fieldsOf(fields, 'customer'),
  });
  const Changes = z.object({
    ...customerChanges,
    ...fieldsOf(fields, 'customerChanges'),
  });

  return {
    /** The newest first. Finds them by name or email. */
    listCustomers: defineRoute({
      method: 'get',
      path: '/customers',
      query: ListQuery,
      response: {
        200: z.object({
          customers: z.array(AppCustomer),
          hasMore: z.boolean(),
        }),
      },
    }),

    getCustomer: defineRoute({
      method: 'get',
      path: '/customers/:id',
      params: ById,
      response: { 200: AppCustomer },
      errors: { NOT_FOUND: 404 },
    }),

    updateCustomer: defineRoute({
      method: 'patch',
      path: '/customers/:id',
      params: ById,
      body: Changes,
      response: { 204: null },
      errors: { NOT_FOUND: 404, ALREADY_EXISTS },
    }),
  };
}
