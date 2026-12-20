import { Link } from '@tradk/admin-react';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import type { BaseListedFacet } from '../facet.types.js';

export function DefaultFacetCard({ facet }: { facet: BaseListedFacet }) {
  const { id, name, values } = facet;

  return (
    <Item>
      <ItemContent>
        <ItemTitle>
          <Link to={`/facets/${id}`}>{name}</Link>
        </ItemTitle>
        <ItemDescription>
          {values.map((value) => value.name).join(', ') || 'No values'}
        </ItemDescription>
      </ItemContent>
    </Item>
  );
}
