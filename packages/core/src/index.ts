import { defineModule } from './tools/module.js';

import { Customer } from './entities/customer/customer.model.js';
import { Order } from './entities/order/order.model.js';

import { createCustomer } from './functions/createCustomer.js';

export default defineModule({
  models: {
    Customer,
    Order,
  },
  functions: {
    createCustomer,
  },
});
