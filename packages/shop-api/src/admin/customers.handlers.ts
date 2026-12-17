import type { Handlers } from '@tradk/api/server';
import { eq, ilike, or } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import type { ListQuery } from '../shared/listing.js';
import { containing, pageOf, pageRange } from '../shared/paging.js';
import type { PluginsFields } from '../shared/pluginFields.js';
import { found, runWithPlugins, shopOf, type ShopTradk } from '../shared/shopTradk.js';
import type { CustomerRoutes } from './customers.routes.js';

export function customerHandlers(
  tradk: ShopTradk,
  pluginFields: PluginsFields,
): Handlers<CustomerRoutes> {
  const { tables, actions } = shopOf(tradk);
  const { Customers } = tables;

  const listCustomers = defineAction(async ({ db }, { search, page }: ListQuery) => {
    const { limit, offset } = pageRange(page);

    const query = db
      .query(Customers)
      .orderBy((t) => t.createdAt, 'desc')
      .orderBy((t) => t.id)
      .limit(limit)
      .offset(offset);

    if (search) {
      query.where((t) => or(ilike(t.name, containing(search)), ilike(t.email, containing(search))));
    }

    return pageOf(await query);
  });

  const getCustomer = defineAction(({ db }, id: string) =>
    db
      .query(Customers)
      .where((t) => eq(t.id, id))
      .first(),
  );

  return {
    listCustomers: async ({ query }) => {
      const { rows, hasMore } = await listCustomers(query);

      return { customers: rows, hasMore };
    },

    getCustomer: async ({ params: { id } }) => found(await getCustomer(id), 'customers', id),

    updateCustomer: async ({ params: { id }, body }) => {
      await runWithPlugins(actions.updateCustomer, pluginFields, { id, body });
    },
  };
}
