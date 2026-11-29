import { defineModule } from './tools/module.js';

import Customers from './tables/customers.js';
import Orders from './tables/orders.js';

import { createStore } from './functions/createCustomer.js';

import migrations from './migrations/index.js';

export default defineModule({
  tables: {
    Customers,
    Orders,
  },
  functions: {
    createStore,
  },
  migrations,
});
