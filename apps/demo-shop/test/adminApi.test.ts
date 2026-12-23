import { createClient } from '@tradk/api';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import * as adminRouteFile from '../src/app/api/admin/[...path]/route';
import { adminRoutes } from '../src/contract/admin';
import { sentEmails } from '../src/server/mailer';
import { sentSms } from '../src/server/texter';
import { tradk } from '../src/server/tradk';
import { dropTestDbs, routeFilesFetch } from './helpers/testTradk';

vi.mock('../src/server/tradk', () =>
  import('./helpers/testTradk').then((test) => test.testTradkModule()),
);

const client = createClient(adminRoutes, '/api/admin');

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.stubGlobal('fetch', routeFilesFetch({ '/api/admin': adminRouteFile }));
  // There's no sign-in in the example: the admin only works in development
  vi.stubEnv('NODE_ENV', 'development');

  await tradk.start();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await dropTestDbs();
});

describe('customers', () => {
  let id: string;

  beforeAll(async () => {
    await tradk.run(async () => {
      ({ id } = await tradk.actions.createCustomer({
        name: 'Ada',
        email: 'ada@example.com',
      }));
      await tradk.actions.createCustomer({
        name: 'Bob',
        email: 'bob@example.com',
      });
    });
  });

  it("are listed with the plugin's columns and dates", async () => {
    const [data] = await client.listCustomers({ query: { search: 'ada' } });

    expect(data!.customers).toHaveLength(1);
    expect(data!.customers[0]!.createdAt).toBeInstanceOf(Date);

    // Typed as a number: the contract has the plugin's fields
    const points: number = data!.customers[0]!.loyalty.points;

    expect(points).toBe(0);
  });

  it("are changed, and the plugin's data with them", async () => {
    const [, error] = await client.updateCustomer({
      params: { id },
      body: { phone: '+100', loyalty: { points: 7 } },
    });

    expect(error).toBeUndefined();

    const [customer] = await client.getCustomer({ params: { id } });

    expect(customer).toMatchObject({
      name: 'Ada',
      phone: '+100',
      loyalty: { points: 7 },
    });
  });

  it("refuse with the shop's codes and the contract's checks", async () => {
    const [, taken] = await client.updateCustomer({
      params: { id },
      body: { email: 'bob@example.com' },
    });
    const [, missing] = await client.getCustomer({
      params: { id: crypto.randomUUID() },
    });
    const [, invalid] = await client.updateCustomer({
      params: { id },
      body: { loyalty: { points: -1 } },
    });

    expect(taken).toMatchObject({
      code: 'ALREADY_EXISTS',
      status: 409,
      details: { fields: ['email'] },
    });
    expect(missing).toMatchObject({ code: 'NOT_FOUND', status: 404 });
    expect(invalid).toMatchObject({
      original: { code: 'HTTP_VALIDATION_ERROR' },
    });
  });
});

describe('products', () => {
  let productId: string;

  beforeAll(async () => {
    const [created] = await client.createProduct({
      body: {
        name: 'Shirt',
        slug: 'shirt',
        variants: [{ sku: 'SH-RED', price: 1999, stock: 5 }],
      },
    });

    productId = created!.id;
  });

  it('are created, changed and given with their variants', async () => {
    const [, error] = await client.updateProduct({
      params: { id: productId },
      body: { name: 'Red shirt' },
    });

    expect(error).toBeUndefined();

    const [product] = await client.getProduct({ params: { id: productId } });

    expect(product).toMatchObject({
      name: 'Red shirt',
      variants: [{ sku: 'SH-RED', price: 1999 }],
      options: [],
    });
  });

  it("refuse with the shop's codes", async () => {
    const [product] = await client.getProduct({ params: { id: productId } });
    const [, last] = await client.deleteVariant({
      params: { id: product!.variants[0]!.id },
    });

    const [, slug] = await client.createProduct({
      body: {
        name: 'Other',
        slug: 'shirt',
        variants: [{ sku: 'OTHER', price: 1 }],
      },
    });

    expect(last!.code).toBe('LAST_VARIANT');
    expect(slug).toMatchObject({
      code: 'ALREADY_EXISTS',
      details: { fields: ['slug'] },
    });
  });
});

