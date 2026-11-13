import { Customer } from '../entities/customer/customer.model.js';
import { FnContext } from '../tools/types.js';
import testModule from '../testModule.js';

export function createCustomer({ db, use }: FnContext) {
  const test = use(testModule);

  test.test('');

  db.insert(Customer).values({
    id: crypto.randomUUID(), // has to be automatic
    name: 'Customer',
  });

  db.update(test.products).set({
    price: 100,
  });
}
