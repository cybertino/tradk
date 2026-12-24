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

  const url = `/uploads/${file.name}`;
  const { id } = await admin.tradk.run(() =>
    admin.tradk.actions.createAsset({ url }),
  );

  return { id, url };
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
  expect([valueOf('SKU of Red'), valueOf('SKU of Blue')]).toEqual([
    'CAFE-MUG-RED',
    'MUG',
  ]);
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
  expect(['SKU', 'Price', 'Stock'].map(valueOf)).toEqual([
    'POSTER',
    '5.00',
    '3',
  ]);
  expect(screen.queryByRole('heading', { name: 'Variants' })).toBeNull();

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

  // Each row has its own too
  fireEvent.click(screen.getByRole('switch', { name: 'M available' }));
  expect(screen.getAllByText('unavailable')).toHaveLength(1);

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
  expect(screen.getByRole('button', { name: 'Create Red / 16' })).toBeTruthy();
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

const skusOf = async (id: string) =>
  (
    await admin.tradk.run(() => admin.tradk.actions.getProduct(id))
  ).variants.map(({ sku }) => sku);

const variantOf = (sku: string) =>
  admin.db
    .query(admin.tradk.tables.ProductVariants)
    .where((t) => eq(t.sku, sku))
    .first();

const isSaved = () =>
  waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull(),
  );

it('adds, changes and removes variants with one button', async () => {
  open(`/products/${shirtId}`);
  fireEvent.click(await screen.findByRole('button', { name: 'Create Blue' }));

  // As suggested, with the price of the other one
  expect(valueOf('SKU of Blue')).toBe('SHIRT-BLUE');
  expect(valueOf('Price of Blue')).toBe('19.99');
  type('SKU of Blue', 'SH-RED');
  type('Price of Red', '21');
  press('Save');

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Another variant has this SKU.',
  );

  // The other one is saved already
  expect(await variantOf('SH-RED')).toMatchObject({ price: 2100, stock: 5 });

  type('SKU of Blue', 'SH-BLUE');
  type('Price of Blue', '');
  expect(isDisabled('Save')).toBe(true);
  type('Price of Blue', '20');
  press('Save');
  await isSaved();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(await skusOf(shirtId)).toEqual(['SH-RED', 'SH-BLUE']);

  // One that was removed comes back as it was
  press('Remove variant Blue');
  press('Create Blue');
  expect(valueOf('SKU of Blue')).toBe('SH-BLUE');
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

  press('Remove variant Blue');
  press('Discard');
  expect(valueOf('SKU of Blue')).toBe('SH-BLUE');

  press('Remove variant Blue');
  press('Save');
  await isSaved();
  expect(await skusOf(shirtId)).toEqual(['SH-RED']);
});

it("doesn't save over variants that were added in the meantime", async () => {
  const { actions } = admin.tradk;

  open(`/products/${shirtId}`);
  fireEvent.click(await screen.findByRole('button', { name: 'Create Blue' }));

  const blueId = await admin.tradk.run(async () => {
    const { options } = await actions.getProduct(shirtId);
    const blue = options[0]!.option.values.find(({ code }) => code === 'blue')!;

    const { id } = await actions.createProductVariant({
      productId: shirtId,
      sku: 'SH-OTHER',
      price: 2000,
      optionValueIds: [blue.id],
    });

    return id;
  });

  press('Save');
  expect((await screen.findByRole('alert')).textContent).toMatch(
    /have changed in the meantime/,
  );
  expect(await skusOf(shirtId)).toEqual(['SH-RED', 'SH-OTHER']);

  await admin.tradk.run(() => actions.deleteProductVariant(blueId));
});

it('shows a hidden variant again', async () => {
  const { actions } = admin.tradk;
  const { id } = (await variantOf('SH-RED'))!;

  await admin.tradk.run(() =>
    actions.updateProductVariant({ id, active: false }),
  );
  open(`/products/${shirtId}`);
  await screen.findByText('hidden');
  press('Select Red');
  fireEvent.click(screen.getByRole('switch', { name: 'Shown in the shop' }));
  press('Save');
  await isSaved();

  expect(await variantOf('SH-RED')).toMatchObject({ active: true });
  expect(
    screen.queryByRole('switch', { name: 'Shown in the shop' }),
  ).toBeNull();
});

it('only saves what was changed in a variant, so stock sold meanwhile stays sold', async () => {
  open(`/products/${shirtId}`);
  await screen.findByLabelText('Price of Red');
  type('Price of Red', '24.50');

  const { id } = (await variantOf('SH-RED'))!;

  await admin.tradk.run(() =>
    admin.tradk.actions.updateProductVariant({ id, stock: 3 }),
  );
  press('Save');
  await isSaved();

  expect(await variantOf('SH-RED')).toMatchObject({ price: 2450, stock: 3 });
  expect(valueOf('Stock of Red')).toBe('3');
});

