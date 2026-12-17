import pg from 'pg';

import { databaseUrl, tradk } from '../src/server/tradk.ts';

const CUSTOMERS = 25;

/** Creates the example's database if it doesn't exist, applies the migrations and adds customers and products, if they aren't there. */
async function prepare(): Promise<void> {
  await createDatabase();
  await tradk.start();

  await tradk.run(createCustomers);
  await tradk.run(createProducts).catch(ignoreExisting);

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
  });

  await createProduct({
    name: 'T-shirt',
    slug: 't-shirt',
    description: 'Organic cotton.',
    optionFacetIds: [color.id, size.id],
    variants: [
      {
        sku: 'TS-RED-S',
        price: 1999,
        stock: 5,
        optionValueIds: [color.values.Red!, size.values.S!],
      },
      {
        sku: 'TS-RED-M',
        price: 1999,
        stock: 0,
        optionValueIds: [color.values.Red!, size.values.M!],
      },
      {
        sku: 'TS-BLUE-L',
        price: 2199,
        active: false,
        optionValueIds: [color.values.Blue!, size.values.L!],
      },
    ],
  });
}

/** A facet with its values' ids, by name. */
async function createOption(
  name: string,
  values: string[],
): Promise<{ id: string; values: Record<string, string> }> {
  const { createFacet, createFacetValue } = tradk.actions;
  const { id } = await createFacet({ code: name.toLowerCase(), name });
  const ids: Record<string, string> = {};

  for (const value of values) {
    ids[value] = (
      await createFacetValue({
        facetId: id,
        code: value.toLowerCase(),
        name: value,
      })
    ).id;
  }

  return { id, values: ids };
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
