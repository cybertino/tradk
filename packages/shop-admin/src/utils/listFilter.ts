/** What a list is filtered by, by the names in the URL. `''` and `false`: not by that. */
type FilterValues = Record<string, string | boolean>;

/** A path with the filter: `/products?search=mug&soldOut=true`. */
export function pathWith<F extends object>(
  path: string,
  filter: F & { [K in keyof F]: string | boolean },
): string {
  const query = new URLSearchParams();

  for (const [name, value] of Object.entries(filter as FilterValues)) {
    if (value) {
      query.set(name, String(value));
    }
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
