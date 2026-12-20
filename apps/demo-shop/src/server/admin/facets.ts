import { defineHandlers } from '@tradk/api/server';

import { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';

const { actions } = tradk;

export const facetHandlers = defineHandlers(adminRoutes, {
  listFacets: async () => ({ facets: await actions.listFacets() }),
  getFacet: ({ params: { id } }) => actions.getFacet(id),
  createFacet: ({ body }) => actions.createFacet(body),

  updateFacet: async ({ params: { id }, body }) => {
    await actions.updateFacet({ ...body, id });
  },

  deleteFacet: async ({ params: { id } }) => {
    await actions.deleteFacet(id);
  },

  reorderFacets: async ({ body: { ids } }) => {
    await actions.reorderFacets(ids);
  },
});