it('changes the only variant of a product in the side panel', async () => {
  const { products } = await admin.tradk.run(() =>
    admin.tradk.actions.listProducts({ search: 'poster' }),
  );

  open(`/products/${products[0]!.id}`);
  await screen.findByLabelText('Price');
  type('Price', '');
  expect(screen.getByRole('alert').textContent).toBe('Enter a price.');
  expect(isDisabled('Save')).toBe(true);
  expect(
    screen.queryByRole('switch', { name: 'Shown in the shop' }),
  ).toBeNull();

  type('Price', '7');
  fireEvent.click(screen.getByRole('switch', { name: 'Enabled' }));
  press('Save');
  await isSaved();

  expect(await variantOf('POSTER')).toMatchObject({ price: 700, stock: 3 });
  expect(
    screen
      .getByRole('switch', { name: 'Enabled' })
      .getAttribute('aria-checked'),
  ).toBe('true');
});

it('changes the options of a product, as of a new one', async () => {
  const id = await admin.tradk.run(async () => {
    const { id: productId } = await admin.tradk.actions.createProduct({
      name: 'Belt',
      slug: 'belt',
      variants: [{ sku: 'BELT', price: 1500, stock: 2 }],
    });

    return productId;
  });

  const optionsOf = async () =>
    (
      await admin.tradk.run(() => admin.tradk.actions.getProduct(id))
    ).options.map(({ option }) => [
      option.name,
      option.values.map(({ name }) => name).join(),
    ]);

  open(`/products/${id}`);
  await screen.findByLabelText('Price');

  // The variant there was is the first one
  addOwnOption('Size', 'S, M');
  expect([valueOf('SKU of S'), valueOf('Stock of S')]).toEqual(['BELT', '2']);
  press('Create M');
  press('Save');
  await isSaved();
  expect(await optionsOf()).toEqual([['Size', 'S,M']]);
  expect(await skusOf(id)).toEqual(['BELT', 'BELT-M']);

  // Its own option can be changed, next to a shared one
  press('Size');
  typeInView('Size', 'Value 1', 'Small');
  press('Confirm');
  await waitFor(() => addSharedOptions('Color'));
  press('Save');
  await isSaved();
  expect(await optionsOf()).toEqual([
    ['Size', 'Small,M'],
    ['Color', 'Red,Blue'],
  ]);
  expect(screen.getByRole('button', { name: 'Small / Red' })).toBeTruthy();

  // Both would be red, so only the first one stays
  press('Remove option Size');
  press('Save');
  await isSaved();
  expect(await optionsOf()).toEqual([['Color', 'Red,Blue']]);
  expect(await skusOf(id)).toEqual(['BELT']);
  expect(await variantOf('BELT')).toMatchObject({ price: 1500, stock: 2 });
});

it('describes a new product and one that exists by facets', async () => {
  const { actions } = admin.tradk;

  const { id: facetId } = await admin.tradk.run(() =>
    actions.createFacet({
      name: 'Material',
      code: 'material',
      values: [
        { name: 'Cotton', code: 'cotton' },
        { name: 'Wool', code: 'wool' },
      ],
    }),
  );
  const check = (name: string) =>
    fireEvent.click(screen.getByRole('checkbox', { name }));
  const addValue = (name: string) => {
    press('Add value');
    type('New value', name);
    fireEvent.blur(screen.getByLabelText('New value'));
  };
  const valuesOfFacet = async () =>
    (await admin.tradk.run(() => actions.getFacet(facetId))).values.map(
      ({ name, productCount }) => `${name} ${productCount}`,
    );

  open('/products/new');
  type(await screen.findByLabelText('Name'), 'Scarf');
  type('Price', '20');
  fireEvent.click(await screen.findByRole('button', { name: 'Material' }));
  check('Cotton');

  // One that's there already is only checked
  addValue('wool, Silk');
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(3);

  addValue('!!!');
  expect(screen.getByRole('alert').textContent).toMatch(/needs a name/);
  type('New value', '');
  fireEvent.blur(screen.getByLabelText('New value'));

  // Nothing is added to the facet yet
  expect(await valuesOfFacet()).toEqual(['Cotton 0', 'Wool 0']);

  press('Create');
  expect(await screen.findByRole('heading', { name: 'Scarf' })).toBeTruthy();
  expect(await valuesOfFacet()).toEqual(['Cotton 1', 'Wool 1', 'Silk 1']);

  fireEvent.click(
    await screen.findByRole('button', { name: /^Material.*Silk$/ }),
  );
  check('Cotton');
  check('Silk');
  press('Save');
  await isSaved();
  expect(await valuesOfFacet()).toEqual(['Cotton 0', 'Wool 1', 'Silk 0']);

  check('Cotton');
  press('Discard');
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(1);
});

