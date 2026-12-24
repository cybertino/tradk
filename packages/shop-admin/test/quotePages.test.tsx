// @vitest-environment jsdom
import { Admin, baseSlots, defineComponents } from '@tradk/admin-react';
import { createClient } from '@tradk/api';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';

import { createTestAdmin, routes } from './helpers/testAdmin.js';
import { createShopAdmin } from '../src/react.js';

const admin = await createTestAdmin();
const shop = createShopAdmin(routes);

const components = defineComponents({ ...baseSlots, ...shop.slots }, {});

let variantId: string;

beforeAll(async () => {
  const client = createClient(routes, admin.apiUrl);

  await client.createProduct({
    body: { name: 'Mug', slug: 'mug', variants: [{ sku: 'MUG', price: 1250 }] },
  });

  const [found] = await client.listProducts();

  variantId = found!.products[0]!.variants[0]!.id;
});

afterEach(cleanup);
afterAll(() => admin.drop());

function quote(name: string): Promise<{ id: string }> {
  const { actions } = admin.tradk;

  return admin.tradk.run(async () => {
    const { id: cartId } = await actions.createCart({});

    await actions.addCartItem({ cartId, variantId, quantity: 2 });

    return actions.createQuoteFromCart({
      cartId,
      total: 2500,
      currency: 'EUR',
      name,
      city: 'Riga',
    });
  });
}

function open(path: string): void {
  window.history.replaceState(null, '', `/admin${path}`);
  render(
    <Admin
      pages={shop.pages}
      components={components}
      apiUrl={admin.apiUrl}
      basePath="/admin"
    />,
  );
}

it('lists quotes, and only those with the chosen status', async () => {
  const { id } = await quote('Ada');

  await quote('Bob');
  await admin.tradk.run(() => admin.tradk.actions.cancelQuote(id));

  open('/quotes');

  expect(await screen.findByRole('link', { name: 'Ada' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Bob' })).toBeTruthy();

  fireEvent.change(screen.getByLabelText('Status'), {
    target: { value: 'cancelled' },
  });

  await waitFor(() =>
    expect(screen.queryByRole('link', { name: 'Bob' })).toBeNull(),
  );
  expect(await screen.findByRole('link', { name: 'Ada' })).toBeTruthy();
});

it('shows a quote, with a link to its order once there is one', async () => {
  const { id } = await quote('Cleo');

  open(`/quotes/${id}`);

  expect(
    await screen.findByRole('heading', { name: 'Quote for Cleo' }),
  ).toBeTruthy();
  expect(screen.getByText('Total: 25.00 EUR')).toBeTruthy();
  expect(screen.getByText(/^Expires /)).toBeTruthy();
  expect(screen.queryByRole('link', { name: /^Order #/ })).toBeNull();

  cleanup();

  const order = await admin.tradk.run(() => admin.tradk.actions.placeOrder(id));

  open(`/quotes/${id}`);
  fireEvent.click(
    await screen.findByRole('link', { name: `Order #${order.number}` }),
  );

  expect(
    await screen.findByRole('heading', { name: `Order #${order.number}` }),
  ).toBeTruthy();
});
