import {
  Table,
  boolean,
  date,
  decimal,
  defineMigration,
  integer,
  json,
  many,
  now,
  one,
  primaryKey,
  randomUuid,
  string,
  timestamp,
  uuid,
} from '@tradk/db';

import type { TestPackage } from '../helpers/testDb.js';

/** A tree: `parent` is a nullable self-reference, `children` its inverse. */
export class Categories extends Table('categories') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  parentId = uuid().references(() => Categories);

  parent = one(() => Categories, this.parentId);

  children = many(() => Categories).inverseOf('parent');

  /** An explicit join (`Products.category` exists, but isn't used here). */
  products = many(
    () => Products,
    (products) => ({
      from: [this.id],
      to: [products.categoryId],
    }),
  );
}

/** One column of each kind whose values the dialect converts. */
export class Products extends Table('products') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  categoryId = uuid().references(() => Categories);
  price = decimal({ precision: 12, scale: 2 }).notNull();
  stock = integer().notNull().default(0);
  active = boolean().notNull().default(true);
  releasedOn = date();
  attributes = json();
  createdAt = timestamp({ withTimezone: true }).notNull().default(now());

  category = one(() => Categories, this.categoryId);
  reviews = many(() => Reviews).inverseOf('product');
  tags = many(() => Tags).through(
    () => ProductTags,
    (link) => [link.productId, link.tagId],
  );
}

export class Reviews extends Table('reviews') {
  id = uuid().primaryKey().default(randomUuid());
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });
  rating = integer().notNull();

  product = one(() => Products, this.productId);
}

export class Tags extends Table('tags') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
}

/** Join table for `Products.tags`: no model relations of its own. */
export class ProductTags extends Table('product_tags') {
  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });
  tagId = uuid()
    .notNull()
    .references(() => Tags, { onDelete: 'cascade' });

  protected constraints() {
    return [primaryKey([this.productId, this.tagId])];
  }
}

const createTables = defineMigration({
  id: '20261213000000_create_tables',
  version: null,

  async up(ctx) {
    await ctx.createTable('categories', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'name', type: { kind: 'string' }, notNull: true },
        { name: 'parent_id', type: { kind: 'uuid' } },
      ],
      primaryKey: { name: 'categories_pkey', columns: ['id'] },
    });

    await ctx.addForeignKey('categories', {
      name: 'categories_parent_id_fkey',
      columns: ['parent_id'],
      references: { table: 'categories', columns: ['id'] },
    });

    await ctx.createTable('products', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'name', type: { kind: 'string' }, notNull: true },
        { name: 'category_id', type: { kind: 'uuid' } },
        {
          name: 'price',
          type: { kind: 'decimal', precision: 12, scale: 2 },
          notNull: true,
        },
        { name: 'stock', type: { kind: 'integer' }, notNull: true, default: 0 },
        {
          name: 'active',
          type: { kind: 'boolean' },
          notNull: true,
          default: true,
        },
        { name: 'released_on', type: { kind: 'date' } },
        { name: 'attributes', type: { kind: 'json' } },
        {
          name: 'created_at',
          type: { kind: 'timestamp', withTimezone: true },
          notNull: true,
          default: { generate: 'now' },
        },
      ],
      primaryKey: { name: 'products_pkey', columns: ['id'] },
    });

    await ctx.addForeignKey('products', {
      name: 'products_category_id_fkey',
      columns: ['category_id'],
      references: { table: 'categories', columns: ['id'] },
    });

    await ctx.createTable('reviews', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'product_id', type: { kind: 'uuid' }, notNull: true },
        { name: 'rating', type: { kind: 'integer' }, notNull: true },
      ],
      primaryKey: { name: 'reviews_pkey', columns: ['id'] },
    });

    await ctx.addForeignKey('reviews', {
      name: 'reviews_product_id_fkey',
      columns: ['product_id'],
      references: { table: 'products', columns: ['id'] },
      onDelete: 'cascade',
    });

    await ctx.createTable('tags', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'name', type: { kind: 'string' }, notNull: true },
      ],
      primaryKey: { name: 'tags_pkey', columns: ['id'] },
    });

    await ctx.createTable('product_tags', {
      columns: [
        { name: 'product_id', type: { kind: 'uuid' }, notNull: true },
        { name: 'tag_id', type: { kind: 'uuid' }, notNull: true },
      ],
      primaryKey: {
        name: 'product_tags_pkey',
        columns: ['product_id', 'tag_id'],
      },
    });

    await ctx.addForeignKey('product_tags', {
      name: 'product_tags_product_id_fkey',
      columns: ['product_id'],
      references: { table: 'products', columns: ['id'] },
      onDelete: 'cascade',
    });

    await ctx.addForeignKey('product_tags', {
      name: 'product_tags_tag_id_fkey',
      columns: ['tag_id'],
      references: { table: 'tags', columns: ['id'] },
      onDelete: 'cascade',
    });
  },
});

export const shop: TestPackage = {
  namespace: 'shop',
  tables: [Categories, Products, Reviews, Tags, ProductTags],
  migrations: [createTables],
};
