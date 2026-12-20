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
      facetValueIds: [values[0]!.id],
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

it('creates a facet with values, and sorts the list', async () => {
  open('/facets');
  fireEvent.click(await screen.findByRole('button', { name: 'Add facet' }));

  await screen.findByRole('heading', { name: 'New facet' });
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
  await screen.findByRole('heading', { name: 'Material' });
  expect(valueOf('Code')).toBe('material');
  expect(screen.queryByLabelText('Value 3')).toBeNull();

  cleanup();
  open('/facets');
  expect(await screen.findByText('Cotton, Organic wool')).toBeTruthy();
  fireEvent.keyDown(screen.getByRole('button', { name: /^Move Material/ }), {
    key: 'ArrowUp',
  });

  await waitFor(async () =>
    expect(await facetNames()).toEqual(['Material', 'Brand']),
  );
});

it('changes the values together, and says what products lose', async () => {
  open(`/facets/${brandId}`);
  await screen.findByRole('heading', { name: 'Brand' });

  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

  // A name that's emptied doesn't delete the value
  type('Value 1', '');
  press('Save');
  expect(screen.getByRole('alert').textContent).toMatch('need names');
  press('Discard');
  expect(valueOf('Value 1')).toBe('Acme');

  press('Remove Northwind');
  expect(screen.queryByRole('status')).toBeNull();
  press('Remove Acme');
  expect(screen.getByRole('status').textContent).toBe(
    'Saving removes "Acme" from 1 product.',
  );

  press('Discard');
  press('Remove Northwind');
  press('Add value');
  type('Value 2', 'Contoso');
  press('Save');

  await waitFor(async () =>
    expect(await readBrand()).toMatchObject({
      values: [
        { code: 'acme', productCount: 1 },
        { code: 'contoso', name: 'Contoso' },
      ],
    }),
  );
});

it('deletes a facet', async () => {
  open(`/facets/${brandId}`);
  await screen.findByRole('heading', { name: 'Brand' });
  press('Delete');

  const dialog = within(await screen.findByRole('alertdialog'));

  expect(
    dialog.getByText('Delete the facet, also from 1 product?'),
  ).toBeTruthy();
  fireEvent.click(
    dialog.getByRole('button', { name: 'Delete with its values' }),
  );

  await screen.findByRole('heading', { name: 'Facets' });
  expect(await facetNames()).toEqual(['Material']);
});
