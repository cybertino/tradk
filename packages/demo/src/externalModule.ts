import { defineFn, defineModule } from '@tradk/module';

import Products from './tables/products.js';
import ProductCategories from './tables/productCategories.js';

export default defineModule({
  name: 'catalog',
  tables: {
    Products,
    ProductCategories,
  },
  functions: {
    createProduct: defineFn((_context, _value: string) => {}),
    createProductCategory: defineFn((_context, _value: string) => {}),
  },
});