it('asks before the changes of a product are lost', async () => {
  open(`/products/${shirtId}`);
  await screen.findByLabelText('Price of Red');
  type('Price of Red', '1');
  fireEvent.click(screen.getByRole('link', { name: 'Facets' }));

  expect(await screen.findByText('Discard your changes?')).toBeTruthy();
  press('Keep editing');
  expect(window.location.pathname).toBe(`/admin/products/${shirtId}`);
});

it('deletes a product after asking, and goes to the list', async () => {
  open('/products?search=mug');
  fireEvent.click(await screen.findByRole('link', { name: 'Café Mug' }));
  await screen.findByRole('heading', { name: 'Café Mug' });
  press('Delete');
  press('Delete with its variants');

  expect(await screen.findByText('T-shirt')).toBeTruthy();
  expect(window.location.pathname).toBe('/admin/products');
  expect(screen.queryByText('Café Mug')).toBeNull();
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
    .with({ images: { with: { asset: true } } })
    .first();

  return product!.images.map(({ asset, alt }) => ({ url: asset.key, alt }));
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
  expect(tagsOf('Filter lamp')).toEqual(['Enabled', '1 variant']);
  expect(tagsOf('Filter draft')).toEqual(['Disabled', '1 variant']);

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

it('filters the list by facets', async () => {
  await admin.tradk.run(async () => {
    const { createFacet, createProduct } = admin.tradk.actions;

    for (const name of ['Season', 'Origin']) {
      const code = name.toLowerCase();
      const values = [`${name} A`, `${name} B`].map((value) => ({
        code: value.slice(-1).toLowerCase(),
        name: value,
      }));
      const { id: facetId } = await createFacet({ code, name, values });

      for (const value of values) {
        await createProduct({
          name: `Tea ${value.name}`,
          slug: `tea-${code}-${value.code}`,
          facetValues: [{ facetId, ...value }],
          variants: [{ sku: `TEA-${code}-${value.code}`, price: 100 }],
        });
      }
    }
  });

  const names = () =>
    screen
      .queryAllByRole('link', { name: /^Tea/ })
      .map(({ textContent }) => textContent);
  const check = (name: string) =>
    fireEvent.click(screen.getByRole('checkbox', { name }));

  open('/products?search=tea');
  fireEvent.click(await screen.findByRole('button', { name: 'Season' }));
  check('Season A');
  await waitFor(() => expect(names()).toEqual(['Tea Season A']));
  check('Season B');
  await waitFor(() =>
    expect(names()).toEqual(['Tea Season B', 'Tea Season A']),
  );
  expect(new URLSearchParams(window.location.search).get('facets')).toBe(
    'season.a,season.b',
  );

  press('Back');
  press('Origin');
  check('Origin A');
  expect(await screen.findByText('No product matches.')).toBeTruthy();

  // Only this facet's
  press('Clear');
  await waitFor(() => expect(names()).toHaveLength(2));
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();

  press('Clear filters');
  await waitFor(() => expect(names()).toHaveLength(4));
});

it('shows the lowest price of a product above the highest', async () => {
  await admin.tradk.run(async () => {
    const { createProductOption, createProduct } = admin.tradk.actions;
    const { id: optionId } = await createProductOption({
      code: 'width',
      name: 'Width',
      values: [
        { code: 'narrow', name: 'Narrow' },
        { code: 'wide', name: 'Wide' },
      ],
    });

    await createProduct({
      name: 'Range rug',
      slug: 'range-rug',
      options: [{ optionId }],
      variants: [
        { sku: 'RUG-W', price: 2500, options: { width: 'wide' } },
        { sku: 'RUG-N', price: 1000, options: { width: 'narrow' } },
      ],
    });
  });

  open('/products?search=range');

  const row = (await screen.findByRole('link', { name: 'Range rug' })).closest(
    '[data-slot="item"]',
  )!;

  expect(
    [...row.querySelectorAll('dt, dd')].map(({ textContent }) => textContent),
  ).toEqual(['min', '10.00', 'max', '25.00']);
});

it('shows as many products as before on the way back to the list', async () => {
  await admin.tradk.run(async () => {
    for (let number = 1; number <= 21; number++) {
      await admin.tradk.actions.createProduct({
        name: `Many ${number}`,
        slug: `many-${number}`,
        variants: [{ sku: `MANY-${number}`, price: 100 }],
      });
    }
  });

  open('/products?search=many');
  fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));
  fireEvent.click(await screen.findByRole('link', { name: 'Many 1' }));
  fireEvent.click(
    await screen.findByRole('link', { name: 'Back to Products' }),
  );

  expect(await screen.findByRole('link', { name: 'Many 1' })).toBeTruthy();
  expect(screen.getAllByRole('link', { name: /^Many/ })).toHaveLength(21);
  expect(window.location.search).toBe('?search=many');
});

/** Those under a product's name in the list. */
function tagsOf(name: string) {
  const row = screen.getByRole('link', { name }).closest('[data-slot="item"]');

  return [...row!.querySelectorAll('[data-slot="badge"]')].map(
    ({ textContent }) => textContent,
  );
}
