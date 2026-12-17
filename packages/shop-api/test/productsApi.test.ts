import { createClient } from '@tradk/api';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { createTestAdmin, routes } from './helpers/testAdmin.js';

const admin = await createTestAdmin();
const client = createClient(routes, admin.apiUrl);

let red: string;
let blue: string;
let colorId: string;
let shirtId: string;

beforeAll(async () => {
  await admin.tradk.run(async () => {
    const { createFacet, createFacetValue } = admin.tradk.actions;

    colorId = (await createFacet({ code: 'color', name: 'Color' })).id;
    red = (await createFacetValue({ facetId: colorId, code: 'red', name: 'Red' })).id;
    blue = (await createFacetValue({ facetId: colorId, code: 'blue', name: 'Blue' })).id;
  });

  const [created] = await client.createProduct({
    body: {
      name: 'Shirt',
      slug: 'shirt',
      optionFacetIds: [colorId],
      variants: [{ sku: 'SH-RED', price: 1999, stock: 5, optionValueIds: [red] }],
    },
  });

  shirtId = created!.id;
});

afterAll(() => admin.drop());

const variants = async () => (await client.getProduct({ params: { id: shirtId } }))[0]!.variants;

it('gives a product with its variants, options and all their values', async () => {
  const [product] = await client.getProduct({ params: { id: shirtId } });

  expect(product).toMatchObject({
    name: 'Shirt',
    variants: [{ sku: 'SH-RED', price: 1999, stock: 5, optionValues: [{ name: 'Red' }] }],
    options: [{ facet: { name: 'Color', values: [{ name: 'Red' }, { name: 'Blue' }] } }],
  });
});

it('finds products by name and by SKU', async () => {
  await client.createProduct({ body: { name: 'Mug', slug: 'mug', variants: [{ sku: 'MUG-1', price: 500 }] } });

  const names = async (search: string) =>
    (await client.listProducts({ query: { search } }))[0]!.products.map(({ name }) => name);

  expect(await names('shi')).toEqual(['Shirt']);
  expect(await names('mug-1')).toEqual(['Mug']);
  expect(await names('')).toEqual(['Mug', 'Shirt']);
  expect(await names('nothing')).toEqual([]);
});

it('adds, changes, sorts and deletes variants', async () => {
  const params = { id: shirtId };
  const body = { sku: 'SH-BLUE', price: 2099, optionValueIds: [blue] };
  const [added] = await client.createVariant({ params, body });
  const [first] = await variants();

  await client.updateVariant({ params: added!, body: { price: 2199 } });
  await client.reorderVariants({ params, body: { ids: [added!.id, first!.id] } });

  expect(await variants()).toMatchObject([
    { sku: 'SH-BLUE', price: 2199, optionValues: [{ name: 'Blue' }] },
    { sku: 'SH-RED', price: 1999 },
  ]);

  await client.deleteVariant({ params: added! });

  expect(await variants()).toHaveLength(1);
});

it('gives the codes of what the shop refuses', async () => {
  const [variant] = await variants();
  const params = { id: shirtId };

  const [, last] = await client.deleteVariant({ params: { id: variant!.id } });
  const [, options] = await client.createVariant({ params, body: { sku: 'X', price: 1, optionValueIds: [red] } });
  const [, sku] = await client.createVariant({ params, body: { sku: 'SH-RED', price: 1, optionValueIds: [blue] } });
  const [, slug] = await client.createProduct({ body: { name: 'S', slug: 'shirt', variants: [{ sku: 'Y', price: 1 }] } });
  const [, order] = await client.reorderVariants({ params, body: { ids: [] } });

  expect(last!.code).toBe('LAST_VARIANT');
  expect(options!.code).toBe('VARIANT_OPTIONS_TAKEN');
  expect(sku).toMatchObject({ code: 'ALREADY_EXISTS', details: { fields: ['sku'] } });
  expect(slug).toMatchObject({ code: 'ALREADY_EXISTS', details: { fields: ['slug'] } });
  expect(order!.code).toBe('LIST_CHANGED');
});

it('deletes a product', async () => {
  const [created] = await client.createProduct({
    body: { name: 'Old', slug: 'old', variants: [{ sku: 'OLD', price: 1 }] },
  });

  await client.deleteProduct({ params: created! });

  expect((await client.getProduct({ params: created! }))[1]!.code).toBe('NOT_FOUND');
});
