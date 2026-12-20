import {
  Button,
  SidePanelGroup,
  SidePanelSubView,
  useSource,
} from '@tradk/admin-react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseListedFacet } from '../../facets/facet.types.js';
import { facetKey, facetKeysOf } from '../utils/facetKeys.js';
import { ValueChoice } from './ValueChoice.js';

interface FacetValueFiltersProps {
  route: ShopAdminRoutes['listFacets'];
  /** The chosen values, as the URL has them. */
  value: string;
  onChange(value: string): void;
}

/** A row for each facet, which opens its values. Products have to have one of those that are checked. */
export function FacetValueFilters({
  route,
  value,
  onChange,
}: FacetValueFiltersProps) {
  const { data } = useSource(route, {});
  const facets = data?.facets.filter(({ values }) => values.length > 0) ?? [];
  const keys = facetKeysOf(value);

  if (facets.length === 0) {
    return null;
  }

  return (
    <SidePanelGroup title="Facets">
      {facets.map((facet) => (
        <FacetRow
          key={facet.id}
          facet={facet}
          keys={keys}
          onChange={(next) => onChange(next.join())}
        />
      ))}
    </SidePanelGroup>
  );
}

interface FacetRowProps {
  facet: BaseListedFacet;
  /** Those that are checked, of all facets. */
  keys: string[];
  onChange(keys: string[]): void;
}

function FacetRow({ facet, keys, onChange }: FacetRowProps) {
  const options = facet.values.map(({ code, name }) => {
    const key = facetKey(facet.code, code);

    return { key, name, checked: keys.includes(key) };
  });
  const chosen = options.filter(({ checked }) => checked);

  const toggle = (key: string, checked: boolean) =>
    onChange(checked ? [...keys, key] : keys.filter((other) => other !== key));

  /** Those of the other facets stay. */
  const clear = () =>
    onChange(keys.filter((key) => !chosen.some((other) => other.key === key)));

  return (
    <SidePanelSubView
      title={facet.name}
      summary={chosen.map(({ name }) => name).join(', ')}
      footer={chosen.length > 0 && <Button onPress={clear}>Clear</Button>}
    >
      <SidePanelGroup title="Values">
        {options.map(({ key, name, checked }) => (
          <ValueChoice
            key={key}
            name={name}
            checked={checked}
            onChange={(next) => toggle(key, next)}
          />
        ))}
      </SidePanelGroup>
    </SidePanelSubView>
  );
}
