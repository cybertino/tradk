// @vitest-environment jsdom
import { Admin } from '@tradk/admin-react';
import { eq } from '@tradk/db';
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

let shirtId: string;

beforeAll(async () => {
  await admin.tradk.run(async () => {
    const { createFacet, createFacetValue, createProduct } =
      admin.tradk.actions;
    const { id: facetId } = await createFacet({ code: 'color', name: 'Color' });
    const red = await createFacetValue({ facetId, code: 'red', name: 'Red' });

    await createFacetValue({ facetId, code: 'blue', name: 'Blue' });

    shirtId = (
      await createProduct({
        name: 'Shirt',
        slug: 'shirt',
        optionFacetIds: [facetId],
        variants: [
          { sku: 'SH-RED', price: 1999, stock: 5, optionValueIds: [red.id] },
        ],
      })
    ).id;
  });
});

afterEach(cleanup);
afterAll(() => admin.drop());

function open(path: string): void {
  window.history.replaceState(null, '', `/admin${path}`);
  render(<Admin pages={shop.pages} apiUrl={admin.apiUrl} basePath="/admin" />);
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

it('creates a product with an option, and goes to it', async () => {
  open('/products');
  fireEvent.click(await screen.findByRole('button', { name: 'Add product' }));

  await screen.findByLabelText('Name');
  type('Name', 'Café Mug');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Color' }));
  type('SKU', 'SH-RED');
  type('Price', '12,5');

  const blue = screen.getByRole('option', {
    name: 'Blue',
  }) as HTMLOptionElement;

  expect(
    (screen.getByRole('button', { name: 'Create' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  type('Color of the first variant', blue.value);
  press('Create');

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Another variant has this SKU.',
  );

  type('SKU', 'MUG');
  press('Create');

  expect(await screen.findByRole('heading', { name: 'Café Mug' })).toBeTruthy();
  expect((screen.getByLabelText('Address') as HTMLInputElement).value).toBe(
    'cafe-mug',
  );
});

it('changes a product', async () => {
  open(`/products/${shirtId}`);
  await screen.findByRole('heading', { name: 'Shirt' });
  type('Address', 'cafe-mug');
  press('Save');

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Another product has this address.',
  );

  type('Address', 'shirt');
  type('Name', 'T-shirt');
  press('Save');

  expect(await screen.findByRole('heading', { name: 'T-shirt' })).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
});

const redVariant = () =>
  admin.db
    .query(admin.tradk.tables.ProductVariants)
    .where((t) => eq(t.sku, 'SH-RED'))
    .first();

const row = (name: string) => screen.findByRole('group', { name });
const rows = () =>
  screen
    .getAllByRole('group')
    .map((element) => element.getAttribute('aria-label'));

it('adds, sorts and deletes variants', async () => {
  open(`/products/${shirtId}`);
  await row('Red');
  press('Add variant');
  type('SKU', 'SH-BLUE');
  type('Price', '20');
  type(
    'Color',
    (screen.getByRole('option', { name: 'Red' }) as HTMLOptionElement).value,
  );
  press('Add');

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Another variant has the same options.',
  );

  type(
    'Color',
    (screen.getByRole('option', { name: 'Blue' }) as HTMLOptionElement).value,
  );
  press('Add');

  const blue = await row('Blue');

  expect(rows()).toEqual(['Red', 'Blue']);

  fireEvent.click(within(blue).getByRole('button', { name: 'Move up' }));
  await waitFor(() => expect(rows()).toEqual(['Blue', 'Red']));

  fireEvent.click(
    within(await row('Blue')).getByRole('button', { name: 'Delete' }),
  );
  press('Delete for good');
  await waitFor(() => expect(rows()).toEqual(['Red']));

  fireEvent.click(
    within(await row('Red')).getByRole('button', { name: 'Delete' }),
  );
  press('Delete for good');

  expect((await screen.findByRole('alert')).textContent).toContain(
    "last one can't be deleted",
  );
});

it('only saves what was changed in a variant, so stock sold meanwhile stays sold', async () => {
  const { updateProductVariant } = admin.tradk.actions;

  open(`/products/${shirtId}`);
  fireEvent.click(
    within(await row('Red')).getByRole('button', { name: 'Edit' }),
  );
  type('Price', '24.50');

  const { id } = (await redVariant())!;

  await admin.tradk.run(() => updateProductVariant({ id, stock: 3 }));
  press('Save variant');

  expect(await screen.findByText('24.50')).toBeTruthy();
  expect(await redVariant()).toMatchObject({ price: 2450, stock: 3 });
});

it('deletes a product after asking, and goes to the list', async () => {
  open('/products?search=mug');
  fireEvent.click(await screen.findByRole('link', { name: 'Café Mug' }));
  await screen.findByRole('heading', { name: 'Café Mug' });
  press('Delete product');
  press('Delete with its variants');

  expect(await screen.findByText('T-shirt')).toBeTruthy();
  expect(window.location.pathname).toBe('/admin/products');
  expect(screen.queryByText('Café Mug')).toBeNull();
});

it('hides a product from the shop, and shows it again', async () => {
  open('/products');
  fireEvent.click(await screen.findByRole('link', { name: 'T-shirt' }));

  const press = async (name: string) =>
    fireEvent.click(await screen.findByRole('button', { name }));

  await press('Hide from the shop');

  expect(await screen.findByText('Hidden')).toBeTruthy();

  await press('Show in the shop');

  expect(await screen.findByText('Shown in the shop')).toBeTruthy();
});
