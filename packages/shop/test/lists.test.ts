import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ListOrdersQuery } from '../src/index.js';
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

describe('customers', () => {
  beforeAll(async () => {
    await shop.run(async (actions) => {
      await actions.createCustomer({ name: 'Ada', email: 'ada@example.com' });
      await actions.createCustomer({
        name: '100% Bob',
        email: 'bob@example.com',
      });
    });
  });

  const names = async (search?: string) =>
    (
      await shop.run((actions) => actions.listCustomers({ search }))
    ).customers.map(({ name }) => name);

  it('are listed the newest first, and found by name or email', async () => {
    expect(await names()).toEqual(['100% Bob', 'Ada']);
    expect(await names('ADA@')).toEqual(['Ada']);
  });

  it('are found by % itself', async () => {
    expect(await names('%')).toEqual(['100% Bob']);
  });

  it("are given by id, or the code that there's none", async () => {
    const [ada] = (
      await shop.run((actions) => actions.listCustomers({ search: 'ada' }))
    ).customers;

    expect(
      await shop.run((actions) => actions.getCustomer(ada!.id)),
    ).toMatchObject({ name: 'Ada' });
    await expect(
      shop.run((actions) => actions.getCustomer(unknownId)),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('products', () => {
  beforeAll(async () => {
    await shop.run(async (actions) => {
      const { id: colorId } = await actions.createProductOption({
        code: 'color',
        name: 'Color',
        values: [
          { code: 'red', name: 'Red' },
          { code: 'blue', name: 'Blue' },
        ],
      });

      await actions.createProduct({
        name: 'Shirt',
        slug: 'shirt',
        options: [{ optionId: colorId }],
        variants: [
          { sku: 'SH-RED', price: 1999, stock: 5, options: { color: 'red' } },
        ],
      });

      await actions.createProduct({
        name: 'Mug',
        slug: 'mug',
        variants: [{ sku: 'MUG-1', price: 500 }],
      });
      await actions.createProduct({
        name: 'Poster',
        slug: 'poster',
        variants: [{ sku: 'POSTER', price: 500, stock: 0 }],
      });

      await actions.createProduct({
        name: 'Secret',
        slug: 'secret',
        active: false,
        variants: [{ sku: 'SECRET', price: 1 }],
      });
    });
  });

  const names = async (search?: string) =>
    (
      await shop.run((actions) => actions.listProducts({ search }))
    ).products.map(({ name }) => name);

  it('are listed the newest first, also those not shown, and found by name or SKU', async () => {
    expect(await names()).toEqual(['Secret', 'Poster', 'Mug', 'Shirt']);
    expect(await names('shi')).toEqual(['Shirt']);
    expect(await names('mug-1')).toEqual(['Mug']);
    expect(await names('nothing')).toEqual([]);
  });

  it('are filtered by whether they are shown, and by whether they can be bought', async () => {
    const filtered = async (query: { active?: boolean; soldOut?: boolean }) =>
      (await shop.run((actions) => actions.listProducts(query))).products.map(
        ({ name }) => name,
      );

    expect(await filtered({ active: false })).toEqual(['Secret']);
    expect(await filtered({ active: true })).toEqual([
      'Poster',
      'Mug',
      'Shirt',
    ]);
    expect(await filtered({ soldOut: true })).toEqual(['Poster']);
    expect(await filtered({ soldOut: true, active: false })).toEqual([]);
  });

  it('are given with their variants, options and all their values', async () => {
    const [listed] = (
      await shop.run((actions) => actions.listProducts({ search: 'shirt' }))
    ).products;
    const product = await shop.run((actions) => actions.getProduct(listed!.id));

    expect(product).toMatchObject({
      name: 'Shirt',
      variants: [
        {
          sku: 'SH-RED',
          price: 1999,
          stock: 5,
          optionValues: [{ name: 'Red' }],
        },
      ],
      options: [
        {
          option: {
            name: 'Color',
            values: [{ name: 'Red' }, { name: 'Blue' }],
          },
        },
      ],
    });
  });

  it('are in the catalog if shown, by name, with whether they can be bought', async () => {
    const { products, hasMore } = await shop.run((actions) =>
      actions.listCatalogProducts(),
    );

    expect(
      products.map(({ slug, variants }) => [slug, variants[0]!.available]),
    ).toEqual([
      ['mug', true],
      ['poster', false],
      ['shirt', true],
    ]);
    expect(hasMore).toBe(false);
  });

  it('are only left out of the list if all variants are unavailable', async () => {
    await shop.run((actions) =>
      actions.createProduct({
        name: 'Old mug',
        slug: 'old-mug',
        variants: [{ sku: 'OLD-MUG', price: 500, unavailable: true }],
      }),
    );

    const { products } = await shop.run((actions) =>
      actions.listCatalogProducts({ search: 'mug' }),
    );
    const product = await shop.run((actions) =>
      actions.getCatalogProduct('old-mug'),
    );

    expect(products.map(({ slug }) => slug)).toEqual(['mug']);
    expect(product.variants[0]!.available).toBe(false);
  });

  it("aren't in the catalog if not shown", async () => {
    const product = await shop.run((actions) =>
      actions.getCatalogProduct('shirt'),
    );

    expect(product).toMatchObject({
      name: 'Shirt',
      options: [{ option: { name: 'Color' } }],
    });
    expect(product.variants[0]!.available).toBe(true);

    await expect(
      shop.run((actions) => actions.getCatalogProduct('secret')),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('have facets listed in their order, with their values', async () => {
    const facets = await shop.run(async (actions) => {
      const { id: facetId } = await actions.createFacet({
        code: 'material',
        name: 'Material',
      });

      await actions.createFacetValue({ facetId, code: 'wool', name: 'Wool' });
      await actions.createFacetValue({ facetId, code: 'silk', name: 'Silk' });
      await actions.createFacet({ code: 'brand', name: 'Brand' });

      return actions.listFacets();
    });

    expect(facets).toMatchObject([
      { code: 'material', values: [{ name: 'Wool' }, { name: 'Silk' }] },
      { code: 'brand', values: [] },
    ]);
  });
});

describe('orders', () => {
  let variantId: string;

  beforeAll(async () => {
    await shop.run(async (actions) => {
      await actions.createProduct({
        name: 'Cup',
        slug: 'cup',
        variants: [{ sku: 'CUP', price: 1250, stock: 100 }],
      });

      const [cup] = (await actions.listProducts({ search: 'CUP' })).products;

      variantId = cup!.variants[0]!.id;
    });
  });

  /** Orders two cups. */
  function order(
    name: string,
    email: string,
  ): Promise<{ id: string; number: number }> {
    return shop.run(async (actions) => {
      const { id: cartId } = await actions.createCart({});

      await actions.addCartItem({ cartId, variantId, quantity: 2 });

      const quote = await actions.createQuoteFromCart({
        cartId,
        total: 3000,
        currency: 'EUR',
        charges: [{ kind: 'shipping', name: 'Courier', price: 500 }],
        name,
        email,
        city: 'Riga',
        note: 'Ring twice',
      });

      return actions.placeOrder(quote.id);
    });
  }

  const numbers = async (query: ListOrdersQuery) =>
    (await shop.run((actions) => actions.listOrders(query))).orders.map(
      ({ number }) => number,
    );

  it('are given with who ordered, what and for how much', async () => {
    const { id, number } = await order('Ada', 'ada@example.com');
    const found = await shop.run((actions) => actions.getOrder(id));

    expect(found).toMatchObject({
      id,
      number,
      status: 'open',
      customerId: null,
      name: 'Ada',
      city: 'Riga',
      note: 'Ring twice',
      currency: 'EUR',
      total: 3000,
      items: [
        {
          kind: 'product',
          name: 'Cup',
          sku: 'CUP',
          unitPrice: 1250,
          quantity: 2,
          total: 2500,
        },
        { kind: 'shipping', name: 'Courier', total: 500 },
      ],
    });
    expect(found.createdAt).toBeInstanceOf(Date);

    await expect(
      shop.run((actions) => actions.getOrder(unknownId)),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('are listed the newest first, and found by number, name and email', async () => {
    const first = await order('Bob', 'bob@example.com');
    const second = await order('Bobby', 'b@example.org');

    expect(await numbers({ search: 'bob' })).toEqual([
      second.number,
      first.number,
    ]);
    expect(await numbers({ search: 'EXAMPLE.ORG' })).toEqual([second.number]);
    expect(await numbers({ search: `#${first.number}` })).toEqual([
      first.number,
    ]);
    expect(await numbers({ search: '99999999999' })).toEqual([]);
    expect(await numbers({ search: 'nobody' })).toEqual([]);
  });

  it('are filtered by status', async () => {
    const { id, number } = await order('Cleo', 'cleo@example.com');

    await shop.run((actions) => actions.completeOrder(id));

    expect(await numbers({ search: 'cleo', status: 'completed' })).toEqual([
      number,
    ]);
    expect(await numbers({ search: 'cleo', status: 'open' })).toEqual([]);
  });

  it('are given in pages', async () => {
    for (let i = 0; i < 21; i++) {
      await order('Dan', 'dan@example.com');
    }

    const first = await shop.run((actions) =>
      actions.listOrders({ search: 'dan' }),
    );
    const second = await shop.run((actions) =>
      actions.listOrders({ search: 'dan', page: 2 }),
    );

    expect([first.orders.length, first.hasMore]).toEqual([20, true]);
    expect([second.orders.length, second.hasMore]).toEqual([1, false]);
  });
});
