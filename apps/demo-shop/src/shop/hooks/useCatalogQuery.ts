'use client';

import { useSearchParams } from 'next/navigation';

export interface CatalogQuery {
  /** As `facetKey()` makes them. */
  facet: string[];
  page: number;
}

/** Which products are shown. It's in the URL, so it can be shared, and the browser's "Back" undoes it. */
export function useCatalogQuery(): [
  CatalogQuery,
  (query: CatalogQuery) => void,
] {
  const params = useSearchParams();
  const page = Number(params.get('page'));

  return [
    {
      facet: params.getAll('facet'),
      page: Number.isInteger(page) && page > 0 ? page : 1,
    },
    show,
  ];
}

/** Next.js notices it, and doesn't have to ask the server for the page again. */
function show({ facet, page }: CatalogQuery): void {
  const params = new URLSearchParams(facet.map((key) => ['facet', key]));

  if (page > 1) {
    params.set('page', String(page));
  }

  const search = params.toString();

  window.history.pushState(null, '', search ? `/?${search}` : '/');
}
