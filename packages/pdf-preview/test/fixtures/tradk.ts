import { createTradk, defineCore } from '@tradk/framework';

/** Without a database: the documents' `load()` doesn't use it. */
const db = {
  connect() {},
  async disconnect() {},
  createContext: () => context,
};

const context = {
  transaction: (fn: (tx: unknown) => unknown) => fn(context),
};

export const tradk = createTradk({
  db: db as never,
  core: defineCore({ name: 'shop', tables: {}, actions: {} }),
});
