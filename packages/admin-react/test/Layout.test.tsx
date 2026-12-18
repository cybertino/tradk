// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import {
  Admin,
  baseSlots,
  defineComponents,
  definePage,
  Link,
  PageTitle,
  SidePanelGroup,
} from '../src/index.js';
import { SidebarTrigger } from '../src/primitives.js';

const WIDE = window.innerWidth;

afterEach(() => {
  cleanup();
  window.innerWidth = WIDE;
});

const pages = {
  orders: definePage({
    path: '/orders',
    nav: { section: 'Sales', title: 'Orders' },
    component: () => (
      <>
        <PageTitle>All orders</PageTitle>
        <Link to="/orders/1">The first one</Link>
      </>
    ),
  }),

  order: definePage({
    path: '/orders/:id',
    component: () => (
      <>
        <PageTitle>Order #1</PageTitle>
        <SidePanelGroup title="Status">Open</SidePanelGroup>
      </>
    ),
  }),
};

/** The layout has no button for the menu, so the app brings one. */
const components = defineComponents(baseSlots, {
  HeaderActions: () => <SidebarTrigger />,
});

function open(path: string): void {
  window.history.replaceState(null, '', path);
  render(
    <Admin
      title="Ann's shop"
      pages={pages}
      components={components}
      apiUrl="/api"
    />,
  );
}

const breadcrumbs = () =>
  screen.getByRole('navigation', { name: 'Breadcrumb' });
const steps = () =>
  within(breadcrumbs())
    .getAllByRole('listitem')
    .map((step) => step.textContent);
const menuButton = () =>
  screen.getByRole('button', { name: 'Toggle the menu' });

it("shows the shop's name", () => {
  open('/orders');

  expect(screen.getByText("Ann's shop")).toBeTruthy();
});

it("shows where the page is, with a link to the menu's page it's under", () => {
  open('/orders');

  const header = screen.getByRole('banner');

  expect(within(header).getByRole('heading').textContent).toBe('All orders');
  expect(steps()).toEqual(['Sales', 'Orders']);

  fireEvent.click(screen.getByRole('link', { name: 'The first one' }));

  expect(steps()).toEqual(['Sales', 'Orders', 'Order #1']);

  fireEvent.click(within(breadcrumbs()).getByRole('link', { name: 'Orders' }));

  expect(screen.getByRole('heading', { name: 'All orders' })).toBeTruthy();
});

it('folds the menu away, and back', () => {
  open('/orders');

  expect(menuButton().getAttribute('aria-expanded')).toBe('true');

  fireEvent.click(menuButton());

  expect(menuButton().getAttribute('aria-expanded')).toBe('false');
});

it('opens the menu over the page on a narrow screen, until going to another page', async () => {
  window.innerWidth = 500;
  open('/orders/1');

  expect(screen.queryByRole('navigation', { name: 'Menu' })).toBeNull();

  fireEvent.click(menuButton());

  const menu = await screen.findByRole('dialog', { name: 'Menu' });

  fireEvent.click(within(menu).getByRole('link', { name: 'Orders' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('heading', { name: 'All orders' })).toBeTruthy();
});

it("shows a page's groups in the panel, which a page without any doesn't have", async () => {
  open('/orders/1');

  const panel = screen.getByRole('complementary', { name: 'Details' });

  expect(within(panel).getByRole('region', { name: 'Status' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Close the details' }));

  expect(screen.getByRole('button', { name: 'Show the details' })).toBeTruthy();

  fireEvent.click(within(breadcrumbs()).getByRole('link', { name: 'Orders' }));

  expect(screen.queryByRole('region', { name: 'Status' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Show the details' })).toBeNull();
});
