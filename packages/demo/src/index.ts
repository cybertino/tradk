import { defineModule } from '@tradk/module';

import Customers from './tables/customers.js';
import Orders from './tables/orders.js';

import { createStore } from './functions/createCustomer.js';

import migrations from './migrations/index.js';

export default defineModule({
  name: 'demo',
  tables: {
    Customers,
    Orders,
  },
  functions: {
    createStore,
  },
  migrations,
});
