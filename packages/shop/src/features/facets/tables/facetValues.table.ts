import { Table, many, one, randomUuid, uuid, string, text } from '@tradk/db';

import { ProductFacets, Products } from '../../products/tables/index.js';
import { Facets } from './facets.table.js';

export class FacetValues extends Table('facet_values') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  description = text();
  facetId = uuid().references(() => Facets);

  facet = one(() => Facets, this.facetId);

  products = many(() => Products).through(
    () => ProductFacets,
    (link) => [link.facetValueId, link.productId],
  );
}
