// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Admin, definePage, Link } from '../src/index.js';

afterEach(cleanup);

const pages = {
  products: definePage({
    path: '/products',
    nav: { section: 'Catalog', title: 'Products' },
    component: () => <Link to="/orders">See its orders</Link>,
  }),

  orders: definePage({
    path: '/orders',
    nav: { section: 'Sales', title: 'Orders' },
    component: () => <p>No orders</p>,
  }),

  customers: definePage({
    path: '/customers',
    nav: { section: 'Customers', title: 'Customers' },
    component: () => <p>No customers</p>,
  }),
};

function open(path: string): void {
  window.history.replaceState(null, '', path);
  render(<Admin pages={pages} apiUrl="/api" />);
}

const isOpen = (section: string) =>
  screen.getByRole('button', { name: section }).getAttribute('aria-expanded');

it("opens the current page's section only", () => {
  open('/products');

  expect(isOpen('Catalog')).toBe('true');
  expect(isOpen('Sales')).toBe('false');
  expect(screen.getByRole('link', { name: 'Products' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Orders' })).toBeNull();
});

it('opens and closes a section, whatever the others are', () => {
  open('/products');
  fireEvent.click(screen.getByRole('button', { name: 'Sales' }));

  expect(isOpen('Catalog')).toBe('true');
  expect(isOpen('Sales')).toBe('true');

  fireEvent.click(screen.getByRole('button', { name: 'Catalog' }));

  expect(isOpen('Catalog')).toBe('false');
  expect(isOpen('Sales')).toBe('true');
});

it('opens the section of the page a link goes to', async () => {
  open('/products');
  fireEvent.click(screen.getByRole('link', { name: 'See its orders' }));

  expect(await screen.findByText('No orders')).toBeTruthy();
  expect(isOpen('Catalog')).toBe('true');
  expect(isOpen('Sales')).toBe('true');
  expect(
    screen.getByRole('link', { name: 'Orders' }).getAttribute('aria-current'),
  ).toBe('page');
});

it('shows a section of one page with its name as a link to it', () => {
  open('/customers');

  const link = screen.getByRole('link', { name: 'Customers' });

  expect(link.getAttribute('aria-current')).toBe('page');
  expect(screen.queryByRole('button', { name: 'Customers' })).toBeNull();
});
