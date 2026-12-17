import {
  bindExtension,
  defineMigration,
  extendedTableClass,
  integer,
  many,
  one,
  randomUuid,
  Table,
  timestamp,
  TableExtension,
  uuid,
} from '@tradk/db';

import type { TestPackage } from '../helpers/testDb.js';
import { Categories, Products } from './shop.js';

/** The `ratings` package's columns in shop's products. */
export class ProductRatings extends TableExtension(Products, 'ratings') {
  average = integer().notNull().default(0);
  ratedAt = timestamp({ withTimezone: true });
}

/** The `ratings` package's own table, with relations to products as that package sees them. */
export class Votes extends Table('votes') {
  id = uuid().primaryKey().default(randomUuid());
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });
  stars = integer().notNull();

  product = one(() => ProductRatings, this.productId);

  /** An explicit join on a column of the extension. */
  productsWithAverage = many(
    () => ProductRatings,
    (products) => ({
      from: [this.stars],
      to: [products.ratings.average],
    }),
  );
}

/** The `sorting` package's: the same table, extended by another package. */
export class ProductSorting extends TableExtension(Products, 'sort') {
  order = integer();
  groupId = uuid().references(() => Categories);
}

/** Products with the columns of both, as an app sees them. */
export const AllProducts = extendedTableClass(Products, {
  ratings: bindExtension(ProductRatings, 'ratings'),
  sort: bindExtension(ProductSorting, 'sort'),
});

/** The other direction: relations added to the table. */
export class RatedProducts extends AllProducts {
  votes = many(() => Votes).inverseOf('product');
}

const createVotes = defineMigration({
  id: '20261214000000_create_votes',
  version: null,
  core: '0.0.0',

  async up(ctx) {
    await ctx.createTable('votes', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'product_id', type: { kind: 'uuid' }, notNull: true },
        { name: 'stars', type: { kind: 'integer' }, notNull: true },
      ],
      primaryKey: { name: 'votes_pkey', columns: ['id'] },
    });

    await ctx.addForeignKey('votes', {
      name: 'votes_product_id_fkey',
      columns: ['product_id'],
      references: { core: true, table: 'products', columns: ['id'] },
      onDelete: 'cascade',
    });
  },

  down: (ctx) => ctx.dropTable('votes'),
});

const addRatings = defineMigration({
  id: '20261215000000_add_ratings',
  version: null,
  core: '0.0.0',

  async up(ctx) {
    await ctx.coreTable('products').addColumn({
      name: 'average',
      type: { kind: 'integer' },
      notNull: true,
      default: 0,
    });

    await ctx.coreTable('products').addColumn({
      name: 'rated_at',
      type: { kind: 'timestamp', withTimezone: true },
    });
  },

  async down(ctx) {
    await ctx.coreTable('products').dropColumn('rated_at');

    await ctx.coreTable('products').dropColumn('average');
  },
});

const addSorting = defineMigration({
  id: '20261215000000_add_sorting',
  version: null,
  core: '0.0.0',

  async up(ctx) {
    await ctx
      .coreTable('products')
      .addColumn({ name: 'order', type: { kind: 'integer' } });

    await ctx
      .coreTable('products')
      .addColumn({ name: 'group_id', type: { kind: 'uuid' } });

    await ctx.coreTable('products').addForeignKey({
      name: 'group_id_fkey',
      columns: ['group_id'],
      references: { core: true, table: 'categories', columns: ['id'] },
    });
  },
});

export const ratings: TestPackage = {
  namespace: 'ratings',
  key: 'ratings',
  tables: [Votes],
  extensions: [ProductRatings],
  migrations: [createVotes, addRatings],
};

export const sorting: TestPackage = {
  namespace: 'sort',
  key: 'sort',
  tables: [],
  extensions: [ProductSorting],
  migrations: [addSorting],
};
