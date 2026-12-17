import {
  columnsOf,
  defineMigration,
  eq,
  extendTables,
  integer,
  many,
  one,
  primaryKey,
  string,
  Table,
  type DbContext,
  type MigrationColumn,
} from '@tradk/db';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  expectTypeOf,
  it,
} from 'vitest';

import { createTestDb, type TestDb } from './helpers/testDb.js';

class Facets extends Table('facets') {
  id = integer().primaryKey();

  values = many(() => FacetValues)
    .inverseOf('facet')
    .orderBy((value) => value.sortOrder);

  valuesByName = many(
    () => FacetValues,
    (values) => ({ from: [this.id], to: [values.facetId] }),
  )
    .orderBy((value) => value.sortOrder, 'desc')
    .orderBy((value) => value.name);
}

class FacetValues extends Table('facet_values') {
  id = integer().primaryKey();
  facetId = integer()
    .notNull()
    .references(() => Facets);
  name = string().notNull();
  sortOrder = integer().notNull();

  facet = one(() => Facets, this.facetId);
}

/** A tree, sorted by a column of its own. */
class Categories extends Table('categories') {
  id = integer().primaryKey();
  parentId = integer().references(() => Categories);
  sortOrder = integer().notNull();

  parent = one(() => Categories, this.parentId);
  children = many(() => Categories)
    .orderBy(this.sortOrder)
    .inverseOf('parent');

  values = many(() => FacetValues)
    .through(
      () => CategoryValues,
      (link) => [link.categoryId, link.valueId],
    )
    .orderBy((_value, link) => link.sortOrder);

  valuesByName = many(() => FacetValues)
    .through(
      () => CategoryValues,
      (link) => [link.categoryId, link.valueId],
    )
    .orderBy((value) => value.name);
}

class CategoryValues extends Table('category_values') {
  categoryId = integer()
    .notNull()
    .references(() => Categories);
  valueId = integer()
    .notNull()
    .references(() => FacetValues);
  sortOrder = integer().notNull();

  protected constraints() {
    return [primaryKey([this.categoryId, this.valueId])];
  }
}

const int = (name: string): MigrationColumn => ({
  name,
  type: { kind: 'integer' },
  notNull: true,
});

const createTables = defineMigration({
  id: '20261217000000_create_tables',
  version: null,

  async up(ctx) {
    await ctx.createTable('facets', {
      columns: [int('id')],
      primaryKey: { name: 'facets_pkey', columns: ['id'] },
    });

    await ctx.createTable('facet_values', {
      columns: [
        int('id'),
        int('facet_id'),
        { name: 'name', type: { kind: 'string' }, notNull: true },
        int('sort_order'),
      ],
      primaryKey: { name: 'facet_values_pkey', columns: ['id'] },
    });

    await ctx.createTable('categories', {
      columns: [
        int('id'),
        { ...int('parent_id'), notNull: false },
        int('sort_order'),
      ],
      primaryKey: { name: 'categories_pkey', columns: ['id'] },
    });

    await ctx.createTable('category_values', {
      columns: [int('category_id'), int('value_id'), int('sort_order')],
      primaryKey: {
        name: 'category_values_pkey',
        columns: ['category_id', 'value_id'],
      },
    });
  },
});

let testDb: TestDb;
let db: DbContext;

// Their order by id is neither the one by `sortOrder` nor the one by name
const sizes = [
  { id: 1, facetId: 1, name: 'L', sortOrder: 30 },
  { id: 2, facetId: 1, name: 'S', sortOrder: 10 },
  { id: 3, facetId: 1, name: 'M', sortOrder: 20 },
  { id: 4, facetId: 1, name: 'Large', sortOrder: 30 },
  { id: 5, facetId: 1, name: 'Big', sortOrder: 30 },
];

beforeAll(async () => {
  testDb = await createTestDb([
    {
      namespace: 'shop',
      tables: [Facets, FacetValues, Categories, CategoryValues],
      migrations: [createTables],
    },
  ]);
  db = testDb.db;

  await db.insert(Facets).values({ id: 1 });
  await db.insert(FacetValues).values(sizes);

  await db.insert(Categories).values([
    { id: 1, parentId: null, sortOrder: 10 },
    { id: 2, parentId: 1, sortOrder: 20 },
    { id: 3, parentId: 1, sortOrder: 10 },
  ]);

  await db.insert(CategoryValues).values([
    { categoryId: 1, valueId: 1, sortOrder: 20 },
    { categoryId: 1, valueId: 2, sortOrder: 30 },
    { categoryId: 1, valueId: 3, sortOrder: 10 },
  ]);
});

afterAll(async () => {
  await testDb?.drop();
});

const names = (values: { name: string }[]) => values.map((value) => value.name);

describe('many().orderBy()', () => {
  it('sorts the rows, and equal ones by primary key', async () => {
    const facet = await db.query(Facets).with({ values: true }).first();

    expect(names(facet!.values)).toEqual(['S', 'M', 'L', 'Large', 'Big']);
    expectTypeOf(facet!.values[0]!.sortOrder).toEqualTypeOf<number>();
  });

  it('sorts by several columns, in both directions', async () => {
    const facet = await db.query(Facets).with({ valuesByName: true }).first();

    expect(names(facet!.valuesByName)).toEqual(['Big', 'L', 'Large', 'M', 'S']);
  });

  it('sorts a tree by its own column', async () => {
    const root = await db
      .query(Categories)
      .where((c) => eq(c.id, 1))
      .with({ children: true })
      .first();

    expect(root!.children.map((child) => child.id)).toEqual([3, 2]);
    expectTypeOf(root!.children[0]!.sortOrder).toEqualTypeOf<number>();
  });

  it("sorts many-to-many rows by the join table's column, or the target's", async () => {
    const category = await db
      .query(Categories)
      .where((c) => eq(c.id, 1))
      .with({ values: true, valuesByName: true })
      .first();

    expect(names(category!.values)).toEqual(['M', 'L', 'S']);
    expect(names(category!.valuesByName)).toEqual(['L', 'M', 'S']);
  });

  it('sorts nested relations', async () => {
    const value = await db
      .query(FacetValues)
      .with({ facet: { with: { values: true } } })
      .first();

    expect(names(value!.facet.values)).toEqual(['S', 'M', 'L', 'Large', 'Big']);
  });

  it("sorts in an app's tables too", async () => {
    const tables = extendTables({ Facets, FacetValues }, {}) as {
      Facets: typeof Facets;
    };

    const facet = await db.query(tables.Facets).with({ values: true }).first();

    expect(names(facet!.values)).toEqual(['S', 'M', 'L', 'Large', 'Big']);
  });

  it('refuses a column of another table', () => {
    class Wrong extends Facets {
      sorted = many(() => FacetValues)
        .inverseOf('facet')
        .orderBy(columnsOf(Categories).sortOrder);
    }

    expect(() => db.query(Wrong).with({ sorted: true }).toSQL()).toThrow(
      'Relation "Wrong.sorted": orderBy() needs a column of "facet_values".',
    );
  });

  it('refuses through() columns of another table', () => {
    class Wrong extends Categories {
      linked = many(() => FacetValues).through(
        () => CategoryValues,
        // @ts-expect-error a column of the target, not of the join table
        (link) => [link.categoryId, columnsOf(FacetValues).id],
      );
    }

    expect(() => db.query(Wrong).with({ linked: true }).toSQL()).toThrow(
      'Relation "Wrong.linked": through() needs columns of "category_values".',
    );
  });

  it('only accepts columns the target has', () => {
    // @ts-expect-error no such column
    many(() => FacetValues).orderBy((value) => value.missing);
  });
});
