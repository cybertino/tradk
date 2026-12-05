import { defineFn, use } from '@tradk/module';
import externalModule from '../externalModule.js';
import Stores from '../tables/stores.js';

export const createStore = defineFn(({ db }) => {
  const { Products, createProduct } = use(externalModule);

  createProduct('');

  db.insert(Stores).values({
    name: 'My store',
  });

  db.update(Stores).set({
    name: 'Megastore',
  });

  db.query(Products).select((p) => ({
    productId: p.id,
  }));
});
