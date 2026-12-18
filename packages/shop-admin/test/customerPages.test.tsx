// @vitest-environment jsdom
import { Admin, baseSlots, defineComponents } from '@tradk/admin-react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';

import { createTestAdmin, routes } from './helpers/testAdmin.js';
import { createShopAdmin } from '../src/react.js';

const admin = await createTestAdmin();
const shop = createShopAdmin(routes);

const loadVisits = vi.fn(async (ids: string[]) => ids.length);

/** As an app would: a card with other props, and the plugin's field in the form. */
const components = defineComponents(
  { ...baseSlots, ...shop.slots },
  {
    CustomerCard: {
      component: ({ name, points }: { name: string; points: number }) => (
        <p>
          {name}: {points} points
        </p>
      ),

      getBatchProps: async (cards) => {
        await loadVisits(cards.map(({ customer }) => customer.id));

        return ({ customer }) => ({
          name: customer.name ?? '',
          points: customer.loyalty.points,
        });
      },
    },

    CustomerFormSection: ({ customer, changes, onChange }) => (
      <input
        aria-label="Points"
        value={changes.loyalty?.points ?? customer.loyalty.points}
        onChange={(event) =>
          onChange({
            ...changes,
            loyalty: { points: Number(event.target.value) },
          })
        }
      />
    ),
  },
);

let id: string;

beforeAll(async () => {
  await admin.tradk.run(async () => {
    ({ id } = await admin.tradk.actions.createCustomer({
      name: 'Ada',
      email: 'ada@example.com',
    }));

    for (let i = 1; i <= 21; i++) {
      await admin.tradk.actions.createCustomer({
        name: `Bob ${i}`,
        email: `bob${i}@example.com`,
      });
    }
  });
});

beforeEach(() => void loadVisits.mockClear());
afterEach(cleanup);
afterAll(() => admin.drop());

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

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('lists customers with the replaced card, whose data is loaded in one call', async () => {
  open('/customers');

  expect(await screen.findByText('Bob 21: 0 points')).toBeTruthy();
  expect(loadVisits).toHaveBeenCalledTimes(1);
  expect(loadVisits.mock.calls[0]![0]).toHaveLength(20);
  expect(
    screen
      .getByRole('link', { name: 'Customers' })
      .getAttribute('aria-current'),
  ).toBe('page');
});

it('goes to the next page and back', async () => {
  open('/customers');
  fireEvent.click(await screen.findByRole('button', { name: 'Next' }));

  expect(await screen.findByText('Ada: 0 points')).toBeTruthy();
  expect(window.location.search).toBe('?page=2');

  fireEvent.click(screen.getByRole('button', { name: 'Previous' }));

  expect(await screen.findByText('Bob 21: 0 points')).toBeTruthy();
});

it('searches while typing', async () => {
  open('/customers');
  await screen.findByText('Bob 21: 0 points');
  type('Search', 'ada');

  expect(await screen.findByText('Ada: 0 points')).toBeTruthy();
  await waitFor(() =>
    expect(screen.queryByText('Bob 21: 0 points')).toBeNull(),
  );
  expect(window.location.search).toBe('?search=ada');
});

it("saves a customer with the plugin's field", async () => {
  open(`/customers/${id}`);
  await screen.findByRole('heading', { name: 'Ada' });
  type('Name', 'Ada L.');
  type('Points', '7');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByRole('heading', { name: 'Ada L.' })).toBeTruthy();
  expect((screen.getByLabelText('Points') as HTMLInputElement).value).toBe('7');
});

it('has buttons in the header only while there are changes', async () => {
  open(`/customers/${id}`);
  await screen.findByRole('heading', { name: /Ada/ });

  const header = within(screen.getByRole('banner'));
  const name = screen.getByLabelText('Name') as HTMLInputElement;
  const { value } = name;

  expect(header.queryByRole('button', { name: 'Save' })).toBeNull();

  type('Name', 'Someone else');

  expect(header.getByRole('button', { name: 'Save' })).toBeTruthy();

  fireEvent.click(header.getByRole('button', { name: 'Discard' }));

  expect(name.value).toBe(value);
  expect(header.queryByRole('button', { name: 'Save' })).toBeNull();
});

it('shows at the field that an email is taken', async () => {
  open(`/customers/${id}`);
  await screen.findByRole('heading', { name: /Ada/ });
  type('Email', 'bob1@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect((await screen.findByRole('alert')).textContent).toBe(
    'Another customer has this email.',
  );
});
