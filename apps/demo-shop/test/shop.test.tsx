// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';

import { createTestDb, type TestDb } from '../../../packages/postgres/test/helpers/testDb.js';
import * as api from '../src/app/api/shop/[...path]/route';
import { tradk } from '../src/server/tradk';
import { Cart } from '../src/shop/Cart';
import { ProductDetail } from '../src/shop/ProductDetail';
import { ShopProviders } from '../src/shop/ShopProviders';

const testDbs = vi.hoisted((): TestDb[] => []);

// The example's own one connects to the database for development
vi.mock('../src/server/tradk', async () => {
  const { createTradk } = await import('@tradk/framework');
  const { default: loyalty } = await import('@tradk/loyalty');
  const { default: shop } = await import('@tradk/shop');
  const testDb = await createTestDb([]);

  testDbs.push(testDb);

  return { tradk: createTradk({ db: testDb.driver, core: shop, plugins: { loyalty } }) };
});

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.stubGlobal('fetch', callRouteFile);

  await tradk.start();

  await tradk.run(() =>
    tradk.actions.createProduct({ name: 'Mug', slug: 'mug', variants: [{ sku: 'MUG', price: 1250, stock: 5 }] }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

afterAll(() => Promise.all(testDbs.map((testDb) => testDb.drop())));

/** Next.js's part: passes a request to the route file. */
function callRouteFile(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET') as keyof typeof api;

  return api[method](new Request(`http://localhost${path}`, init));
}

async function addMugToCart(): Promise<void> {
  render(<ProductDetail slug="mug" />, { wrapper: ShopProviders });
  fireEvent.click(await screen.findByRole('button', { name: 'Add to cart' }));

  await screen.findByRole('status');

  cleanup();
}

function fillIn(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test('orders a product', async () => {
  await addMugToCart();
  render(<Cart />, { wrapper: ShopProviders });

  fireEvent.click(await screen.findByRole('button', { name: 'One Mug more' }));
  await screen.findByRole('button', { name: 'Order for €25.00' });

  fillIn('Name', 'Ada');
  fillIn('Email', 'ada@example.com');
  fillIn('Address', 'Main street 1');
  fireEvent.click(screen.getByRole('button', { name: 'Order for €25.00' }));

  expect(await screen.findByRole('heading', { name: /Your order is number \d+/ })).toBeTruthy();
  expect(localStorage.getItem('cartId')).toBeNull();
});

test('removes an item', async () => {
  await addMugToCart();
  render(<Cart />, { wrapper: ShopProviders });

  fireEvent.click(await screen.findByRole('button', { name: 'One Mug less' }));

  expect(await screen.findByRole('heading', { name: 'Your cart is empty' })).toBeTruthy();
});

test("starts a new cart if the browser's one doesn't exist any more", async () => {
  localStorage.setItem('cartId', crypto.randomUUID());

  await addMugToCart();
  render(<Cart />, { wrapper: ShopProviders });

  expect(await screen.findByRole('button', { name: 'Order for €12.50' })).toBeTruthy();
});
