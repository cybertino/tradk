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
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';

import { createTestAdmin, routes } from './helpers/testAdmin.js';
import { createShopAdmin } from '../src/react.js';

const admin = await createTestAdmin();
const shop = createShopAdmin(routes);

let shirtId: string;

beforeAll(async () => {
  await admin.tradk.run(async () => {
    const { createProductOption, createProduct } = admin.tradk.actions;
    const { id: optionId } = await createProductOption({
      code: 'color',
      name: 'Color',
      values: [
        { code: 'red', name: 'Red' },
        { code: 'blue', name: 'Blue' },
      ],
    });

    shirtId = (
      await createProduct({
        name: 'Shirt',
        slug: 'shirt',
        options: [{ optionId }],
        variants: [
          { sku: 'SH-RED', price: 1999, stock: 5, options: { color: 'red' } },
        ],
      })
    ).id;
  });
});

afterEach(cleanup);
afterAll(() => admin.drop());

/** Stands for the app's own place for files. */
const uploadFile = async (file: File) => {
  if (file.type === 'image/svg+xml') {
    throw new Error('No SVG.');
  }

  return `/uploads/${file.name}`;
};

function open(path: string): void {
  window.history.replaceState(null, '', `/admin${path}`);
  render(
    <Admin
      pages={shop.pages}
      apiUrl={admin.apiUrl}
      basePath="/admin"
      uploadFile={uploadFile}
    />,
  );
}

const type = (label: string | HTMLElement, value: string) =>
  fireEvent.change(
    typeof label === 'string' ? screen.getByLabelText(label) : label,
    { target: { value } },
  );
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const isDisabled = (name: string) =>
  (screen.getByRole('button', { name }) as HTMLButtonElement).disabled;

function addSharedOptions(...names: string[]): void {
  press(/^Add shared option$/i);
  expect(isDisabled('Confirm')).toBe(true);

  for (const name of names) {
    fireEvent.click(screen.getByRole('checkbox', { name }));
  }

  press('Confirm');
}

/** In the side panel's view that's open. */
const typeInView = (view: string, label: string, value: string) =>
  type(
    within(screen.getByRole('group', { name: view })).getByLabelText(label),
    value,
  );

function addOwnOption(name: string, values: string): void {
  press(/^Add custom option$/i);
  typeInView('New custom option', 'Name', name);
  typeInView('New custom option', 'Value 1', values);
  press('Confirm');
}

const valueOf = (label: string) =>
  (screen.getByLabelText(label) as HTMLInputElement).value;

it('creates a product with a shared option, and goes to it', async () => {
  open('/products');
  fireEvent.click(await screen.findByRole('button', { name: 'Add product' }));

  await screen.findByLabelText('Name');
  type('Name', 'Café Mug');
  type('Price', '12,5');
  addSharedOptions('Color');

  // The variant there was is the first one
  expect(valueOf('Price of Red')).toBe('12.50');
  press('Create Blue');
  type('SKU of Blue', 'SH-RED');
  press('Create');

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Another variant has this SKU.',
  );

  type('SKU of Blue', 'MUG');
  press('Create');

  expect(await screen.findByRole('heading', { name: 'Café Mug' })).toBeTruthy();
  expect((screen.getByLabelText('Slug') as HTMLInputElement).value).toBe(
    'cafe-mug',
  );
  expect(rows()).toEqual(['Red', 'Blue']);
  expect(screen.getByText(/^CAFE-MUG-RED/)).toBeTruthy();
});

