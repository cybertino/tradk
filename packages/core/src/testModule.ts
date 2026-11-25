import { defineModule } from './tools/module.js';

import { Customers } from './tables/customers.js';
import { Orders } from './tables/orders.js';
import { FnContext } from './tools/types.js';

export default defineModule({
  tables: {
    Customers,
    Orders,
  },
  functions: {
    test: (_context: FnContext, _value: string) => {},
  },
});
