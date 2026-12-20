import type { BaseListedFacet } from '../facet.types.js';

/** Which facets the list shows. It's in the URL too. */
export interface FacetFilter {
  /** In the names of a facet and its values. */
  search: string;
  /** Only those that no product has. */
  unused: boolean;
}

export const NO_FILTER: FacetFilter = { search: '', unused: false };

/** From the URL: `?search=cotton&unused=true`. */
export function filterOf(query: Record<string, string>): FacetFilter {
  return { search: query.search ?? '', unused: query.unused === 'true' };
}

export function matchesFilter(
  facet: BaseListedFacet,
  { search, unused }: FacetFilter,
): boolean {
  const text = search.trim().toLowerCase();
  const names = [facet.name, ...facet.values.map(({ name }) => name)];

  return (
    names.some((name) => name.toLowerCase().includes(text)) &&
    (!unused || facet.productCount === 0)
  );
}
