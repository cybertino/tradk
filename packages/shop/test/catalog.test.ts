import { eq } from '@tradk/db';
import { createTradk, type Tradk } from '@tradk/framework';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import shop, {
  Categories,
  Facets,
  FacetValues,
  ProductOptions,
  ProductOptionValues,
  ProductCategories,
  ProductFacetValues,
  Assets,
  ProductImages,
  Products,
  ProductVariants,
  type Shop,
} from '../src/index.js';

let testDb: TestDb;
let tradk: Tradk<Shop, {}>;

/** A valid id that sorts by `n`. */
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const color = uuid(1);
const size = uuid(2);
const red = uuid(11);
const blue = uuid(12);
// By id they're L, M, S
const large = uuid(21);
const medium = uuid(22);
const small = uuid(23);

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({ db: testDb.driver, core: shop, plugins: {} });

  await tradk.start();

  await testDb.db.insert(Facets).values([
    { id: color, code: 'color', name: 'Color', sortOrder: 10 },
    { id: size, code: 'size', name: 'Size', sortOrder: 20 },
  ]);

  await testDb.db.insert(FacetValues).values([
    { id: red, facetId: color, code: 'red', name: 'Red', sortOrder: 10 },
    { id: blue, facetId: color, code: 'blue', name: 'Blue', sortOrder: 20 },
    { id: large, facetId: size, code: 'l', name: 'L', sortOrder: 30 },
    { id: medium, facetId: size, code: 'm', name: 'M', sortOrder: 20 },
    { id: small, facetId: size, code: 's', name: 'S', sortOrder: 10 },
  ]);

  await testDb.db.insert(ProductOptions).values([
    { id: color, code: 'color', name: 'Color' },
    { id: size, code: 'size', name: 'Size' },
  ]);

  await testDb.db.insert(ProductOptionValues).values([
    { id: red, optionId: color, code: 'red', name: 'Red' },
    { id: blue, optionId: color, code: 'blue', name: 'Blue' },
    { id: large, optionId: size, code: 'l', name: 'L' },
    { id: medium, optionId: size, code: 'm', name: 'M' },
    { id: small, optionId: size, code: 's', name: 'S' },
  ]);
});

afterAll(async () => {
  await testDb?.drop();
});

const names = (rows: { name: string | null }[]) => rows.map((row) => row.name);

function createProduct(
  input: Parameters<typeof tradk.actions.createProduct>[0],
) {
  return tradk.run(() => tradk.actions.createProduct(input));
}

function createVariant(
  input: Parameters<typeof tradk.actions.createProductVariant>[0],
) {
  return tradk.run(() => tradk.actions.createProductVariant(input));
}

/** A T-shirt with a color and a size, and one variant: red, M. */
function createShirt(slug: string) {
  return createProduct({
    name: 'T-shirt',
    slug,
    options: [{ optionId: size }, { optionId: color }],
    variants: [
      { sku: `${slug}-1`, price: 1500, options: { color: 'red', size: 'm' } },
    ],
  });
}

describe('facets', () => {
  it('load their values in order, with their products', async () => {
    const product = await createProduct({
      name: 'Mug',
      slug: 'facet-mug',
      variants: [{ sku: 'facet-mug', price: 900 }],
    });

    await testDb.db
      .insert(ProductFacetValues)
      .values({ productId: product.id, facetValueId: small });

    const facet = await testDb.db
      .query(Facets)
      .where((f) => eq(f.id, size))
      .with({ values: { with: { products: true } } })
      .first();

    expect(names(facet!.values)).toEqual(['S', 'M', 'L']);
    expect(names(facet!.values[0]!.products)).toEqual(['Mug']);
  });

  it('are created after the last one', async () => {
    const facet = await tradk.run(() =>
      tradk.actions.createFacet({ code: 'brand', name: 'Brand' }),
    );

    const created = await testDb.db
      .query(Facets)
      .where((f) => eq(f.id, facet.id))
      .first();

    expect(created!.sortOrder).toBe(30);
  });

  it("can't have two values with the same code", async () => {
    const insert = testDb.db
      .insert(FacetValues)
      .values({ facetId: color, code: 'red', name: 'Red again' });

    await expect(insert.execute()).rejects.toThrow('the same facetId and code');
  });
});

describe('categories', () => {
  it('load their children and products in order', async () => {
    const root = uuid(31);

    await testDb.db.insert(Categories).values([
      { id: root, name: 'Clothes', slug: 'clothes' },
      {
        id: uuid(32),
        parentId: root,
        name: 'Shoes',
        slug: 'shoes',
        sortOrder: 20,
      },
      {
        id: uuid(33),
        parentId: root,
        name: 'Shirts',
        slug: 'shirts',
        sortOrder: 10,
      },
    ]);

    for (const [name, sortOrder] of [
      ['First', 10],
      ['Third', 30],
      ['Second', 20],
    ] as const) {
      const { id } = await createProduct({
        name,
        slug: name,
        variants: [{ sku: name, price: 100 }],
      });

      await testDb.db
        .insert(ProductCategories)
        .values({ productId: id, categoryId: root, sortOrder });
    }

    const category = await testDb.db
      .query(Categories)
      .where((c) => eq(c.id, root))
      .with({ children: true, products: { with: { categories: true } } })
      .first();

    expect(names(category!.children)).toEqual(['Shirts', 'Shoes']);
    expect(names(category!.products)).toEqual(['First', 'Second', 'Third']);
    expect(names(category!.products[0]!.categories)).toEqual(['Clothes']);
  });
});

