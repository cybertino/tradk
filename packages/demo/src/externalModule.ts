import { defineModule } from './tools/module.js';

import { FnContext } from './tools/types.js';
import Products from './tables/products.js';
import ProductCategories from './tables/productCategories.js';

export default defineModule({
  tables: {
    Products,
    ProductCategories,
  },
  functions: {
    createProduct: (_context: FnContext, _value: string) => {},
    createProductCategory: (_context: FnContext, _value: string) => {},
  },
});
