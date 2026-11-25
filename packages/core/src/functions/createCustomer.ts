import { FnContext } from '../tools/types.js';
import testModule from '../testModule.js';

export function createCustomer({ db, use }: FnContext) {
  const { customers, test } = use(testModule);

  test('');

  db.insert(customers).values({
    id: crypto.randomUUID(), // has to be automatic
    name: 'Customer',
  });

  db.update(customers).set({
    name: 'Changed',
  });

  db.query(customers).select((c) => ({
    customerId: c.id,
  }));
}
