// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';

import * as shopRouteFile from '../src/app/api/shop/[...path]/route';
import { tradk } from '../src/server/tradk';
import { Cart } from '../src/shop/components/Cart';
import { ProductDetail } from '../src/shop/components/ProductDetail';
import { ShopProviders } from '../src/shop/components/ShopProviders';
import { dropTestDbs, routeFilesFetch } from './helpers/testTradk';

vi.mock('../src/server/tradk', () =>
  import('./helpers/testTradk').then((test) => test.testTradkModule()),
);

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.stubGlobal('fetch', routeFilesFetch({ '/api/shop': shopRouteFile }));

  await tradk.start();

  await tradk.run(() =>
    tradk.actions.createProduct({
      name: 'Mug',
      slug: 'mug',
      variants: [{ sku: 'MUG', price: 1250, stock: 5 }],
    }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

afterAll(() => dropTestDbs());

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

  expect(
    await screen.findByRole('heading', { name: /Your order is number \d+/ }),
  ).toBeTruthy();
  expect(localStorage.getItem('cartId')).toBeNull();
});

test('removes an item', async () => {
  await addMugToCart();
  render(<Cart />, { wrapper: ShopProviders });

  fireEvent.click(await screen.findByRole('button', { name: 'One Mug less' }));

  expect(
    await screen.findByRole('heading', { name: 'Your cart is empty' }),
  ).toBeTruthy();
});

test("starts a new cart if the browser's one doesn't exist any more", async () => {
  localStorage.setItem('cartId', crypto.randomUUID());

  await addMugToCart();
  render(<Cart />, { wrapper: ShopProviders });

  expect(
    await screen.findByRole('button', { name: 'Order for €12.50' }),
  ).toBeTruthy();
});
