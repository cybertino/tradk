import { defineModule } from './tools/module.js';

import { customers } from './tables/customers.js';
import { products } from './tables/products.js';

import { createCustomer } from './functions/createCustomer.js';

export default defineModule({
  tables: {
    customers,
    products,
  },
  functions: {
    createCustomer,
  },
});