it('creates a product without options', async () => {
  open('/products/new');
  await screen.findByLabelText('Name');

  expect(screen.queryByRole('heading', { name: 'Variants' })).toBeNull();

  type('Name', 'Poster');

  // Its price is in the side panel, which may show something else
  press('Options');
  press('Create');

  expect(screen.getByRole('alert').textContent).toBe('Enter a price.');
  expect(
    screen
      .getByRole('button', { name: 'Details' })
      .getAttribute('aria-current'),
  ).toBe('true');

  type('Price', '5');
  fireEvent.click(screen.getByRole('switch', { name: 'Enabled' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Available' }));
  type('Stock', '3');
  press('Create');

  expect(await screen.findByRole('heading', { name: 'Poster' })).toBeTruthy();
  expect(rows()).toEqual(['Poster']);
  expect(screen.getByText('POSTER · 3 in stock')).toBeTruthy();

  const { products } = await admin.tradk.run(() =>
    admin.tradk.actions.listProducts(),
  );

  expect(products.find(({ slug }) => slug === 'poster')).toMatchObject({
    active: false,
    variants: [{ unavailable: true }],
  });
});

it('changes the variants of one option in a list, until there is another option', async () => {
  open('/products/new');
  await screen.findByLabelText('Name');
  type('Name', 'Cap');
  type('Price', '9');
  press(/^Add custom option$/i);
  press('Confirm');

  expect(screen.getByRole('alert').textContent).toMatch('It needs a name');

  press('Back');
  addOwnOption('Size', 'S, M, L');

  press('Create M');
  press('Create L');
  type('Price of M', '10');
  press('Remove variant S');

  expect(screen.getByRole('button', { name: 'Create S' })).toBeTruthy();

  press('Select Size');
  type('Stock', '4');

  expect([valueOf('Stock of M'), valueOf('Stock of L')]).toEqual(['4', '4']);

  // Theirs differ, so there's no number to remove
  type('Stock of M', '5');
  press("Don't track: Stock");
  expect([valueOf('Stock of M'), valueOf('Stock of L')]).toEqual(['', '']);
  expect(screen.queryByRole('button', { name: /^Don't track/ })).toBeNull();

  fireEvent.click(screen.getByRole('switch', { name: 'Available' }));

  expect(screen.getAllByText('unavailable')).toHaveLength(2);

  addOwnOption('Fit', 'Slim, Regular');

  expect(screen.queryByLabelText('Price of M')).toBeNull();

  // The last option's values are the columns, until another is chosen
  expect(screen.getByRole('columnheader', { name: 'Size' })).toBeTruthy();
  press('Columns');

  const isChosen = (name: string) =>
    screen.getByRole('radio', { name }).getAttribute('aria-checked');

  expect([isChosen('Size'), isChosen('Fit')]).toEqual(['false', 'true']);

  fireEvent.click(screen.getByRole('radio', { name: 'Size' }));

  expect(screen.getByRole('columnheader', { name: 'Size' })).toBeTruthy();
  press('Confirm');

  expect(screen.queryByRole('columnheader', { name: 'Size' })).toBeNull();
  expect(screen.getByRole('columnheader', { name: 'Fit' })).toBeTruthy();

  press('M / Slim');

  expect([valueOf('Price'), valueOf('SKU')]).toEqual(['10.00', 'CAP-M-SLIM']);

  // The order of the options is the order in titles and suggested SKUs
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move Fit, 2 of 2' }), {
    key: 'ArrowUp',
  });

  expect(screen.getByRole('button', { name: 'Move Fit, 1 of 2' })).toBeTruthy();
  expect(valueOf('SKU')).toBe('CAP-SLIM-M');
});

it('only has the rows that are used if there are many, and adds others', async () => {
  open('/products/new');
  await screen.findByLabelText('Name');
  addOwnOption('Number', '1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13');

  const addRows = (...names: string[]) => {
    press('Add rows');
    expect(isDisabled('Confirm')).toBe(true);

    for (const name of names) {
      fireEvent.click(screen.getByRole('checkbox', { name }));
    }

    press('Confirm');
  };
  const rowNames = () =>
    screen.getAllByRole('rowheader').map(({ textContent }) => textContent);

  // The variant there was can't be added again
  addRows('1', '3', '2');
  expect(rowNames()).toEqual(['1', '2', '3']);
  expect(screen.getByLabelText('Price of 3')).toBeTruthy();

  addOwnOption('Fit', 'Slim, Regular');
  addRows('13');
  expect(rowNames()).toEqual(['1', '2', '3', '13']);
  expect(screen.getByRole('button', { name: 'Create 13 / Slim' })).toBeTruthy();
});

it('has groups of rows that open instead of the tables where there is little room', async () => {
  const width = vi
    .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
    .mockReturnValue(360);

  try {
    open('/products/new');
    await screen.findByLabelText('Name');
    type('Price', '9');

    addOwnOption('Size', 'S, M');
    press('Create M');
    type('Stock', '0');
    press('Done');

    expect(screen.queryByRole('table')).toBeNull();
    expect(
      screen.getByRole('button', { name: /^M.*9\.00.*sold out/ }),
    ).toBeTruthy();

    addOwnOption('Fit', 'Slim, Regular');
    addOwnOption('Color', 'Red, Blue');

    expect(screen.queryByRole('table')).toBeNull();

    const regular = () =>
      within(screen.getByRole('region', { name: 'S' })).getByRole('button', {
        name: /^Regular/,
      });

    expect(screen.getByRole('region', { name: 'M' })).toBeTruthy();
    expect(regular().textContent).toBe('Regular0 of 2');
    expect(regular().getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(regular());
    press('Create S / Regular / Blue');
    press('Done');
    press('Create S / Regular / Red');
    press('Done');
    press('Edit all 2');
    type('Price', '12');

    expect(regular().textContent).toBe('Regular2 of 2');
    expect(screen.getAllByText('12.00')).toHaveLength(2);
  } finally {
    width.mockRestore();
  }
});

it('creates a product with options of its own', async () => {
  open('/products/new');
  await screen.findByLabelText('Name');
  type('Name', 'Ring');
  type('Price', '99');

  // A copy of the shared one, with another value
  addSharedOptions('Color');
  press('Color');
  press(/^Customize/);
  press('Add value');
  typeInView('Customize', 'Value 3', 'Gold');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move Gold, 3 of 3' }), {
    key: 'ArrowUp',
  });
  press('Confirm');

  addOwnOption('Size', '16, 17');

  // Red / 16 is there: a row of the others, and one of them away
  press('Create Gold / 16');
  press('Create Gold / 17');
  press('Select Gold');

  expect(document.activeElement).toBe(screen.getByLabelText('Price'));

  type('Price', '120');
  press('Red / 16');
  press('Remove');
  press('Create');

  expect(await screen.findByRole('heading', { name: 'Ring' })).toBeTruthy();
  expect(rows()).toEqual(['Gold / 16', 'Gold / 17']);
  expect(screen.getAllByText('120.00')).toHaveLength(2);

  const { options } = await admin.tradk.run(async () => {
    const { products } = await admin.tradk.actions.listProducts();
    const ring = products.find(({ slug }) => slug === 'ring')!;

    return admin.tradk.actions.getProduct(ring.id);
  });

  expect(
    options.map(({ option }) => [option.code, option.productId !== null]),
  ).toEqual([
    ['color', true],
    ['size', true],
  ]);
  expect(options[0]!.option.values.map(({ code }) => code)).toEqual([
    'red',
    'gold',
    'blue',
  ]);
});

it("makes a new product's slug from its name, until another is typed", async () => {
  open('/products/new');
  await screen.findByLabelText('Name');
  type('Name', 'Tea cup');
  expect(valueOf('Slug')).toBe('tea-cup');

  press('Unlock slug');
  type('Slug', 'cup');
  press('Lock slug');
  type('Name', 'Big tea cup');
  expect(valueOf('Slug')).toBe('cup');

  press('Unlock slug');
  press('Regenerate slug from the name');
  expect(valueOf('Slug')).toBe('big-tea-cup');
});

it('changes a product', async () => {
  open(`/products/${shirtId}`);
  await screen.findByRole('heading', { name: 'Shirt' });
  expect((screen.getByLabelText('Slug') as HTMLInputElement).readOnly).toBe(
    true,
  );
  press('Unlock slug');
  type('Slug', 'cafe-mug');
  press('Save');

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Another product has this slug.',
  );

  type('Slug', 'shirt');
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

  const toggle = async () =>
    fireEvent.click(await screen.findByRole('switch', { name: 'Enabled' }));
  const isShown = (shown: boolean) =>
    waitFor(() =>
      expect(
        screen.getByRole('switch', { checked: shown }).ariaDisabled,
      ).not.toBe('true'),
    );

  await toggle();
  await isShown(false);

  await toggle();
  await isShown(true);
});

const addImages = (...names: string[]) =>
  fireEvent.change(screen.getByLabelText('Image files'), {
    target: {
      files: names.map(
        (name) =>
          new File([''], name, {
            type: name.endsWith('.svg') ? 'image/svg+xml' : 'image/png',
          }),
      ),
    },
  });

const imageButtons = () =>
  screen
    .getAllByRole('button', { name: /^Edit / })
    .map((element) => element.getAttribute('aria-label'));

const storedImages = async (slug: string) => {
  const product = await admin.db
    .query(admin.tradk.tables.Products)
    .where((t) => eq(t.slug, slug))
    .with({ images: true })
    .first();

  return product!.images.map(({ url, alt }) => ({ url, alt }));
};

it('creates a product with images and a formatted description', async () => {
  open('/products/new');
  await screen.findByRole('textbox', { name: 'Description' });
  type('Name', 'Vase');
  type('Price', '30');

  addImages('a.png', 'b.svg', 'c.png');
  expect((await screen.findByRole('alert')).textContent).toBe('No SVG.');
  expect(imageButtons()).toEqual(['Edit image 1', 'Edit image 2']);

  press('Edit image 2');
  const flyout = within(await screen.findByRole('dialog', { name: 'Image' }));

  type(flyout.getByLabelText('Description'), 'Side');
  fireEvent.click(flyout.getByRole('button', { name: 'Confirm' }));

  fireEvent.keyDown(screen.getByRole('button', { name: /^Move Side/ }), {
    key: 'ArrowUp',
  });
  press('Create');
  await screen.findByRole('heading', { name: 'Vase' });

  expect(await storedImages('vase')).toEqual([
    { url: '/uploads/c.png', alt: 'Side' },
    { url: '/uploads/a.png', alt: null },
  ]);
});

it("changes a product's images at once", async () => {
  open(`/products/${shirtId}`);
  await screen.findByRole('region', { name: 'Images' });

  addImages('1.png', '2.png');
  await screen.findByRole('button', { name: 'Edit image 2' });

  fireEvent.keyDown(screen.getByRole('button', { name: /^Move image 2/ }), {
    key: 'ArrowUp',
  });
  await waitFor(async () =>
    expect((await storedImages('shirt')).map(({ url }) => url)).toEqual([
      '/uploads/2.png',
      '/uploads/1.png',
    ]),
  );

  press('Edit image 1');
  press('Remove');
  fireEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name: 'Remove',
    }),
  );

  await waitFor(async () =>
    expect(await storedImages('shirt')).toEqual([
      { url: '/uploads/1.png', alt: null },
    ]),
  );
});

