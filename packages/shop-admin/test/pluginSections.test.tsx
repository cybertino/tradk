// @vitest-environment jsdom
import { Admin, baseSlots, defineComponents } from '@tradk/admin-react';
import { createClient } from '@tradk/api';
import { LoyaltyFormSection } from '@tradk/loyalty/react';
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
const client = createClient(routes, admin.apiUrl);
const shop = createShopAdmin(routes);
const slots = { ...baseSlots, ...shop.slots };
const components = defineComponents(slots, {
  CustomerFormSection: { loyalty: LoyaltyFormSection },
});

let id: string;

beforeAll(async () => {
  ({ id } = await admin.tradk.run(() =>
    admin.tradk.actions.createCustomer({ name: 'Ada' }),
  ));
});

afterEach(cleanup);
afterAll(() => admin.drop());

it("saves what a plugin's own component changes, with the shop's fields", async () => {
  window.history.replaceState(null, '', `/admin/customers/${id}`);
  render(
    <Admin
      pages={shop.pages}
      components={components}
      apiUrl={admin.apiUrl}
      basePath="/admin"
    />,
  );

  const points = (await screen.findByLabelText('Points')) as HTMLInputElement;

  expect(points.value).toBe('0');

  fireEvent.change(points, { target: { value: '7' } });
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Ada L.' },
  });

  expect(points.value).toBe('7');

  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  await waitFor(async () => {
    const [customer] = await client.getCustomer({ params: { id } });

    expect(customer).toMatchObject({ name: 'Ada L.', loyalty: { points: 7 } });
  });
});

it('has a place below the form of a customer', async () => {
  window.history.replaceState(null, '', `/admin/customers/${id}`);
  render(
    <Admin
      pages={shop.pages}
      components={defineComponents(slots, {
        CustomerSection: ({ customer }) => <p>About {customer.id}</p>,
      })}
      apiUrl={admin.apiUrl}
      basePath="/admin"
    />,
  );

  expect((await screen.findByText(`About ${id}`)).closest('form')).toBeNull();
});

it("only takes plugins that the contract has for the form's table", () => {
  defineComponents(slots, {
    // @ts-expect-error The contract has no such plugin
    CustomerFormSection: { reviews: LoyaltyFormSection },
  });

  defineComponents(slots, {
    // @ts-expect-error The plugin has no data of products in the contract
    ProductFormSection: { loyalty: LoyaltyFormSection },
  });

  // @ts-expect-error Nor of orders
  defineComponents(slots, { OrderSection: { loyalty: () => null } });
});
