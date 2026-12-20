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

/** A path with the filter, so that it's kept when a facet is opened. */
export function withFilter(
  path: string,
  { search, unused }: FacetFilter,
): string {
  const query = new URLSearchParams();

  if (search) {
    query.set('search', search);
  }

  if (unused) {
    query.set('unused', 'true');
  }

  return query.size > 0 ? `${path}?${query}` : path;
}

export function filterCount({ search, unused }: FacetFilter): number {
  return [search.trim() !== '', unused].filter(Boolean).length;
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
