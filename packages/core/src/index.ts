import { defineModule } from './tools/module.js';

import { Customers } from './tables/customers.js';
import { Orders } from './tables/orders.js';

import { createCustomer } from './functions/createCustomer.js';

export default defineModule({
  tables: {
    Customers,
    Orders,
  },
  functions: {
    createCustomer,
  },
});
