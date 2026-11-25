import { FnContext } from '../tools/types.js';
import testModule from '../testModule.js';

export function createCustomer({ db, useModels, useFunctions }: FnContext) {
  const { Customer } = useModels(testModule);
  const { test } = useFunctions(testModule);

  test('');

  db.insert(Customer).values({
    id: crypto.randomUUID(), // has to be automatic
    name: 'Customer',
  });

  db.update(Customer).set({
    name: 'Changed',
  });

  db.query(Customer).select((c) => ({
    customerId: c.id,
  }));
}
