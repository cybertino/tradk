import { defineModule } from './tools/module.js';

import { customers } from './tables/customers.js';
import { products } from './tables/products.js';
import { FnContext } from './tools/types.js';

export default defineModule({
  tables: {
    customers,
    products,
  },
  functions: {
    test: (_context: FnContext, _value: string) => {},
  },
});
