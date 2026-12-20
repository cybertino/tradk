// @vitest-environment jsdom
import { Admin } from '@tradk/admin-react';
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
const { actions } = admin.tradk;

let brandId: string;

beforeAll(async () => {
  await admin.tradk.run(async () => {
    brandId = (
      await actions.createFacet({
        code: 'brand',
        name: 'Brand',
        values: [
          { code: 'acme', name: 'Acme' },
          { code: 'northwind', name: 'Northwind' },
        ],
      })
    ).id;

    const { id: productId } = await actions.createProduct({
      name: 'Mug',
      slug: 'mug',
      variants: [{ sku: 'MUG', price: 900 }],
    });
    const { values } = await actions.getFacet(brandId);

    await actions.setProductFacetValues({
      productId,
      facetValues: [{ id: values[0]!.id }],
    });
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
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));
const valueOf = (label: string) =>
  (screen.getByLabelText(label) as HTMLInputElement).value;
const readBrand = () => admin.tradk.run(() => actions.getFacet(brandId));
const facetNames = async () =>
  (await admin.tradk.run(() => actions.listFacets())).map(({ name }) => name);

const panel = (name: string) => screen.findByRole('dialog', { name });
const isClosed = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const row = (name: string) => screen.findByRole('link', { name });

it('creates a facet with values, and sorts the list', async () => {
  open('/facets');

  // Also from another one
  fireEvent.click(await row('Brand'));
  await panel('Brand');
  press('Add facet');

  await panel('New facet');
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByLabelText('Name')),
  );
  expect(window.location.pathname).toBe('/admin/facets/new');
  type('Name', 'Brand');
  type('Value 1', 'Cotton, Organic wool');
  fireEvent.keyDown(screen.getByLabelText('Value 1'), { key: 'Enter' });
  expect(valueOf('Value 2')).toBe('Organic wool');

  press('Create');
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Another facet has this code.',
  );

  type('Name', 'Material');
  press('Create');
  await isClosed();
  expect(window.location.pathname).toBe('/admin/facets');

  fireEvent.click(await row('Material'));
  await panel('Material');
  expect(valueOf('Code')).toBe('material');
  expect(valueOf('Value 2')).toBe('Organic wool');
  expect(screen.queryByLabelText('Value 3')).toBeNull();

  fireEvent.keyDown(screen.getByRole('button', { name: /^Move Material/ }), {
    key: 'ArrowUp',
  });

  await waitFor(async () =>
    expect(await facetNames()).toEqual(['Material', 'Brand']),
  );
});

it('changes the values together, and says what products lose', async () => {
  open(`/facets/${brandId}`);
  await panel('Brand');

  const save = await screen.findByRole('button', { name: 'Save' });

  expect(save).toHaveProperty('disabled', true);

  // A name that's emptied doesn't delete the value
  type('Value 1', '');
  press('Save');
  expect(screen.getByRole('alert').textContent).toMatch('need names');
  type('Value 1', 'Acme');

  press('Remove Northwind');
  expect(screen.queryByRole('status')).toBeNull();
  press('Remove Acme');
  expect(screen.getByRole('status').textContent).toBe(
    'Saving removes "Acme" from 1 product.',
  );

  press('Close');
  fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
  await isClosed();

  fireEvent.click(await row('Brand'));
  await panel('Brand');
  press('Remove Northwind');
  press('Add value');
  type('Value 2', 'Contoso');
  press('Save');
  await isClosed();

  expect(await readBrand()).toMatchObject({
    values: [
      { code: 'acme', productCount: 1 },
      { code: 'contoso', name: 'Contoso' },
    ],
  });
});

it('filters the list, also while a facet is open', async () => {
  open('/facets?search=brand');
  await row('Brand');
  expect(screen.queryByRole('link', { name: 'Material' })).toBeNull();
  expect(screen.queryByRole('button', { name: /^Move/ })).toBeNull();

  // Also by a value
  type('Search', 'cotton');
  expect(window.location.search).toBe('?search=cotton');
  expect(screen.queryByRole('link', { name: 'Brand' })).toBeNull();

  fireEvent.click(await row('Material'));
  await panel('Material');
  expect(window.location.search).toBe('?search=cotton');
  press('Close');
  await isClosed();
  expect(valueOf('Search')).toBe('cotton');

  type('Search', 'acme');
  await row('Brand');
  fireEvent.click(screen.getByRole('switch', { name: 'Unused' }));
  expect(await screen.findByText('No facet matches.')).toBeTruthy();

  press('Clear filters');
  await row('Brand');
  await row('Material');
  expect(window.location.search).toBe('');
  expect(screen.getAllByRole('button', { name: /^Move/ })).toHaveLength(2);
});

it('asks before changes are lost, also when going back', async () => {
  open('/facets');
  fireEvent.click(await row('Brand'));
  await panel('Brand');
  await screen.findByLabelText('Name');
  type('Name', 'Changed');

  window.history.back();
  await screen.findByText('Discard your changes?');
  expect(window.location.pathname).toBe(`/admin/facets/${brandId}`);
  press('Keep editing');
  await waitFor(() =>
    expect(screen.queryByText('Discard your changes?')).toBeNull(),
  );
  expect(valueOf('Name')).toBe('Changed');

  // Escape only closes the question, not also the panel, which would ask again
  press('Close');
  await screen.findByText('Discard your changes?');
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await waitFor(() =>
    expect(screen.queryByText('Discard your changes?')).toBeNull(),
  );
  expect(valueOf('Name')).toBe('Changed');

  window.history.back();
  fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
  await isClosed();
  expect(window.location.pathname).toBe('/admin/facets');
  expect((await readBrand()).name).toBe('Brand');
});

it("says that there's no such facet", async () => {
  open('/facets/00000000-0000-4000-8000-000000000000');

  const dialog = within(await panel('Facet'));

  expect((await dialog.findByRole('alert')).textContent).toMatch(
    "doesn't exist",
  );
  expect(await row('Brand')).toBeTruthy();
  expect(
    screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent,
  ).toBe('CatalogFacets');
});

it('deletes a facet', async () => {
  open(`/facets/${brandId}`);
  await panel('Brand');
  press('Delete facet');

  const dialog = within(await screen.findByRole('alertdialog'));

  expect(dialog.getByText('Delete "Brand", also from 1 product?')).toBeTruthy();
  fireEvent.click(
    dialog.getByRole('button', { name: 'Delete with its values' }),
  );

  await isClosed();
  expect(await facetNames()).toEqual(['Material']);
});

it('deletes a facet from its row', async () => {
  open('/facets');
  fireEvent.click(
    await screen.findByRole('button', { name: 'Delete Material' }),
  );

  const dialog = within(await screen.findByRole('alertdialog'));

  expect(dialog.getByText('Delete "Material"?')).toBeTruthy();
  fireEvent.click(
    dialog.getByRole('button', { name: 'Delete with its values' }),
  );

  await screen.findByText(/No facets yet/);
  expect(window.location.pathname).toBe('/admin/facets');
  expect(await facetNames()).toEqual([]);
});