it('filters the list in the side panel', async () => {
  await admin.tradk.run(async () => {
    const { createProduct } = admin.tradk.actions;

    await createProduct({
      name: 'Filter lamp',
      slug: 'filter-lamp',
      variants: [{ sku: 'LAMP', price: 100, stock: 0 }],
    });
    await createProduct({
      name: 'Filter draft',
      slug: 'filter-draft',
      active: false,
      variants: [{ sku: 'DRAFT', price: 100 }],
    });
  });

  const link = (name: string) => screen.findByRole('link', { name });
  const isGone = (name: string) =>
    waitFor(() => expect(screen.queryByRole('link', { name })).toBeNull());
  const toggle = (name: string) =>
    fireEvent.click(screen.getByRole('switch', { name }));

  open('/products?search=filter');
  await link('Filter lamp');
  await link('Filter draft');

  toggle('Sold out');
  await isGone('Filter draft');
  await link('Filter lamp');
  expect(window.location.search).toBe('?search=filter&soldOut=true');

  toggle('Disabled');
  expect(await screen.findByText('No product matches.')).toBeTruthy();

  toggle('Sold out');
  await link('Filter draft');
  await isGone('Filter lamp');

  // It's emptied too, and doesn't search again
  press('Clear filters');
  await link('Filter lamp');
  expect(valueOf('Search')).toBe('');
  type('Search', 'lamp');
  await isGone('Filter draft');
  expect(window.location.search).toBe('?search=lamp');
});
