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

export interface FacetCardProps<F = BaseListedFacet> {
  facet: F;
  /** Where its link goes: it opens in the side panel, and the list stays filtered. */
  path: string;
  /** Whether it's the one in the side panel. */
  opened: boolean;
}

/** The pages about facets, and the components in them that an app can replace. */
export interface FacetPages<R extends AnyAdminRoutes> {
  /** The list, with a facet in the side panel. */
  pages: { facetList: Page };
  slots: { FacetCard: Slot<FacetCardProps<ListedFacetOf<R>>> };
}
