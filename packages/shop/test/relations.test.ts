import { eq } from '@tradk/db';
import { createTradk } from '@tradk/framework';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { createTestDb, type TestDb } from '../../postgres/test/helpers/testDb.js';
import shop, { Facets, FacetValues, ProductFacets, Products } from '../src/index.js';

let testDb: TestDb;

const color = { id: '00000000-0000-4000-8000-000000000001', name: 'Color', description: null };
const red = { id: '00000000-0000-4000-8000-000000000002', name: 'Red', description: null, facetId: color.id };
const blue = { id: '00000000-0000-4000-8000-000000000003', name: 'Blue', description: null, facetId: color.id };
const mug = { id: '00000000-0000-4000-8000-000000000004', name: 'Mug' };

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);

  await createTradk({ db: testDb.driver, core: shop }).start();

  await testDb.db.insert(Facets).values(color);
  await testDb.db.insert(FacetValues).values([red, blue]);
  await testDb.db.insert(Products).values(mug);
  await testDb.db.insert(ProductFacets).values({ productId: mug.id, facetValueId: red.id });
});

afterAll(async () => {
  await testDb?.drop();
});

it('loads the values of a facet, and their products', async () => {
  const [facet] = await testDb.db.query(Facets).with({ values: { with: { products: true } } });

  expect(facet).toMatchObject({
    ...color,
    values: [
      { ...red, products: [mug] },
      { ...blue, products: [] },
    ],
  });
});

it("loads a product's facet values, with their facets", async () => {
  const [product] = await testDb.db
    .query(Products)
    .where((p) => eq(p.id, mug.id))
    .with({ facetValues: { with: { facet: true } } });

  expect(product!.facetValues).toEqual([{ ...red, facet: color }]);
});
