// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';

import * as shopRouteFile from '../src/app/api/shop/[...path]/route';
import { tradk } from '../src/server/tradk';
import { Cart } from '../src/shop/components/Cart';
import { ProductList } from '../src/shop/components/ProductList';
import { ProductDetail } from '../src/shop/components/ProductDetail';
import { ShopProviders } from '../src/shop/components/ShopProviders';
import { dropTestDbs, routeFilesFetch } from './helpers/testTradk';

vi.mock('../src/server/tradk', () =>
  import('./helpers/testTradk').then((test) => test.testTradkModule()),
);

/** Next.js's part: the URL's query, also after `pushState()`. */
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  const listeners = new Set<() => void>();
  const pushState = window.history.pushState.bind(window.history);

  window.history.pushState = (...args) => {
    pushState(...args);
    listeners.forEach((listener) => listener());
  };

  return {
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(
          (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
          },
          () => window.location.search,
        ),
      ),
  };
});

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.stubGlobal('fetch', routeFilesFetch({ '/api/shop': shopRouteFile }));

  await tradk.start();

  await tradk.run(async () => {
    const { actions } = tradk;
    const { id: facetId } = await actions.createFacet({
      code: 'material',
      name: 'Material',
      values: [
        { code: 'cotton', name: 'Cotton' },
        { code: 'ceramic', name: 'Ceramic' },
      ],
    });

    await actions.createProduct({
      name: 'Shirt',
      slug: 'shirt',
      facetValues: [{ facetId, code: 'cotton', name: 'Cotton' }],
      variants: [{ sku: 'SHIRT', price: 2000 }],
    });
    await actions.createProduct({
      name: 'Mug',
      slug: 'mug',
      facetValues: [{ facetId, code: 'ceramic', name: 'Ceramic' }],
      variants: [{ sku: 'MUG', price: 1250, stock: 5 }],
    });
  });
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

test('filters the products by facets, as the URL says', async () => {
  window.history.replaceState(null, '', '/?page=2');
  render(<ProductList />, { wrapper: ShopProviders });

  const box = (name: string) =>
    screen.getByRole('checkbox', { name }) as HTMLInputElement;
  const names = () => screen.queryAllByRole('link').map((a) => a.textContent);

  fireEvent.click(await screen.findByRole('checkbox', { name: 'Cotton (1)' }));
  await waitFor(() => expect(names()).toEqual(['Shirt']));
  expect(window.location.search).toBe('?facet=material.cotton');

  fireEvent.click(box('Ceramic (1)'));
  await waitFor(() => expect(names()).toEqual(['Mug', 'Shirt']));

  fireEvent.click(box('Cotton (1)'));
  await waitFor(() => expect(names()).toEqual(['Mug']));
  expect(box('Ceramic (1)').checked).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  await waitFor(() => expect(names()).toEqual(['Mug', 'Shirt']));
  expect(window.location.search).toBe('');
});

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
