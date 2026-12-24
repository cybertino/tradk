// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';

import {
  Admin,
  baseSlots,
  defineComponents,
  definePage,
  Link,
  PageTitle,
  SidePanelFlyout,
  SidePanelGroup,
  SidePanelSubView,
  SidePanelView,
  TextInput,
  useViewAlert,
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
        <Link to="/customers/1">Its customer</Link>
      </>
    ),
  }),

  customer: definePage({
    path: '/customers/:id',
    component: () => (
      <>
        <PageTitle>Ann</PageTitle>
        <SidePanelView title="Loyalty" icon={null}>
          <SidePanelGroup title="Points">7</SidePanelGroup>
        </SidePanelView>
        <SidePanelGroup title="Contact">ann@example.com</SidePanelGroup>
        <Link to="/orders/1">Their order</Link>
      </>
    ),
  }),
};

/** The email is about an order, which its path doesn't say. */
const pagesWithEmail = {
  ...pages,
  email: definePage({
    path: '/emails/:id',
    parent: ({ query }) => query.from,
    component: () => <PageTitle>Thank you</PageTitle>,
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
      pages={pagesWithEmail}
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

it('has a link back to the list from a page under it, as the list was', () => {
  open('/orders?search=ann');

  expect(screen.queryByRole('link', { name: 'Back to Orders' })).toBeNull();

  fireEvent.click(screen.getByRole('link', { name: 'The first one' }));
  fireEvent.click(screen.getByRole('link', { name: 'Back to Orders' }));

  expect(screen.getByRole('heading', { name: 'All orders' })).toBeTruthy();
  expect(window.location.search).toBe('?search=ann');
});

it('has a page that says so under its parent, in the menu too', () => {
  open('/emails/1?from=/orders/1');

  // Its title isn't known yet
  expect(steps()).toEqual(['Sales', 'Orders', 'Thank you']);
  expect(
    within(screen.getByRole('navigation', { name: 'Menu' }))
      .getByRole('link', { name: 'Orders' })
      .getAttribute('aria-current'),
  ).toBe('page');

  fireEvent.click(screen.getByRole('link', { name: 'Back' }));

  expect(steps()).toEqual(['Sales', 'Orders', 'Order #1']);

  act(() => {
    window.history.pushState(null, '', '/emails/1?from=/orders/1');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  expect(steps()).toEqual(['Sales', 'Orders', 'Order #1', 'Thank you']);
  expect(screen.getByRole('link', { name: 'Back to Order #1' })).toBeTruthy();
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

  // On a narrow screen it's over the page, until it's closed or the page is left
  const trigger = screen.getByRole('button', { name: 'Show the details' });
  const isOpen = () => trigger.getAttribute('aria-expanded') === 'true';

  expect(isOpen()).toBe(false);

  fireEvent.click(trigger);
  expect(isOpen()).toBe(true);
  expect(document.activeElement).toBe(panel);

  fireEvent.click(screen.getByRole('button', { name: 'Close the details' }));
  expect(isOpen()).toBe(false);

  fireEvent.click(trigger);
  fireEvent.keyDown(within(panel).getByRole('region', { name: 'Status' }), {
    key: 'Escape',
  });
  expect(isOpen()).toBe(false);

  fireEvent.click(trigger);
  fireEvent.click(within(breadcrumbs()).getByRole('link', { name: 'Orders' }));

  expect(screen.queryByRole('region', { name: 'Status' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Show the details' })).toBeNull();

  fireEvent.click(screen.getByRole('link', { name: 'The first one' }));

  expect(
    screen
      .getByRole('button', { name: 'Show the details' })
      .getAttribute('aria-expanded'),
  ).toBe('false');
});

it("doesn't scroll the page from within the panel", () => {
  open('/orders/1');

  const panel = screen.getByRole('complementary', { name: 'Details' });
  const status = within(panel).getByRole('region', { name: 'Status' });
  // `false`: prevented
  const scroll = (deltaY: number) => fireEvent.wheel(status, { deltaY });

  expect(scroll(10)).toBe(false);

  const body = status.parentElement!;

  body.style.overflowY = 'auto';
  Object.defineProperties(body, {
    scrollHeight: { value: 300 },
    clientHeight: { value: 100 },
  });

  expect([scroll(10), scroll(-10)]).toEqual([true, false]);

  body.scrollTop = 200;
  expect([scroll(10), scroll(-10)]).toEqual([false, true]);
});

const viewButtons = () =>
  within(screen.getByRole('navigation', { name: 'Views' })).getAllByRole(
    'button',
  );
const shownView = () =>
  viewButtons().find((button) => button.getAttribute('aria-current') === 'true')
    ?.textContent;

it("switches to a page's own view in the panel, on every page that has it", () => {
  open('/customers/1');

  const panel = screen.getByRole('complementary', { name: 'Details' });
  const title = () =>
    within(panel).getByRole('heading', { level: 2 }).textContent;
  const isHidden = (text: string) =>
    within(panel).getByText(text).closest('.hidden') !== null;

  expect(viewButtons().map((button) => button.textContent)).toEqual([
    'Details',
    'Loyalty',
  ]);
  expect(shownView()).toBe('Details');
  expect([isHidden('ann@example.com'), isHidden('7')]).toEqual([false, true]);

  fireEvent.click(screen.getByRole('button', { name: 'Loyalty' }));

  expect(title()).toBe('Loyalty');
  expect([isHidden('ann@example.com'), isHidden('7')]).toEqual([true, false]);

  fireEvent.click(screen.getByRole('link', { name: 'Their order' }));

  expect(viewButtons()).toHaveLength(1);
  expect(shownView()).toBe('Details');

  fireEvent.click(screen.getByRole('link', { name: 'Its customer' }));

  expect(shownView()).toBe('Loyalty');
});

/** Has the alert until the button is clicked. */
function Debts() {
  const [paid, setPaid] = useState(false);

  useViewAlert(paid ? undefined : "The order isn't paid");

  return <button onClick={() => setPaid(true)}>Pay</button>;
}

it('has a dot on a view that needs attention, and on the button that opens the panel', () => {
  const order = definePage({
    path: '/orders/:id',
    component: () => (
      <>
        <SidePanelGroup title="Status">Open</SidePanelGroup>
        <SidePanelView title="Payments" icon={null}>
          <Debts />
        </SidePanelView>
      </>
    ),
  });

  window.history.replaceState(null, '', '/orders/1');
  render(<Admin pages={{ order }} apiUrl="/api" />);

  const marked = () =>
    screen
      .getAllByTitle("The order isn't paid")
      .filter((button) => button.querySelector('[data-slot=alert]'))
      .map((button) => button.textContent);

  expect(shownView()).toBe('Details');
  expect(marked()).toEqual(['Details', 'Payments']);
  expect(viewButtons()[0]!.title).toBe('');

  fireEvent.click(screen.getByText('Pay'));

  expect(screen.queryByTitle("The order isn't paid")).toBeNull();
});

/** A page with both: the option's values are in a sub-view, and its price in the flyout. */
function Product() {
  const [editing, setEditing] = useState(false);

  return (
    <>
      <SidePanelGroup title="Options">
        <SidePanelSubView title="Size" summary="S, M">
          <SidePanelGroup title="Values">
            <SidePanelSubView title="S">Small</SidePanelSubView>
          </SidePanelGroup>
        </SidePanelSubView>
      </SidePanelGroup>

      <button onClick={() => setEditing(true)}>Change the price</button>
      <SidePanelFlyout
        open={editing}
        title="Red / M"
        onClose={() => setEditing(false)}
      >
        <SidePanelGroup title="Price">
          <TextInput label="Price" value="5" onChange={() => {}} />
        </SidePanelGroup>
      </SidePanelFlyout>
    </>
  );
}

function openProduct(): void {
  window.history.replaceState(null, '', '/');
  render(
    <Admin
      pages={{ product: definePage({ path: '/', component: Product }) }}
      apiUrl="/api"
    />,
  );
}

const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));
const isCovered = (text: string) =>
  screen.getByText(text).closest('[inert]') !== null;

it('opens sub-views in the panel, one in the other, and goes back', () => {
  openProduct();
  press(/^Size/);

  const size = screen.getByRole('group', { name: 'Size' });

  expect(isCovered('Options')).toBe(true);
  expect(within(size).getByRole('region', { name: 'Values' })).toBeTruthy();
  expect(document.activeElement).toBe(
    within(size).getByRole('button', { name: 'Back' }),
  );

  press('S');

  expect(isCovered('Values')).toBe(true);

  const small = screen.getByRole('group', { name: 'S' });

  fireEvent.click(within(small).getByRole('button', { name: 'Back' }));

  expect(isCovered('Values')).toBe(false);
  expect(isCovered('Options')).toBe(true);

  press('Back');

  expect(screen.queryByRole('group', { name: 'Size' })).toBeNull();
  expect(isCovered('Options')).toBe(false);
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: /^Size/ }),
  );
});

it('opens a flyout over the panel, and leaves the page as it is', async () => {
  openProduct();
  press('Change the price');

  const flyout = await screen.findByRole('dialog', { name: 'Red / M' });

  await waitFor(() =>
    expect(document.activeElement).toBe(within(flyout).getByRole('textbox')),
  );
  expect(screen.getByRole('button', { name: /^Size/ })).toBeTruthy();

  fireEvent.click(within(flyout).getByRole('button', { name: 'Close' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
