import { defineModule } from '@tradk/module';

import { routeContext } from './routeContext.js';

import * as facets from './features/facets/index.js';
import * as products from './features/products/index.js';

import migrations from './migrations/index.js';

export default defineModule({
  name: 'shop',
  tables: {
    ...facets.tables,
    ...products.tables,
  },
  functions: {
    ...facets.functions,
    ...products.functions,
  },
  routes: [...products.routes],
  migrations,
  routeContext,
});
