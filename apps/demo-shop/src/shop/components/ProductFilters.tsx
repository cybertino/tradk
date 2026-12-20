'use client';

import type { ResponseOf } from '@tradk/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import type { shopRoutes } from '../../contract/shop';
import { dataOf, shopClient } from '../data/shopClient';
import { facetKey } from '../utils/facetKeys';

type Facet = ResponseOf<typeof shopRoutes.listFacets>['facets'][number];

interface ProductFiltersProps {
  /** The keys of the chosen values. */
  chosen: string[];
  onChange(chosen: string[]): void;
}

/** The facets that the products have. On a narrow screen they're behind a button. */
export function ProductFilters({ chosen, onChange }: ProductFiltersProps) {
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['facets', chosen],
    queryFn: () => dataOf(shopClient.listFacets({ query: { facet: chosen } })),
    placeholderData: keepPreviousData,
  });

  const facets = data?.facets ?? [];

  // What's chosen may not be there any more, and can still be cleared
  if (facets.length === 0 && chosen.length === 0) {
    return null;
  }

  const toggle = (key: string, checked: boolean) =>
    onChange(
      checked ? [...chosen, key] : chosen.filter((other) => other !== key),
    );

  return (
    <aside className="shop-filters" aria-label="Filters">
      <button
        className="shop-filters-button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {chosen.length > 0 ? `Filter (${chosen.length})` : 'Filter'}
      </button>

      <div className={open ? 'shop-facets open' : 'shop-facets'}>
        {facets.map((facet) => (
          <FacetFilter
            key={facet.id}
            facet={facet}
            chosen={chosen}
            onToggle={toggle}
          />
        ))}

        {chosen.length > 0 && (
          <button onClick={() => onChange([])}>Clear filters</button>
        )}
      </div>
    </aside>
  );
}

interface FacetFilterProps {
  facet: Facet;
  chosen: string[];
  onToggle(key: string, checked: boolean): void;
}

function FacetFilter({ facet, chosen, onToggle }: FacetFilterProps) {
  return (
    <fieldset>
      <legend>{facet.name}</legend>

      {facet.values.map(({ id, code, name, productCount }) => {
        const key = facetKey(facet.code, code);
        const checked = chosen.includes(key);

        return (
          <label key={id}>
            <input
              type="checkbox"
              checked={checked}
              disabled={!checked && productCount === 0}
              onChange={(event) => onToggle(key, event.target.checked)}
            />
            {name} <small>({productCount})</small>
          </label>
        );
      })}
    </fieldset>
  );
}
