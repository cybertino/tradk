/** What a list is filtered by, by the names in the URL. `''` and `false`: not by that. */
type FilterValues = Record<string, string | boolean>;

/** A path with the filter, and the page if it isn't the first: `/products?search=mug&soldOut=true&page=2`. */
export function pathWith<F extends object>(
  path: string,
  filter: F & { [K in keyof F]: string | boolean },
  page = 1,
): string {
  const query = new URLSearchParams();

  for (const [name, value] of Object.entries(filter as FilterValues)) {
    if (value) {
      query.set(name, String(value));
    }
  }

  if (page > 1) {
    query.set('page', String(page));
  }

  return query.size > 0 ? `${path}?${query}` : path;
}

/** How many filters are set. */
export function filterCount<F extends object>(
  filter: F & { [K in keyof F]: string | boolean },
): number {
  return Object.values(filter as FilterValues).filter((value) =>
    typeof value === 'string' ? value.trim() : value,
  ).length;
}
