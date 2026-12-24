import { randomUUID } from 'node:crypto';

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
  ProductImages,
  Products,
  ProductVariants,
  type Shop,
} from '../src/index.js';

let testDb: TestDb;
let tradk: Tradk<Shop, {}>;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({ db: testDb.driver, core: shop, plugins: {} });

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

type Actions = typeof tradk.actions;

/** Runs actions as a request would. */
const run = <T>(fn: (actions: Actions) => Promise<T>) =>
  tradk.run(() => fn(tradk.actions));

const unknownId = '00000000-0000-4000-8000-000000000099';

let count = 0;

/** A code, slug or SKU no other test has. */
const unique = (name: string) => `${name}-${++count}`;

/** A facet with a value for each name. */
async function createFacet(...values: string[]) {
  return run(async (actions) => {
    const facet = await actions.createFacet({
      code: unique('facet'),
      name: 'Facet',
    });
    const ids: string[] = [];

    for (const name of values) {
      ids.push(
        (
          await actions.createFacetValue({
            facetId: facet.id,
            code: name,
            name,
          })
        ).id,
      );
    }

    return { id: facet.id, values: ids };
  });
}

/** A file that's somewhere else. */
const createAsset = async (url: string) =>
  (await run((actions) => actions.createAsset({ url }))).id;

async function createMug() {
  const slug = unique('mug');

  return run((actions) =>
    actions.createProduct({
      name: 'Mug',
      slug,
      variants: [{ sku: slug, price: 900 }],
    }),
  );
}

/** A shared option with a value for each name. */
async function createOption(...values: string[]) {
  const code = unique('option');
  const { id } = await run((actions) =>
    actions.createProductOption({
      code,
      name: 'Option',
      values: values.map((name) => ({ code: name, name })),
    }),
  );

  return { id, code, values: ids((await readOption(id))!.values) };
}

async function readOption(id: string) {
  return testDb.db
    .query(ProductOptions)
    .where((o) => eq(o.id, id))
    .with({ values: true })
    .first();
}

/** A product with one option, and a variant for each of its values. */
async function createShirt(...sizes: string[]) {
  const option = await createOption(...sizes, 'Unused');

  return { option, ...(await createShirtWith(option, ...sizes)) };
}

async function createShirtWith(
  option: { id: string; code: string },
  ...sizes: string[]
) {
  const { id } = await run((actions) =>
    actions.createProduct({
      name: 'Shirt',
      slug: unique('shirt'),
      options: [{ optionId: option.id }],
      variants: sizes.map((size) => ({
        sku: unique('shirt'),
        price: 1,
        options: { [option.code]: size },
      })) as [any],
    }),
  );

  return { id, variants: (await readProduct(id)).variants };
}

async function readProduct(id: string) {
  const product = await testDb.db
    .query(Products)
    .where((p) => eq(p.id, id))
    .with({
      variants: { with: { optionValues: true } },
      images: { with: { asset: true } },
      facetValues: true,
      categories: true,
    })
    .first();

  return product!;
}

async function readFacet(id: string) {
  return testDb.db
    .query(Facets)
    .where((f) => eq(f.id, id))
    .with({ values: true })
    .first();
}

const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

