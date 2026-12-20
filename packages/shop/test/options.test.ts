import { eq } from '@tradk/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  ProductOptions,
  ProductOptionValues,
  ProductVariants,
  type NewProduct,
} from '../src/index.js';
import {
  createTestShop,
  unknownId,
  type TestShop,
} from './helpers/testShop.js';

let shop: TestShop;

beforeAll(async () => {
  shop = await createTestShop();
});

afterAll(async () => {
  await shop?.drop();
});

let count = 0;

/** A code, slug or SKU no other test has. */
const unique = (name: string) => `${name}-${++count}`;

const valuesOf = (...codes: string[]) =>
  codes.map((code) => ({ code, name: code.toUpperCase() }));

async function createOption(...values: string[]) {
  const code = unique('size');
  const { id } = await shop.run((a) =>
    a.createProductOption({ code, name: 'Size', values: valuesOf(...values) }),
  );

  return { id, code };
}

/** A product with a variant for each of `chosen`. */
async function createProduct(
  options: NewProduct['options'],
  ...chosen: Record<string, string>[]
) {
  const slug = unique('product');
  const variants = chosen.map((of, i) => ({
    sku: `${slug}-${i}`,
    price: 100,
    options: of,
  })) as NewProduct['variants'];

  return shop.run(async (a) => {
    const { id } = await a.createProduct({
      name: slug,
      slug,
      options,
      variants,
    });

    return a.getProduct(id);
  });
}

type Product = Awaited<ReturnType<typeof createProduct>>;

const getProduct = (id: string) => shop.run((a) => a.getProduct(id));

/** The values of each variant, in the order of their codes. */
const variantValues = ({ variants }: Product) =>
  variants.map(({ optionValues }) =>
    optionValues.map(({ code }) => code).sort(),
  );

const sharedIds = async () =>
  (await shop.run((a) => a.listProductOptions())).map(({ id }) => id);

const ownRing = { code: 'size', name: 'Size', values: valuesOf('16', '17') };

describe('shared options', () => {
  it('are listed in their order, with their values', async () => {
    const first = await createOption('s', 'm');
    const second = await createOption();

    const listed = await shop.run((a) => a.listProductOptions());

    expect(listed.slice(-2)).toMatchObject([
      { id: first.id, values: [{ code: 's' }, { code: 'm' }] },
      { id: second.id, values: [] },
    ]);

    const reversed = (await sharedIds()).reverse();

    await shop.run((a) => a.reorderProductOptions(reversed));

    expect(await sharedIds()).toEqual(reversed);
  });

  it("can't have the same code", async () => {
    const { code } = await createOption();

    await expect(
      shop.run((a) => a.createProductOption({ code, name: 'Again' })),
    ).rejects.toMatchObject({
      code: 'ALREADY_EXISTS',
      details: { entity: 'product_options' },
    });
  });

  it('have their values added, changed, sorted and deleted', async () => {
    const { id } = await createOption('s');
    const values = async () =>
      (await shop.run((a) => a.listProductOptions())).find(
        (option) => option.id === id,
      )!.values;

    const added = await shop.run((a) =>
      a.createProductOptionValue({ optionId: id, code: 'm', name: 'M' }),
    );
    const [s] = await values();

    await shop.run(async (a) => {
      await a.updateProductOptionValue({ id: added.id, name: 'Medium' });
      await a.reorderProductOptionValues({
        optionId: id,
        ids: [added.id, s!.id],
      });
    });

    expect((await values()).map(({ name }) => name)).toEqual(['Medium', 'S']);

    await shop.run((a) => a.deleteProductOptionValue(s!.id));

    expect(await values()).toHaveLength(1);
  });

  it("aren't deleted while products have them", async () => {
    const { id, code } = await createOption('s', 'm');
    const product = await createProduct([{ optionId: id }], { [code]: 's' });
    const [s, m] = product.options[0]!.option.values;

    await expect(
      shop.run((a) => a.deleteProductOption(id)),
    ).rejects.toMatchObject({
      code: 'IN_USE',
    });
    await expect(
      shop.run((a) => a.deleteProductOptionValue(s!.id)),
    ).rejects.toMatchObject({ code: 'IN_USE' });

    await shop.run((a) => a.deleteProductOptionValue(m!.id));
    await shop.run((a) => a.deleteProduct(product.id));
    await shop.run((a) => a.deleteProductOption(id));

    expect(
      await shop.db.query(ProductOptionValues).where((v) => eq(v.optionId, id)),
    ).toEqual([]);
  });
});

