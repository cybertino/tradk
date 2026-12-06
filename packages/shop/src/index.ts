import { defineModule } from '@tradk/module';

import { routeContext } from './routeContext.js';

import { Products } from './tables/products.table.js';
import { Facets } from './tables/facets.table.js';
import { FacetValues } from './tables/facetValues.table.js';

import { createProduct } from './functions/createProduct.js';

import migrations from './migrations/index.js';

export default defineModule({
  name: 'shop',
  tables: {
    Products,
    Facets,
    FacetValues,
  },
  functions: {
    createProduct,
  },
  migrations,
  routeContext,
});