describe('facets', () => {
  it('are changed, also their values', async () => {
    const facet = await createFacet('Red');

    await run(async (actions) => {
      await actions.updateFacet({ id: facet.id, name: 'Color' });
      await actions.updateFacetValue({
        id: facet.values[0]!,
        description: 'Like a rose',
      });
    });

    expect(await readFacet(facet.id)).toMatchObject({
      name: 'Color',
      values: [{ code: 'Red', name: 'Red', description: 'Like a rose' }],
    });
  });

  it('are saved with their values at once', async () => {
    const { id } = await run((actions) =>
      actions.createFacet({
        code: unique('facet'),
        name: 'Material',
        values: [
          { code: 'cotton', name: 'Cotton' },
          { code: 'wool', name: 'Wool' },
        ],
      }),
    );
    const [cotton, wool] = (await readFacet(id))!.values;
    const product = await createMug();

    await run((actions) =>
      actions.setProductFacetValues({
        productId: product.id,
        facetValues: [{ id: cotton!.id }, { id: wool!.id }],
      }),
    );

    expect(await run((actions) => actions.getFacet(id))).toMatchObject({
      productCount: 1,
      values: [{ productCount: 1 }, { productCount: 1 }],
    });
    expect(await run((actions) => actions.listFacets())).toContainEqual(
      expect.objectContaining({ id, productCount: 1 }),
    );

    await run((actions) =>
      actions.updateFacet({
        id,
        values: [
          { code: 'linen', name: 'Linen' },
          { id: cotton!.id, code: 'cotton', name: 'Organic cotton' },
        ],
        deletedValueIds: [wool!.id],
      }),
    );

    expect(await run((actions) => actions.getFacet(id))).toMatchObject({
      name: 'Material',
      values: [
        { name: 'Linen', productCount: 0 },
        { id: cotton!.id, name: 'Organic cotton', productCount: 1 },
      ],
    });
  });

  it("don't lose a value that was added in the meantime", async () => {
    const { id, values } = await createFacet('A', 'B');

    await expect(
      run((actions) =>
        actions.updateFacet({
          id,
          name: 'Changed',
          values: [{ id: values[0]!, code: 'A', name: 'A' }],
        }),
      ),
    ).rejects.toMatchObject({ code: 'LIST_CHANGED' });

    expect(await readFacet(id)).toMatchObject({
      name: 'Facet',
      values: [{ code: 'A' }, { code: 'B' }],
    });
  });

  it('have their values in the given order', async () => {
    const { id, values } = await createFacet('S', 'M', 'L');
    const reversed = [...values].reverse();

    expect(ids((await readFacet(id))!.values)).toEqual(values);

    await run((actions) =>
      actions.reorderFacetValues({ facetId: id, ids: reversed }),
    );

    expect(
      (await readFacet(id))!.values.map((value) => [
        value.name,
        value.sortOrder,
      ]),
    ).toEqual([
      ['L', 10],
      ['M', 20],
      ['S', 30],
    ]);
  });

  it.each([
    ['one left out', (values: string[]) => values.slice(1)],
    ['one twice', (values: string[]) => [values[0]!, values[0]!]],
    ['one of another list', (values: string[]) => [values[0]!, unknownId]],
  ])('refuse an order with %s', async (_name, order) => {
    const { id, values } = await createFacet('A', 'B');

    await expect(
      run((actions) =>
        actions.reorderFacetValues({ facetId: id, ids: order(values) }),
      ),
    ).rejects.toThrow('each id of the list exactly once');
  });

  it('are reordered all together', async () => {
    const reversed = ids(
      await testDb.db.query(Facets).orderBy((f) => f.sortOrder),
    ).reverse();

    await run((actions) => actions.reorderFacets(reversed));

    expect(
      ids(await testDb.db.query(Facets).orderBy((f) => f.sortOrder)),
    ).toEqual(reversed);
  });

  it('are deleted with their values, also from products', async () => {
    const facet = await createFacet('Cotton');
    const product = await createMug();

    await run((actions) =>
      actions.setProductFacetValues({
        productId: product.id,
        facetValues: facet.values.map((id) => ({ id })),
      }),
    );
    await run((actions) => actions.deleteFacet(facet.id));

    expect(await readFacet(facet.id)).toBeUndefined();
    expect(
      await testDb.db.query(FacetValues).where((v) => eq(v.facetId, facet.id)),
    ).toEqual([]);
    expect((await readProduct(product.id)).facetValues).toEqual([]);
  });
});

