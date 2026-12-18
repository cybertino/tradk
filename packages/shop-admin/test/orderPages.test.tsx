// @vitest-environment jsdom
import { Admin, baseSlots, defineComponents } from '@tradk/admin-react';
import { createClient } from '@tradk/api';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';

import { createTestAdmin, routes } from './helpers/testAdmin.js';
import { createShopAdmin } from '../src/react.js';

const admin = await createTestAdmin();
const shop = createShopAdmin(routes);

/** As an app would: more about an order, from its own component. */
const components = defineComponents(
  { ...baseSlots, ...shop.slots },
  { OrderSection: ({ order }) => <p>Pack {order.items.length} items</p> },
);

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

function order(name: string): Promise<{ id: string; number: number }> {
  const { actions } = admin.tradk;

  return admin.tradk.run(async () => {
    const { id: cartId } = await actions.createCart({});

    await actions.addCartItem({ cartId, variantId, quantity: 2 });

    const quote = await actions.createQuoteFromCart({
      cartId,
      total: 2500,
      currency: 'EUR',
      name,
      city: 'Riga',
    });

    return actions.placeOrder(quote.id);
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

const press = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));

it('lists orders, and only those with the chosen status', async () => {
  const ada = await order('Ada');
  const bob = await order('Bob');

  await admin.tradk.run(() => admin.tradk.actions.cancelOrder(bob.id));

  open('/orders');

  expect(
    await screen.findByRole('link', { name: `#${ada.number} Ada` }),
  ).toBeTruthy();
  expect(screen.getByRole('link', { name: `#${bob.number} Bob` })).toBeTruthy();

  fireEvent.change(screen.getByLabelText('Status'), {
    target: { value: 'cancelled' },
  });

  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /Ada/ })).toBeNull(),
  );
  expect(await screen.findByRole('link', { name: /Bob/ })).toBeTruthy();
  expect(window.location.search).toBe('?status=cancelled');
});

it('keeps the status while searching', async () => {
  await order('Cleo');
  open('/orders?status=open');
  await screen.findByRole('link', { name: /Cleo/ });
  fireEvent.change(screen.getByLabelText('Search'), {
    target: { value: 'nobody' },
  });

  expect(await screen.findByText('Nothing matches "nobody".')).toBeTruthy();
  expect(window.location.search).toBe('?status=open&search=nobody');
});

it('shows all orders if the URL has a status that does not exist', async () => {
  await order('Dan');
  open('/orders?status=lost');

  expect(await screen.findByRole('link', { name: /Dan/ })).toBeTruthy();
});

it('completes an order, after asking', async () => {
  const { id, number } = await order('Eve');

  open(`/orders/${id}`);

  expect(
    await screen.findByRole('heading', { name: `Order #${number}` }),
  ).toBeTruthy();
  expect(screen.getByText('Total: 25.00 EUR')).toBeTruthy();
  expect(screen.getByText('Pack 1 items')).toBeTruthy();

  const header = within(screen.getByRole('banner'));

  expect(header.getByRole('button', { name: 'Cancel' })).toBeTruthy();

  await press('Complete');
  await press('Complete and take from stock');

  expect(await screen.findByText('Completed')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
});

it('says that someone else was first', async () => {
  const { id } = await order('Fay');

  open(`/orders/${id}`);
  await screen.findByRole('heading', { name: /Order/ });
  await admin.tradk.run(() => admin.tradk.actions.completeOrder(id));

  await press('Cancel');
  await press('Yes, cancel the order');

  expect((await screen.findByRole('alert')).textContent).toBe(
    "It's completed by now. Reload the page.",
  );
});
