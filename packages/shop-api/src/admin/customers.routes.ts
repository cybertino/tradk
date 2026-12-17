import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

import { changesShape, columnsShape, type PluginsFields } from '../shared/pluginFields.js';
import { ALREADY_EXISTS, ListQuery } from '../shared/listing.js';

const customerShape = {
  id: z.uuid(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  createdAt: dateTime(),
};

const changesOfCustomer = {
  name: z.string().nullish(),
  email: z.email().nullish(),
  phone: z.string().nullish(),
};

const CustomerId = z.object({ id: z.uuid() });

export function customerRoutes<P extends PluginsFields>(pluginFields: P) {
  const Customer = z.object({ ...customerShape, ...columnsShape(pluginFields, 'Customers') });
  const Changes = z.object({ ...changesOfCustomer, ...changesShape(pluginFields, 'Customers') });

  return {
    listCustomers: defineRoute({
      method: 'get',
      path: '/customers',
      query: ListQuery,
      response: { 200: z.object({ customers: z.array(Customer), hasMore: z.boolean() }) },
    }),

    getCustomer: defineRoute({
      method: 'get',
      path: '/customers/:id',
      params: CustomerId,
      response: { 200: Customer },
      errors: { NOT_FOUND: 404 },
    }),

    updateCustomer: defineRoute({
      method: 'patch',
      path: '/customers/:id',
      params: CustomerId,
      body: Changes,
      response: { 204: null },
      errors: { NOT_FOUND: 404, ALREADY_EXISTS },
    }),
  };
}

export type CustomerRoutes = ReturnType<typeof customerRoutes<{}>>;
