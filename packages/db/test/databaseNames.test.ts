import { describe, expect, it } from 'vitest';

import { columnsOf, string, Table, uuid } from '../src/index.js';
import {
  extensionColumnName,
  extensionConstraintName,
  snakeCase,
} from '../src/internal/databaseNames.js';

describe('database names', () => {
  it('of columns are the keys in snake_case, unless given', () => {
    class Products extends Table('products') {
      categoryId = uuid();
      sku = string('product_sku');
    }

    const { categoryId, sku } = columnsOf(Products);

    expect(categoryId.name).toBe('category_id');
    expect(sku.name).toBe('product_sku');
  });

  it('keep abbreviations and digits together', () => {
    expect(
      ['id', 'imageURLSmall', 'addressLine1', 'already_snake'].map(snakeCase),
    ).toEqual(['id', 'image_url_small', 'address_line1', 'already_snake']);
  });

  it('of tables must be in snake_case', () => {
    class OrderItems extends Table('orderItems') {
      id = uuid();
    }

    class OrderLines extends Table('order-lines') {
      id = uuid();
    }

    expect(() => OrderItems.table).toThrow(
      '"orderItems" must be in snake_case. Use "order_items".',
    );
    expect(() => OrderLines.table).toThrow('Use "order_lines".');
  });

  it('of columns must be in snake_case, also when given', () => {
    class Products extends Table('products') {
      sku = string('productSku');
    }

    class Codes extends Table('codes') {
      code = string('2fa');
    }

    expect(() => Products.table).toThrow(
      'Table "products", column "sku": the database name "productSku" must be in snake_case. Use "product_sku".',
    );
    expect(() => Codes.table).toThrow('has to start with a letter');
  });
});

describe('names of an extension', () => {
  it('start with its prefix', () => {
    expect(extensionColumnName('yoyoRev', 'similarId')).toBe(
      'yoyo_rev_similar_id',
    );
    expect(extensionConstraintName('rev', 'products_similar_id_fkey')).toBe(
      'rev_products_similar_id_fkey',
    );
  });

  it('are shortened to what the database accepts, without colliding', () => {
    const name = (column: string) =>
      extensionConstraintName('rev', `${'long_'.repeat(12)}${column}_fkey`);

    expect(name('a')).toHaveLength(63);
    expect(name('a')).not.toBe(name('b'));
  });
});