describe('categories', () => {
  const createCategory = (parentId: string | null = null) =>
    run((actions) =>
      actions.createCategory({
        name: 'Category',
        slug: unique('category'),
        parentId,
      }),
    );

  async function readCategory(id: string) {
    const category = await testDb.db
      .query(Categories)
      .where((c) => eq(c.id, id))
      .with({ children: true, products: true })
      .first();

    return category!;
  }

  it('are created last, and reordered', async () => {
    const root = await createCategory();
    const a = await createCategory(root.id);
    const b = await createCategory(root.id);

    expect(ids((await readCategory(root.id)).children)).toEqual([a.id, b.id]);

    await run((actions) =>
      actions.reorderCategories({ parentId: root.id, ids: [b.id, a.id] }),
    );

    expect(ids((await readCategory(root.id)).children)).toEqual([b.id, a.id]);
  });

  it('are reordered at the root', async () => {
    const isRoot = (category: { parentId: string | null }) =>
      category.parentId === null;
    const roots = async () =>
      (await testDb.db.query(Categories).orderBy((c) => c.sortOrder)).filter(
        isRoot,
      );

    await createCategory();
    await createCategory();

    const reversed = ids(await roots()).reverse();

    await run((actions) =>
      actions.reorderCategories({ parentId: null, ids: reversed }),
    );

    expect(ids(await roots())).toEqual(reversed);
  });

  it('are moved, but not into themselves', async () => {
    const root = await createCategory();
    const child = await createCategory(root.id);
    const grandchild = await createCategory(child.id);

    const move = (id: string, parentId: string | null) =>
      run((actions) => actions.updateCategory({ id, parentId }));

    await expect(move(root.id, root.id)).rejects.toThrow(
      "can't be moved into itself",
    );
    await expect(move(root.id, grandchild.id)).rejects.toThrow(
      "can't be moved into itself",
    );

    await move(grandchild.id, root.id);
    await move(child.id, null);

    expect(ids((await readCategory(root.id)).children)).toEqual([
      grandchild.id,
    ]);
  });

  it('are deleted when nothing is in them', async () => {
    const root = await createCategory();
    const child = await createCategory(root.id);
    const product = await createMug();

    await run((actions) =>
      actions.addProductToCategory({
        categoryId: child.id,
        productId: product.id,
      }),
    );

    await expect(
      run((actions) => actions.deleteCategory(root.id)),
    ).rejects.toThrow('has other categories in it');

    await run((actions) => actions.deleteCategory(child.id));
    await run((actions) => actions.deleteCategory(root.id));

    expect((await readProduct(product.id)).categories).toEqual([]);
  });

  it('have products, in order', async () => {
    const { id: categoryId } = await createCategory();
    const [a, b, c] = [await createMug(), await createMug(), await createMug()];

    const products = async () => ids((await readCategory(categoryId)).products);
    const add = (productId: string, sortOrder?: number) =>
      run((actions) =>
        actions.addProductToCategory({ categoryId, productId, sortOrder }),
      );

    await add(a.id);
    await add(b.id);
    await add(c.id, 15);

    expect(await products()).toEqual([a.id, c.id, b.id]);

    // Already there: stays in its place, or moves to the given one
    await add(a.id);
    await add(b.id, 5);

    expect(await products()).toEqual([b.id, a.id, c.id]);

    await run((actions) =>
      actions.reorderCategoryProducts({
        categoryId,
        productIds: [c.id, b.id, a.id],
      }),
    );
    await run((actions) =>
      actions.removeProductFromCategory({ categoryId, productId: b.id }),
    );

    expect(await products()).toEqual([c.id, a.id]);
    expect(
      await testDb.db
        .query(ProductCategories)
        .where((t) => eq(t.productId, b.id)),
    ).toEqual([]);
  });
});

