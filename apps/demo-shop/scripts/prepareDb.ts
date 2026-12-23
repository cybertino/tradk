import pg from 'pg';

import { databaseUrl, tradk } from '../src/server/tradk.ts';

const CUSTOMERS = 25;

/**
 * Creates the example's database if it doesn't exist, applies the migrations
 * and adds the customers, products and facets that aren't there. Each is
 * checked on its own, so it also fills a database that has only some of them.
 */
async function prepare(): Promise<void> {
  await createDatabase();
  await tradk.start();

  await tradk.run(createCustomers);
  await tradk.run(createProducts);
  await tradk.run(createFacets);

  await tradk.stop();

  console.log('The database is ready.');
}

async function createCustomers(): Promise<void> {
  for (let i = 1; i <= CUSTOMERS; i++) {
    await tradk.actions
      .createCustomer({
        name: `Customer ${i}`,
        email: `customer${i}@example.com`,
      })
      .catch(ignoreExisting);
  }
}

async function createProducts(): Promise<void> {
  const { createProduct } = tradk.actions;
  const color = await createOption('Color', ['Red', 'Blue']);
  const size = await createOption('Size', ['S', 'M', 'L']);

  await createProduct({
    name: 'Mug',
    slug: 'mug',
    variants: [{ sku: 'MUG', price: 1250, stock: 40 }],
  }).catch(ignoreExisting);

  // Its sizes are its own, so other products can't have them
  await createProduct({
    name: 'Ring',
    slug: 'ring',
    options: [
      {
        code: 'size',
        name: 'Size',
        values: [
          { code: '16', name: '16' },
          { code: '17', name: '17' },
        ],
      },
    ],
    variants: [
      { sku: 'RING-16', price: 9900, stock: 3, options: { size: '16' } },
      { sku: 'RING-17', price: 9900, stock: 2, options: { size: '17' } },
    ],
  }).catch(ignoreExisting);

  await createProduct({
    name: 'T-shirt',
    slug: 't-shirt',
    description: 'Organic cotton.',
    options: [{ optionId: color }, { optionId: size }],
    variants: [
      {
        sku: 'TS-RED-S',
        price: 1999,
        stock: 5,
        options: { color: 'red', size: 's' },
      },
      {
        sku: 'TS-RED-M',
        price: 1999,
        stock: 0,
        options: { color: 'red', size: 'm' },
      },
      {
        sku: 'TS-BLUE-L',
        price: 2199,
        active: false,
        options: { color: 'blue', size: 'l' },
      },
    ],
  }).catch(ignoreExisting);
}

async function createFacets(): Promise<void> {
  await createFacet('Material', ['Cotton', 'Ceramic', 'Silver']);
  await createFacet('Brand', ['Acme', 'Northwind']);

  await describeProduct('mug', ['ceramic', 'northwind']);
  await describeProduct('ring', ['silver', 'acme']);
  await describeProduct('t-shirt', ['cotton', 'acme']);
}

/** Gives a product the facets' values with these codes. */
async function describeProduct(slug: string, codes: string[]): Promise<void> {
  const { getCatalogProduct, listFacets, setProductFacetValues } =
    tradk.actions;
  const { id: productId } = await getCatalogProduct(slug);
  const facets = await listFacets();

  await setProductFacetValues({
    productId,
    facetValues: facets
      .flatMap(({ values }) => values)
      .filter(({ code }) => codes.includes(code))
      .map(({ id }) => ({ id })),
  });
}

/** The codes are the names in lower case. */
async function createFacet(name: string, values: string[]): Promise<void> {
  await tradk.actions
    .createFacet({
      code: name.toLowerCase(),
      name,
      values: values.map((value) => ({
        code: value.toLowerCase(),
        name: value,
      })),
    })
    .catch(ignoreExisting);
}

/**
 * An option that any product can have, or the one with its code if it's
 * there. Its values' codes are their names in lower case. Returns its id.
 */
async function createOption(name: string, values: string[]): Promise<string> {
  const code = name.toLowerCase();
  const existing = (await tradk.actions.listProductOptions()).find(
    (option) => option.code === code,
  );

  if (existing) {
    return existing.id;
  }

  const { id } = await tradk.actions.createProductOption({
    code,
    name,
    values: values.map((value) => ({ code: value.toLowerCase(), name: value })),
  });

  return id;
}

async function createDatabase(): Promise<void> {
  const url = new URL(databaseUrl);
  const name = url.pathname.slice(1);

  url.pathname = '/postgres';

  const client = new pg.Client({ connectionString: url.toString() });

  await client.connect();

  const { rowCount } = await client.query(
    'select 1 from pg_database where datname = $1',
    [name],
  );

  if (rowCount === 0) {
    await client.query(`create database ${client.escapeIdentifier(name)}`);
  }

  await client.end();
}

function ignoreExisting(error: { code?: string }): void {
  if (error.code !== 'ALREADY_EXISTS') {
    throw error;
  }
}

await prepare();
