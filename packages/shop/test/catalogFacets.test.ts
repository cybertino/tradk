import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { CatalogFilter } from '../src/index.js';
import { createTestShop, type TestShop } from './helpers/testShop.js';

let shop: TestShop;

afterAll(async () => {
  await shop?.drop();
});

describe('the catalog by facets', () => {
  beforeAll(async () => {
    shop = await createTestShop();

    await shop.run(async (actions) => {
      const facetIds: Record<string, string> = {};

      for (const [code, values] of [
        ['material', ['cotton', 'wool', 'silk', 'unused']],
        ['brand', ['acme', 'northwind']],
        ['empty', ['nothing']],
      ] as const) {
        const { id } = await actions.createFacet({
          code,
          name: code,
          values: values.map((value) => ({ code: value, name: value })),
        });

        facetIds[code] = id;
      }

      const create = (name: string, material: string[], brand: string) =>
        actions.createProduct({
          name: `Cloth ${name}`,
          slug: `cloth-${name}`,
          active: name !== 'hidden',
          facetValues: [
            ...material.map((code) => ({
              facetId: facetIds.material!,
              code,
              name: code,
            })),
            { facetId: facetIds.brand!, code: brand, name: brand },
          ],
          variants: [{ sku: `CLOTH-${name}`, price: 100 }],
        });

      await create('a', ['cotton', 'wool'], 'acme');
      await create('b', ['cotton'], 'northwind');
      await create('c', ['silk'], 'northwind');
      await create('hidden', ['unused'], 'acme');
    });
  });

  const names = async (facetValues: Record<string, string[]>) =>
    (
      await shop.run((actions) => actions.listCatalogProducts({ facetValues }))
    ).products.map(({ name }) => name);

  const counts = async (filter?: CatalogFilter) =>
    Object.fromEntries(
      (await shop.run((actions) => actions.listCatalogFacets(filter))).map(
        ({ code, values }) => [
          code,
          values.map((value) => `${value.code} ${value.productCount}`),
        ],
      ),
    );

  it('has the products with any of the values of each facet', async () => {
    expect(await names({ material: ['cotton', 'silk'] })).toEqual([
      'Cloth a',
      'Cloth b',
      'Cloth c',
    ]);
    expect(
      await names({ material: ['cotton', 'silk'], brand: ['northwind'] }),
    ).toEqual(['Cloth b', 'Cloth c']);
    expect(await names({ material: ['silk'], brand: ['acme'] })).toEqual([]);
    expect(await names({ material: ['acme'] })).toEqual([]);
    expect(await names({ nothing: ['like', 'this'] })).toEqual([]);
  });

  it('filters all products too, also those not shown', async () => {
    const { products } = await shop.run((actions) =>
      actions.listProducts({
        facetValues: { material: ['wool', 'unused'], brand: ['acme'] },
      }),
    );

    expect(products.map(({ slug }) => slug)).toEqual([
      'cloth-hidden',
      'cloth-a',
    ]);
  });

  it('counts the products that each value would show', async () => {
    expect(await counts()).toEqual({
      material: ['cotton 2', 'wool 1', 'silk 1'],
      brand: ['acme 1', 'northwind 2'],
    });

    expect(await counts({ facetValues: { brand: ['northwind'] } })).toEqual({
      material: ['cotton 1', 'wool 0', 'silk 1'],
      brand: ['acme 1', 'northwind 2'],
    });

    expect(
      await counts({ facetValues: { brand: ['acme'], material: ['silk'] } }),
    ).toEqual({
      material: ['cotton 1', 'wool 1', 'silk 0'],
      brand: ['acme 0', 'northwind 1'],
    });

    expect(await counts({ search: 'cloth c' })).toEqual({
      material: ['silk 1'],
      brand: ['northwind 1'],
    });
  });
});
