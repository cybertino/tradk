import { defineRoute } from '@tradk/api';
import { z } from 'zod';

import { ALREADY_EXISTS, ById } from '../../listing.routes.js';

const facetFields = {
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
};

const FacetValue = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
});

const NewValue = z.object({ code: z.string().min(1), name: z.string().min(1) });

const NewFacet = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  /** In the order to show them. */
  values: z.array(NewValue),
});

const FacetChanges = NewFacet.extend({
  /** All that it will have. Those without an id are new. */
  values: z.array(NewValue.extend({ id: z.uuid().optional() })),
  /** With `values`: those to delete, also from products. */
  deletedValueIds: z.array(z.uuid()),
}).partial();

export function facetRoutes() {
  return {
    /** All of them, in their order. */
    listFacets: defineRoute({
      method: 'get',
      path: '/facets',
      response: {
        200: z.object({
          facets: z.array(
            z.object({
              ...facetFields,
              /** How many products have any of its values. */
              productCount: z.int(),
              values: z.array(FacetValue),
            }),
          ),
        }),
      },
    }),

    getFacet: defineRoute({
      method: 'get',
      path: '/facets/:id',
      params: ById,
      response: {
        200: z.object({
          ...facetFields,
          /** How many products have any of its values. */
          productCount: z.int(),
          values: z.array(FacetValue.extend({ productCount: z.int() })),
        }),
      },
      errors: { NOT_FOUND: 404 },
    }),

    createFacet: defineRoute({
      method: 'post',
      path: '/facets',
      body: NewFacet,
      response: { 201: ById },
      errors: { ALREADY_EXISTS },
    }),

    updateFacet: defineRoute({
      method: 'patch',
      path: '/facets/:id',
      params: ById,
      body: FacetChanges,
      response: { 204: null },
      errors: { NOT_FOUND: 404, ALREADY_EXISTS, LIST_CHANGED: 409 },
    }),

    deleteFacet: defineRoute({
      method: 'delete',
      path: '/facets/:id',
      params: ById,
      response: { 204: null },
      errors: { NOT_FOUND: 404 },
    }),

    reorderFacets: defineRoute({
      method: 'put',
      path: '/facets/order',
      body: z.object({ ids: z.array(z.uuid()) }),
      response: { 204: null },
      errors: { LIST_CHANGED: 409 },
    }),
  };
}
