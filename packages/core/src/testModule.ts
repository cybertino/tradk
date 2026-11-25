import { defineModule } from './tools/module.js';

import { Customer } from './entities/customer/customer.model.js';
import { Order } from './entities/order/order.model.js';
import { FnContext } from './tools/types.js';

export default defineModule({
  models: {
    Customer,
    Order,
  },
  functions: {
    test: (_context: FnContext, _value: string) => {},
  },
});