describe('products', () => {
  it('are changed, leaving the fields not given', async () => {
    const { id } = await createMug();
    const before = await readProduct(id);

    await run((actions) =>
      actions.updateProduct({
        id,
        name: 'Cup',
        description: undefined,
        active: false,
      }),
    );

    const after = await readProduct(id);

    expect(after).toMatchObject({
      name: 'Cup',
      slug: before.slug,
      active: false,
    });
    expect(after.updatedAt.getTime()).toBeGreaterThan(
      before.updatedAt.getTime(),
    );
  });

  it('have their facet values replaced', async () => {
    const { id: productId } = await createMug();
    const { values } = await createFacet('A', 'B', 'C');
    const [a, b, c] = values as [string, string, string];

    const set = (facetValueIds: string[]) =>
      run((actions) =>
        actions.setProductFacetValues({
          productId,
          facetValues: facetValueIds.map((id) => ({ id })),
        }),
      );

    await set([a, b]);
    await set([c, b, b]);

    expect(ids((await readProduct(productId)).facetValues)).toEqual([b, c]);

    await set([]);

    expect((await readProduct(productId)).facetValues).toEqual([]);
  });

  it('add values to a facet that it lacks', async () => {
    const { id: facetId, values } = await createFacet('A');
    const { id: productId } = await run((actions) =>
      actions.createProduct({
        name: 'Bowl',
        slug: 'bowl',
        facetValues: [{ id: values[0]! }, { facetId, code: 'b', name: 'B' }],
        variants: [{ sku: 'BOWL', price: 900 }],
      }),
    );

    const namesOf = async () =>
      (await run((actions) => actions.getProduct(productId))).facetValues.map(
        ({ name }) => name,
      );

    expect(await namesOf()).toEqual(['A', 'B']);

    // Someone has added it already
    await run((actions) =>
      actions.updateProduct({
        id: productId,
        facetValues: [
          { facetId, code: 'b', name: 'Another B' },
          { facetId, code: 'c', name: 'C' },
        ],
      }),
    );

    expect(await namesOf()).toEqual(['B', 'C']);
    expect((await readFacet(facetId))!.values).toHaveLength(3);

    await expect(
      run((actions) =>
        actions.updateProduct({
          id: productId,
          facetValues: [{ id: randomUUID() }],
        }),
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('are deleted with their variants and images', async () => {
    const { id } = await createShirt('S', 'M');
    const assetId = await createAsset('shirt.jpg');

    await run((actions) =>
      actions.createProductImage({ productId: id, assetId }),
    );
    await run((actions) => actions.deleteProduct(id));

    expect(
      await testDb.db.query(ProductVariants).where((v) => eq(v.productId, id)),
    ).toEqual([]);
    expect(
      await testDb.db.query(ProductImages).where((i) => eq(i.productId, id)),
    ).toEqual([]);
  });
});

describe('variants', () => {
  it('are changed, with other option values', async () => {
    const { id: productId, option, variants } = await createShirt('S');
    const id = variants[0]!.id;

    await run((actions) =>
      actions.updateProductVariant({
        id,
        price: 2000,
        optionValueIds: [option.values[1]!],
      }),
    );

    expect((await readProduct(productId)).variants).toMatchObject([
      {
        price: 2000,
        sku: variants[0]!.sku,
        optionsKey: option.values[1],
        optionValues: [{ name: 'Unused' }],
      },
    ]);
  });

  it('can be given the options they have', async () => {
    const { option, variants } = await createShirt('S', 'M');
    const optionValueIds = [option.values[0]!];

    await run((actions) =>
      actions.updateProductVariant({ id: variants[0]!.id, optionValueIds }),
    );
  });

  it("can't be given another variant's options, and then keep the rest too", async () => {
    const { id, option, variants } = await createShirt('S', 'M');
    const change = {
      id: variants[0]!.id,
      price: 5,
      optionValueIds: [option.values[1]!],
    };

    await expect(
      run((actions) => actions.updateProductVariant(change)),
    ).rejects.toThrow('already has the same options');

    expect((await readProduct(id)).variants[0]).toEqual(variants[0]);
  });

  it('are reordered', async () => {
    const { id, variants } = await createShirt('S', 'M', 'L');
    const reversed = ids(variants).reverse();

    await run((actions) =>
      actions.reorderProductVariants({ productId: id, ids: reversed }),
    );

    expect(ids((await readProduct(id)).variants)).toEqual(reversed);
  });

  it("are deleted, but not a product's last one", async () => {
    const { id, variants } = await createShirt('S', 'M');
    const [first, second] = ids(variants) as [string, string];

    await run((actions) => actions.deleteProductVariant(first));

    await expect(
      run((actions) => actions.deleteProductVariant(second)),
    ).rejects.toThrow("product's only one");

    expect(ids((await readProduct(id)).variants)).toEqual([second]);
  });
});

describe('images', () => {
  it('are added, changed, reordered and deleted', async () => {
    const { id: productId, variants } = await createShirt('S');

    const add = async (url: string) => {
      const assetId = await createAsset(url);

      return run((actions) =>
        actions.createProductImage({ productId, assetId }),
      );
    };
    const images = async () =>
      (await readProduct(productId)).images.map((image) => image.asset.key);

    const front = await add('front.jpg');
    const back = await add('back.jpg');

    expect(await images()).toEqual(['front.jpg', 'back.jpg']);

    await run((actions) =>
      actions.reorderProductImages({ productId, ids: [back.id, front.id] }),
    );
    await run((actions) =>
      actions.updateProductImage({
        id: back.id,
        alt: 'Back',
        variantId: variants[0]!.id,
      }),
    );

    expect((await readProduct(productId)).images[0]).toMatchObject({
      alt: 'Back',
      variantId: variants[0]!.id,
    });

    expect(
      await run((actions) => actions.deleteProductImage(front.id)),
    ).toEqual({ id: front.id });
    expect(await images()).toEqual(['back.jpg']);
  });

  it("can't show another product's variant", async () => {
    const { id: productId } = await createShirt('S');
    const { variants } = await createShirt('S');
    const variantId = variants[0]!.id;
    const assetId = await createAsset('a.jpg');

    await expect(
      run((actions) =>
        actions.createProductImage({ productId, assetId, variantId }),
      ),
    ).rejects.toThrow("doesn't exist");

    const image = await run((actions) =>
      actions.createProductImage({ productId, assetId }),
    );

    await expect(
      run((actions) => actions.updateProductImage({ id: image.id, variantId })),
    ).rejects.toThrow("doesn't exist");

    expect((await readProduct(productId)).images).toMatchObject([
      { variantId: null },
    ]);
  });
});

describe('an unknown id', () => {
  it.each<[string, (actions: Actions) => Promise<unknown>]>([
    [
      'updateFacet',
      (actions) => actions.updateFacet({ id: unknownId, name: 'X' }),
    ],
    ['deleteFacetValue', (actions) => actions.deleteFacetValue(unknownId)],
    [
      'updateProductOption',
      (actions) => actions.updateProductOption({ id: unknownId, name: 'X' }),
    ],
    [
      'deleteProductOption',
      (actions) => actions.deleteProductOption(unknownId),
    ],
    [
      'deleteProductOptionValue',
      (actions) => actions.deleteProductOptionValue(unknownId),
    ],
    [
      'updateCategory',
      (actions) => actions.updateCategory({ id: unknownId, name: 'X' }),
    ],
    ['deleteCategory', (actions) => actions.deleteCategory(unknownId)],
    [
      'updateProduct',
      (actions) => actions.updateProduct({ id: unknownId, name: 'X' }),
    ],
    ['deleteProduct', (actions) => actions.deleteProduct(unknownId)],
    [
      'updateProductVariant',
      (actions) =>
        actions.updateProductVariant({ id: unknownId, optionValueIds: [] }),
    ],
    [
      'deleteProductVariant',
      (actions) => actions.deleteProductVariant(unknownId),
    ],
    ['deleteProductImage', (actions) => actions.deleteProductImage(unknownId)],
  ])('fails in %s', async (_name, action) => {
    await expect(run(action)).rejects.toThrow(`"${unknownId}" doesn't exist`);
  });
});

describe('changes at the same time', () => {
  it("can't put two categories into each other", async () => {
    const create = () =>
      run((actions) =>
        actions.createCategory({ name: 'Category', slug: unique('category') }),
      );

    for (let i = 0; i < 10; i++) {
      const [a, b] = [await create(), await create()];

      const results = await Promise.allSettled([
        run((actions) => actions.updateCategory({ id: a.id, parentId: b.id })),
        run((actions) => actions.updateCategory({ id: b.id, parentId: a.id })),
      ]);

      const refused = results.filter((result) => result.status === 'rejected');

      expect(refused).toMatchObject([
        { reason: { code: 'CATEGORY_IN_ITSELF' } },
      ]);
    }
  });

  it("can't delete a product's last two variants", async () => {
    for (let i = 0; i < 10; i++) {
      const { variants } = await createShirt('S', 'M');

      const results = await Promise.allSettled(
        variants.map(({ id }) =>
          run((actions) => actions.deleteProductVariant(id)),
        ),
      );

      const refused = results.filter((result) => result.status === 'rejected');

      expect(refused).toMatchObject([{ reason: { code: 'LAST_VARIANT' } }]);
    }
  });

  it("don't deadlock when a list is sorted in different ways", async () => {
    const { id: productId, variants } = await createShirt('S', 'M', 'L', 'XL');
    const ids = variants.map((variant) => variant.id);

    const orders = Array.from({ length: 10 }, (_, i) =>
      i % 2 ? ids : [...ids].reverse(),
    );

    await Promise.all(
      orders.map((order) =>
        run((a) => a.reorderProductVariants({ productId, ids: order })),
      ),
    );
  });
});