describe("a product's own options", () => {
  it('are created with it, next to shared ones', async () => {
    const color = await createOption('gold', 'silver');
    const ring = await createProduct(
      [{ optionId: color.id }, ownRing],
      { [color.code]: 'gold', size: '16' },
      { [color.code]: 'gold', size: '17' },
    );

    expect(ring.options).toMatchObject([
      { option: { id: color.id, productId: null } },
      { option: { code: 'size', productId: ring.id } },
    ]);
    expect(variantValues(ring)).toEqual([
      ['16', 'gold'],
      ['17', 'gold'],
    ]);
  });

  it('can have the same codes as those of other products', async () => {
    const a = await createProduct([ownRing], { size: '16' });
    const b = await createProduct([ownRing], { size: '16' });

    expect(a.options[0]!.optionId).not.toBe(b.options[0]!.optionId);
  });

  it("aren't listed, sorted or found for other products", async () => {
    const ring = await createProduct([ownRing], { size: '16' });
    const own = ring.options[0]!.optionId;

    expect(await sharedIds()).not.toContain(own);

    await expect(
      createProduct([{ optionId: own }], { size: '16' }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      details: { entity: 'product_options', id: own },
    });

    // Its values neither
    const { id: productId } = await createProduct([ownRing], { size: '16' });
    const valueId = ring.options[0]!.option.values[1]!.id;

    await expect(
      shop.run((a) =>
        a.createProductVariant({
          productId,
          sku: unique('sku'),
          price: 1,
          optionValueIds: [valueId],
        }),
      ),
    ).rejects.toMatchObject({ code: 'VARIANT_OPTIONS_INVALID' });
  });

  it('are deleted with it', async () => {
    const ring = await createProduct([ownRing], { size: '16' });

    await shop.run((a) => a.deleteProduct(ring.id));

    expect(
      await shop.db
        .query(ProductOptions)
        .where((o) => eq(o.productId, ring.id)),
    ).toEqual([]);
  });

  it("can't repeat a code, also not a shared one's", async () => {
    const { id, code } = await createOption('s');
    const repeated = { ...ownRing, code };

    await expect(
      createProduct([{ optionId: id }, repeated], { [code]: 's' }),
    ).rejects.toMatchObject({ code: 'ALREADY_EXISTS' });

    await expect(
      createProduct([ownRing, ownRing], { size: '16' }),
    ).rejects.toMatchObject({ code: 'ALREADY_EXISTS' });
  });

  it("can't get a code that another option of the product has", async () => {
    const shared = await createOption('s');
    const ring = await createProduct([{ optionId: shared.id }, ownRing], {
      [shared.code]: 's',
      size: '16',
    });
    const own = ring.options[1]!.optionId;
    const rename = (id: string, code: string) =>
      shop.run((a) => a.updateProductOption({ id, code }));

    const taken = {
      code: 'ALREADY_EXISTS',
      details: { entity: 'product_options' },
    };

    await expect(rename(own, shared.code)).rejects.toMatchObject(taken);
    await expect(rename(shared.id, 'size')).rejects.toMatchObject(taken);
    expect(await getProduct(ring.id)).toEqual(ring);

    // Its own again, and one that no option of the product has
    await rename(own, 'size');
    await rename(own, 'ring-size');
  });

  it('never get the same code, if two are changed at the same time', async () => {
    for (let i = 0; i < 10; i++) {
      const a = await createOption('s');
      const product = await createProduct([{ optionId: a.id }, ownRing], {
        [a.code]: 's',
        size: '16',
      });
      const code = unique('same');
      const ids = [a.id, product.options[1]!.optionId];

      const renamed = await Promise.allSettled(
        ids.map((id) =>
          shop.run((actions) => actions.updateProductOption({ id, code })),
        ),
      );

      expect(renamed.map(({ status }) => status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
    }
  });

  it("never repeat a shared one's code that's changed while the product is created", async () => {
    for (let i = 0; i < 10; i++) {
      const { id, code } = await createOption('s');
      const own = { ...ownRing, code: unique('own') };

      const [created, renamed] = await Promise.allSettled([
        createProduct([{ optionId: id }, own], {
          [code]: 's',
          [own.code]: '16',
        }),
        shop.run((a) => a.updateProductOption({ id, code: own.code })),
      ]);

      expect([created.status, renamed.status]).toContain('rejected');
    }
  });

  it.each([
    ['an unknown option', { color: 'red' }],
    ['an unknown value', { size: '99' }],
    ['a missing one', {}],
  ])('refuse a variant with %s', async (_name, chosen) => {
    await expect(createProduct([ownRing], chosen)).rejects.toMatchObject({
      code: 'VARIANT_OPTIONS_INVALID',
    });
  });
});

describe('customizeProductOption', () => {
  const customize = (productId: string, optionId: string) =>
    shop.run((a) => a.customizeProductOption({ productId, optionId }));

  it('gives the product a copy, and its variants the values of it', async () => {
    const size = await createOption('s', 'm');
    const color = await createOption('red');
    const options = [{ optionId: size.id }, { optionId: color.id }];
    const chosen = ['s', 'm'].map((value) => ({
      [size.code]: value,
      [color.code]: 'red',
    }));

    const before = await createProduct(options, ...chosen);
    const other = await createProduct(options, ...chosen);

    const { id } = await customize(before.id, size.id);
    const after = await getProduct(before.id);

    expect(after.options.map(({ optionId }) => optionId)).toEqual([
      id,
      color.id,
    ]);
    expect(after.options[0]!.option).toMatchObject({
      code: size.code,
      productId: before.id,
      values: [{ code: 's' }, { code: 'm' }],
    });
    expect(variantValues(after)).toEqual(variantValues(before));

    for (const { optionsKey, optionValues } of after.variants) {
      const ids = optionValues.map((value) => value.id);

      expect(optionsKey).toBe(ids.sort().join(','));
      expect(optionValues.map(({ optionId }) => optionId).sort()).toEqual(
        [id, color.id].sort(),
      );
    }

    expect(await getProduct(other.id)).toEqual(other);
  });

  it('lets the copy change on its own', async () => {
    const { id: optionId, code } = await createOption('s');
    const product = await createProduct([{ optionId }], { [code]: 's' });
    const { id } = await customize(product.id, optionId);

    const xxl = await shop.run((a) =>
      a.createProductOptionValue({
        optionId: id,
        code: 'xxl',
        name: 'XXL Tall',
      }),
    );

    await shop.run((a) =>
      a.createProductVariant({
        productId: product.id,
        sku: unique('sku'),
        price: 1,
        optionValueIds: [xxl.id],
      }),
    );

    const shared = (await shop.run((a) => a.listProductOptions())).find(
      (option) => option.id === optionId,
    );

    expect(shared!.values.map((value) => value.code)).toEqual(['s']);
  });

  it("leaves the product's own option, and finds only its options", async () => {
    const ring = await createProduct([ownRing], { size: '16' });
    const own = ring.options[0]!.optionId;
    const { id: unused } = await createOption();

    expect(await customize(ring.id, own)).toEqual({ id: own });

    await expect(customize(ring.id, unused)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(customize(unknownId, own)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('never leaves a variant with the shared values, if one is added at the same time', async () => {
    for (let i = 0; i < 10; i++) {
      const { id: optionId, code } = await createOption('s', 'm');
      const product = await createProduct([{ optionId }], { [code]: 's' });
      const m = product.options[0]!.option.values[1]!.id;

      const [customized, added] = await Promise.allSettled([
        customize(product.id, optionId),
        shop.run((a) =>
          a.createProductVariant({
            productId: product.id,
            sku: unique('sku'),
            price: 1,
            optionValueIds: [m],
          }),
        ),
      ]);

      expect(customized.status).toBe('fulfilled');

      // Too late if the copy was first
      if (added.status === 'rejected') {
        expect(added.reason).toMatchObject({ code: 'VARIANT_OPTIONS_INVALID' });
      }

      const { options, variants } = await getProduct(product.id);

      for (const { optionValues } of variants) {
        expect(optionValues.map((value) => value.optionId)).toEqual([
          options[0]!.optionId,
        ]);
      }
    }
  });
});

describe('setProductOptions', () => {
  const skusByValues = (product: Product) =>
    Object.fromEntries(
      product.variants.map(({ sku, optionValues }) => [
        optionValues
          .map(({ code }) => code)
          .sort()
          .join('/'),
        sku,
      ]),
    );

  it('adds an option with a value for each variant, and new variants', async () => {
    const product = await createProduct([], {});
    const size = await createOption('s', 'm');
    const color = { code: 'color', name: 'Color', values: valuesOf('red') };
    const [{ id, sku }] = product.variants as [Product['variants'][0]];

    await shop.run((a) =>
      a.setProductOptions({
        productId: product.id,
        options: [color, { optionId: size.id }],
        variants: [{ id, options: { [size.code]: 's', color: 'red' } }],
        newVariants: [
          {
            sku: `${sku}-m`,
            price: 200,
            options: { [size.code]: 'm', color: 'red' },
          },
        ],
      }),
    );

    const changed = await getProduct(product.id);

    expect(changed.options.map(({ option }) => option.code)).toEqual([
      'color',
      size.code,
    ]);
    expect(changed.variants[0]).toMatchObject({ id, price: 100 });
    expect(skusByValues(changed)).toEqual({
      'red/s': sku,
      'm/red': `${sku}-m`,
    });
  });

  it("changes a product's own option, and lets variants swap its values", async () => {
    const product = await createProduct(
      [ownRing],
      { size: '16' },
      { size: '17' },
    );
    const [first, second] = product.variants;
    const { id, values } = product.options[0]!.option;

    await shop.run((a) =>
      a.setProductOptions({
        productId: product.id,
        options: [
          {
            id,
            name: 'Ring size',
            values: [
              { code: '18', name: '18' },
              { ...values[1]!, name: 'Seventeen' },
              values[0]!,
            ],
          },
        ],
        variants: [
          { id: first!.id, options: { size: '17' } },
          { id: second!.id, options: { size: '16' } },
        ],
      }),
    );

    const changed = await getProduct(product.id);

    expect(changed.options[0]!.option).toMatchObject({
      id,
      name: 'Ring size',
      values: [
        { code: '18' },
        { id: values[1]!.id, name: 'Seventeen' },
        { id: values[0]!.id },
      ],
    });
    expect(skusByValues(changed)).toEqual({
      '17': first!.sku,
      '16': second!.sku,
    });
  });

  it('removes an option, with the variants that would be the same', async () => {
    const product = await createProduct(
      [ownRing],
      { size: '16' },
      { size: '17' },
    );
    const [first, second] = product.variants;

    const remove = (deletedVariantIds: string[]) =>
      shop.run((a) =>
        a.setProductOptions({
          productId: product.id,
          options: [],
          variants: product.variants
            .filter(({ id }) => !deletedVariantIds.includes(id))
            .map(({ id }) => ({ id, options: {} })),
          deletedVariantIds,
        }),
      );

    await expect(remove([])).rejects.toMatchObject({
      code: 'VARIANT_OPTIONS_TAKEN',
    });
    await expect(remove([first!.id, second!.id])).rejects.toMatchObject({
      code: 'LAST_VARIANT',
    });

    // What was refused has changed nothing
    expect(variantValues(await getProduct(product.id))).toEqual([
      ['16'],
      ['17'],
    ]);

    await remove([first!.id]);
    expect(await getProduct(product.id)).toMatchObject({
      options: [],
      variants: [{ id: second!.id, optionsKey: '', optionValues: [] }],
    });

    // Nobody else could have it
    expect(
      await shop.db
        .query(ProductOptions)
        .where((t) => eq(t.productId, product.id)),
    ).toEqual([]);
  });

  it("doesn't lose a variant that was added in the meantime, or take another product's option", async () => {
    const product = await createProduct(
      [ownRing],
      { size: '16' },
      { size: '17' },
    );
    const other = await createProduct([ownRing], { size: '16' });
    const { id: optionId } = other.options[0]!.option;
    const [{ id }] = product.variants as [Product['variants'][0]];

    await expect(
      shop.run((a) =>
        a.setProductOptions({
          productId: product.id,
          options: [],
          variants: [{ id, options: {} }],
        }),
      ),
    ).rejects.toMatchObject({ code: 'LIST_CHANGED' });

    await expect(
      shop.run((a) =>
        a.setProductOptions({
          productId: product.id,
          options: [{ id: optionId, name: 'Taken', values: [] }],
          variants: product.variants.map((variant) => ({
            id: variant.id,
            options: {},
          })),
        }),
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

it('a variant is found by its options key after a copy', async () => {
  const { id: optionId, code } = await createOption('s');
  const product = await createProduct([{ optionId }], { [code]: 's' });

  await shop.run((a) =>
    a.customizeProductOption({ productId: product.id, optionId }),
  );

  const { options } = await getProduct(product.id);
  const valueId = options[0]!.option.values[0]!.id;

  // The same options again
  await expect(
    shop.run((a) =>
      a.createProductVariant({
        productId: product.id,
        sku: unique('sku'),
        price: 1,
        optionValueIds: [valueId],
      }),
    ),
  ).rejects.toMatchObject({ code: 'VARIANT_OPTIONS_TAKEN' });

  expect(
    await shop.db
      .query(ProductVariants)
      .where((v) => eq(v.productId, product.id)),
  ).toHaveLength(1);
});
