import { describe, expect, it } from 'vitest';

import {
  bindExtension,
  bindNamespace,
  columnsOf,
  extendedTableClass,
  integer,
  listColumns,
  one,
  string,
  Table,
  TableExtension,
  uuid,
} from '../src/index.js';

/** A new table for each test. */
function productsTable() {
  class Products extends Table('products') {
    id = uuid().primaryKey();
    name = string().notNull();
    reviewsCount = integer();
  }

  bindNamespace([Products], 'shop');

  return Products;
}

describe('extendedTableClass()', () => {
  it('has the columns of several plugins under their keys, and leaves the table as it is', () => {
    const Products = productsTable();

    class Seo extends TableExtension(Products, 'mod') {
      order = integer();
    }

    class Sorting extends TableExtension(Products, 'mod') {
      order = integer();
    }

    const Extended = extendedTableClass(Products, {
      seo: bindExtension(Seo, 'seo'),
      sorting: bindExtension(Sorting, 'sorting'),
    });

    expect(listColumns(Extended.table).map((column) => column.name)).toEqual([
      'id',
      'name',
      'reviews_count',
      'seo_order',
      'sorting_order',
    ]);
    expect(columnsOf(Extended).seo.order.table).toBe(Products.table);
    expect(Object.keys(columnsOf(Products))).toEqual([
      'id',
      'name',
      'reviewsCount',
    ]);
  });

  it("fails on a key that is one of the table's fields", () => {
    const Products = productsTable();

    class Ext extends TableExtension(Products, 'mod') {
      order = integer();
    }

    const group = bindExtension(Ext, 'stock');

    expect(() => extendedTableClass(Products, { name: group })).toThrow(
      '"name" can\'t be a plugin\'s key',
    );
  });

  it('fails when two keys make the same database column', () => {
    const Products = productsTable();

    class First extends TableExtension(Products, 'mod') {
      codeName = string();
    }

    class Second extends TableExtension(Products, 'mod') {
      name = string();
    }

    const groups = {
      gift: bindExtension(First, 'gift'),
      giftCode: bindExtension(Second, 'giftCode'),
    };

    expect(() => extendedTableClass(Products, groups)).toThrow(
      'both add the column "gift_code_name"',
    );
  });
});

describe('bindExtension()', () => {
  it('gives the plugin the table with its own columns, under its own prefix', () => {
    const Products = productsTable();

    class Seo extends TableExtension(Products, 'seo') {
      title = string();
    }

    expect(() => columnsOf(Seo)).toThrow("Seo isn't in use yet");

    bindExtension(Seo, 'yoyoSeo');

    expect(Object.keys(columnsOf(Seo))).toEqual([
      'id',
      'name',
      'reviewsCount',
      'seo',
    ]);
    expect(columnsOf(Seo).seo.title.name).toBe('yoyo_seo_title');
  });

  it('keeps the first key', () => {
    class Seo extends TableExtension(productsTable(), 'seo') {
      title = string();
    }

    expect(bindExtension(Seo, 'seo')).toBe(bindExtension(Seo, 'seo'));
    expect(() => bindExtension(Seo, 'other')).toThrow(
      'already in use as "seo"',
    );
  });

  it("fails on a key that can't start a column name, or is in the table", () => {
    class Ext extends TableExtension(productsTable(), 'mod') {
      order = integer();
    }

    expect(() => bindExtension(Ext, 'my-mod')).toThrow(
      'must be letters and digits',
    );
    expect(() => bindExtension(Ext, 'name')).toThrow('"name" is already used');
  });

  it('fails on a column the table already has', () => {
    class Ext extends TableExtension(productsTable(), 'mod') {
      count = integer();
    }

    expect(() => bindExtension(Ext, 'reviews')).toThrow(
      'already has a database column "reviews_count"',
    );
  });

  it('fails on a required column without a database default', () => {
    class Required extends TableExtension(productsTable(), 'reviews') {
      rating = integer().notNull();
    }

    class AppDefault extends TableExtension(productsTable(), 'reviews') {
      rating = integer()
        .notNull()
        .default(() => 0);
    }

    expect(() => bindExtension(Required, 'reviews')).toThrow(
      'must be nullable or have',
    );
    expect(() => bindExtension(AppDefault, 'reviews')).toThrow(
      'must be nullable or have',
    );
  });

  it('fails on primary keys, own database names and relations', () => {
    const Products = productsTable();

    class Key extends TableExtension(Products, 'reviews') {
      key = uuid().primaryKey();
    }

    class Named extends TableExtension(Products, 'reviews') {
      rating = integer('rating');
    }

    class Related extends TableExtension(Products, 'reviews') {
      productId = uuid();
      product = one(() => Products, this.productId);
    }

    expect(() => bindExtension(Key, 'reviews')).toThrow(
      "can't be a primary key",
    );
    expect(() => bindExtension(Named, 'reviews')).toThrow(
      'own database name ("rating")',
    );
    expect(() => bindExtension(Related, 'reviews')).toThrow("isn't a column");
  });
});