describe('orders', () => {
  /** Orders a mug. */
  async function order(name: string) {
    return await tradk.run(async () => {
      const { actions } = tradk;
      const sku = crypto.randomUUID();
      const { id: productId } = await actions.createProduct({
        name: 'Mug',
        slug: sku,
        variants: [{ sku, price: 900 }],
      });
      const { variants } = await actions.getProduct(productId);
      const { id: cartId } = await actions.createCart({});

      await actions.addCartItem({ cartId, variantId: variants[0]!.id });

      const quote = await actions.createQuoteFromCart({
        cartId,
        total: 900,
        currency: 'EUR',
        name,
      });

      return await actions.placeOrder(quote.id);
    });
  }

  it('are listed, found and given with their items', async () => {
    const { id, number } = await order('Cleo');

    const [list] = await client.listOrders({ query: { search: 'cleo' } });
    const [found] = await client.getOrder({ params: { id } });

    expect(list!.orders.map((listed) => listed.number)).toEqual([number]);
    expect(found).toMatchObject({
      number,
      name: 'Cleo',
      total: 900,
      items: [{ name: 'Mug', quantity: 1 }],
    });
  });

  it("are completed or cancelled, and refuse what's closed the other way", async () => {
    const { id } = await order('Dan');

    expect((await client.completeOrder({ params: { id } }))[1]).toBeUndefined();
    expect((await client.cancelOrder({ params: { id } }))[1]?.code).toBe(
      'ORDER_COMPLETED',
    );
  });
});

describe('sent emails', () => {
  beforeAll(async () => {
    await tradk.run(() =>
      sentEmails.save({
        id: 'sent',
        name: 'orderConfirmation',
        payload: { orderId: '1' },
        providerId: undefined,
        reference: 'order:1',
        keepContent: undefined,
        message: {
          id: 'sent',
          from: 'orders@example.com',
          to: 'ada@example.com',
          subject: 'Your order #1',
          html: '<p>Thanks</p>',
          text: 'Thanks',
        },
      }),
    );
  });

  it('are listed, and given with what they said', async () => {
    const [list] = await client.listSentEmails({
      query: { reference: 'order:1' },
    });
    const [email] = await client.getSentEmail({ params: { id: 'sent' } });

    expect(list!.emails).toMatchObject([{ subject: 'Your order #1' }]);
    expect(email!.content).toEqual({ html: '<p>Thanks</p>' });
  });

  it('are sent again, unless what they said is gone', async () => {
    const body = { to: 'ada@example.com' };
    const [, error] = await client.resendEmail({
      params: { id: 'sent' },
      body,
    });
    const [, unknown] = await client.resendEmail({
      params: { id: 'unknown' },
      body,
    });

    expect(error).toBeUndefined();
    expect(unknown?.code).toBe('EMAIL_NOT_KEPT');
  });
});

describe('sent SMS', () => {
  beforeAll(async () => {
    await tradk.run(() =>
      sentSms.save({
        id: 'sent',
        name: 'orderReceived',
        message: {
          id: 'sent',
          from: undefined,
          to: '+61491570156',
          text: 'Thanks',
        },
        parts: 1,
        providerId: undefined,
        reference: 'order:1',
        keepText: undefined,
      }),
    );
  });

  const textsTo = async (recipient: string) => {
    const [list] = await client.listSentSms({ query: { recipient } });

    return list!.messages.map(({ text }) => text);
  };

  it("are found by a phone as it's written", async () => {
    expect(await textsTo('0491 570 156')).toEqual(['Thanks']);
    expect(await textsTo('0491 570 157')).toEqual([]);
  });

  it("aren't everyone's if the phone isn't a mobile one", async () => {
    expect(await textsTo('call me')).toEqual([]);
  });
});
