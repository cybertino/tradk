/** How the URL has a facet's value: `?facet=material.cotton`. A facet's code can't have a dot. */
export function facetKey(facetCode: string, valueCode: string): string {
  return `${facetCode}.${valueCode}`;
}

/** `['material.cotton', 'material.wool']` is `{ material: ['cotton', 'wool'] }`. */
export function facetValuesOf(keys: string[]): Record<string, string[]> {
  const values = new Map<string, string[]>();

  for (const key of keys) {
    const [facet = '', ...rest] = key.split('.');

    values.set(facet, [...(values.get(facet) ?? []), rest.join('.')]);
  }

  return Object.fromEntries(values);
}