describe('createProduct', () => {
  it('creates a product with one variant', async () => {
    const { id } = await createProduct({
      name: 'Mug',
      slug: 'mug',
      variants: [{ sku: 'mug', price: 900, stock: 5 }],
    });

    const product = await testDb.db
      .query(Products)
      .where((p) => eq(p.id, id))
      .with({ variants: true, options: true })
      .first();

    expect(product).toMatchObject({ name: 'Mug', active: true, options: [] });
    expect(product!.variants).toMatchObject([
      {
        sku: 'mug',
        price: 900,
        stock: 5,
        reserved: 0,
        optionsKey: '',
        sortOrder: 10,
      },
    ]);
  });

  it('creates one with options and several variants, in the given order', async () => {
    const { id } = await createProduct({
      name: 'T-shirt',
      slug: 'shirt',
      options: [{ optionId: size }, { optionId: color }],
      variants: [
        { sku: 'red-m', price: 1500, options: { color: 'red', size: 'm' } },
        { sku: 'blue-m', price: 1500, options: { color: 'blue', size: 'm' } },
        { sku: 'red-s', price: 1400, options: { size: 's', color: 'red' } },
      ],
    });

    const product = await testDb.db
      .query(Products)
      .where((p) => eq(p.id, id))
      .with({
        options: { with: { option: true } },
        variants: { with: { optionValues: true } },
      })
      .first();

    expect(product!.options.map(({ option }) => option.name)).toEqual([
      'Size',
      'Color',
    ]);
    expect(product!.variants.map((variant) => variant.sku)).toEqual([
      'red-m',
      'blue-m',
      'red-s',
    ]);
    expect(names(product!.variants[2]!.optionValues).sort()).toEqual([
      'Red',
      'S',
    ]);
  });

  it('creates nothing when a variant fails', async () => {
    const create = createProduct({
      name: 'Broken',
      slug: 'broken',
      options: [{ optionId: color }],
      variants: [{ sku: 'broken', price: 100 }],
    });

    await expect(create).rejects.toThrow('exactly one value for each');

    expect(
      await testDb.db.query(Products).where((p) => eq(p.slug, 'broken')),
    ).toEqual([]);
  });

  it('needs a variant', async () => {
    await expect(
      // @ts-expect-error the list can't be empty
      createProduct({ name: 'Empty', slug: 'empty', variants: [] }),
    ).rejects.toThrow('at least one variant');
  });
});

describe('createProductVariant', () => {
  it('adds a variant after the last one', async () => {
    const { id: productId } = await createShirt('adds');
    const { id } = await createVariant({
      productId,
      sku: 'adds-2',
      price: 1600,
      optionValueIds: [red, large],
    });

    const variant = await testDb.db
      .query(ProductVariants)
      .where((v) => eq(v.id, id))
      .first();

    expect(variant!.sortOrder).toBe(20);
  });

  it('refuses the options of another variant, in any order', async () => {
    const { id: productId } = await createShirt('same');
    const create = createVariant({
      productId,
      sku: 'same-2',
      price: 1600,
      optionValueIds: [medium, red],
    });

    await expect(create).rejects.toThrow(
      'already has one with the same options',
    );
  });

  it('refuses a second variant of a product without options', async () => {
    const { id: productId } = await createProduct({
      name: 'Mug',
      slug: 'one',
      variants: [{ sku: 'one', price: 900 }],
    });

    await expect(
      createVariant({ productId, sku: 'two', price: 900 }),
    ).rejects.toThrow('the same options');
  });

  it.each([
    ['missing one', [red]],
    ['two values of one option', [red, blue]],
    ['one too many', [red, medium, large]],
    ['an unknown value', [red, uuid(99)]],
  ])('refuses wrong options: %s', async (name, optionValueIds) => {
    const { id: productId } = await createShirt(`wrong ${name}`);
    const create = createVariant({
      productId,
      sku: `wrong ${name} 2`,
      price: 1600,
      optionValueIds,
    });

    await expect(create).rejects.toThrow('exactly one value for each');
  });

  it('lets only one of two equal variants in at the same time', async () => {
    const { id: productId } = await createShirt('race');

    const results = await Promise.allSettled(
      ['race-2', 'race-3'].map((sku) =>
        createVariant({
          productId,
          sku,
          price: 1,
          optionValueIds: [blue, small],
        }),
      ),
    );

    expect(results.map((result) => result.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
  });
});

describe('images', () => {
  it('load in order, with their variant', async () => {
    const { id: productId } = await createShirt('images');
    const variant = await testDb.db
      .query(ProductVariants)
      .where((v) => eq(v.productId, productId))
      .first();

    const [back, front] = await testDb.db
      .insert(Assets)
      .values([{ key: 'back.jpg' }, { key: 'front.jpg' }])
      .returning((t) => ({ id: t.id }));

    await testDb.db.insert(ProductImages).values([
      { productId, assetId: back!.id, sortOrder: 20 },
      {
        productId,
        assetId: front!.id,
        sortOrder: 10,
        variantId: variant!.id,
      },
    ]);

    const product = await testDb.db
      .query(Products)
      .where((p) => eq(p.id, productId))
      .with({ images: { with: { asset: true, variant: true } } })
      .first();

    expect(product!.images.map((image) => image.asset.key)).toEqual([
      'front.jpg',
      'back.jpg',
    ]);
    expect(product!.images[0]!.variant!.sku).toBe('images-1');
  });
});
