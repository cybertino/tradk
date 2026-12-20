import type { Page, Slot } from '@tradk/admin-react';
import type { ResponseOf } from '@tradk/api';

import type { AnyAdminRoutes } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';

/** A facet as the list has it. */
export type ListedFacetOf<R extends AnyAdminRoutes> =
  ResponseOf<R['listFacets']> extends { facets: (infer F)[] } ? F : never;

/** A facet with how many products have it. */
export type FacetOf<R extends AnyAdminRoutes> = ResponseOf<R['getFacet']>;

/** What the shop's own components need. */
export type BaseListedFacet = ListedFacetOf<ShopAdminRoutes>;

export type BaseFacet = FacetOf<ShopAdminRoutes>;

/** The pages about facets, and the components in them that an app can replace. */
export interface FacetPages<R extends AnyAdminRoutes> {
  pages: { facetList: Page; facetCreate: Page; facetDetail: Page };
  slots: { FacetCard: Slot<{ facet: ListedFacetOf<R> }> };
}
