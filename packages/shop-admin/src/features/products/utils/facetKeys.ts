/** How the URL and the API have facets' values: `material.cotton,brand.acme`. A facet's code can't have a dot. */
export function facetKey(facetCode: string, valueCode: string): string {
  return `${facetCode}.${valueCode}`;
}

export function facetKeysOf(text: string): string[] {
  return text.split(',').filter((key) => key !== '');
}

/** `material.cotton,material.wool` is `{ material: ['cotton', 'wool'] }`, as the shop's actions take it. */
export function facetValuesOf(text: string): Record<string, string[]> {
  const values = new Map<string, string[]>();

  for (const key of facetKeysOf(text)) {
    const [facet = '', ...rest] = key.split('.');

    values.set(facet, [...(values.get(facet) ?? []), rest.join('.')]);
  }

  return Object.fromEntries(values);
}
