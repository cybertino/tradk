import { FnContext } from '../tools/types.js';
import externalModule from '../externalModule.js';
import stores from '../tables/stores.js';

export function createStore({ db, use }: FnContext) {
  const { products, createProduct } = use(externalModule);

  createProduct('');

  db.insert(stores).values({
    name: 'My store',
  });

  db.update(stores).set({
    name: 'Megastore',
  });

  db.query(products).select((p) => ({
    productId: p.id,
  }));
}
