import { Table, many, randomUuid, uuid, string, text } from '@tradk/db';

import { FacetValues } from './facetValues.table.js';

export class Facets extends Table('facets') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  description = text();

  values = many(() => FacetValues).inverseOf('facet');
}
