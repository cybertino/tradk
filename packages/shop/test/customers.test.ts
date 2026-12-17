import { eq } from '@tradk/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { Customers } from '../src/index.js';
import {
  createTestShop,
  unknownId,
  type TestShop,
} from './helpers/testShop.js';

let shop: TestShop;

beforeAll(async () => {
  shop = await createTestShop();
});

afterAll(async () => {
  await shop?.drop();
});

async function readCustomer(id: string) {
  return shop.db
    .query(Customers)
    .where((c) => eq(c.id, id))
    .first();
}

describe('customers', () => {
  it('are created and changed', async () => {
    const { id } = await shop.run((actions) =>
      actions.createCustomer({ name: 'Ada', email: ' Ada@Example.com ' }),
    );

    expect(await readCustomer(id)).toMatchObject({
      name: 'Ada',
      email: 'ada@example.com',
      phone: null,
    });

    await shop.run((actions) => actions.updateCustomer({ id, phone: '+100' }));

    expect(await readCustomer(id)).toMatchObject({
      name: 'Ada',
      email: 'ada@example.com',
      phone: '+100',
    });

    await shop.run((actions) => actions.updateCustomer({ id, email: null }));

    expect(await readCustomer(id)).toMatchObject({ name: 'Ada', email: null });
  });

  it('can be created without anything, also several at once', async () => {
    await shop.run((actions) => actions.createCustomer({}));

    const rows = await shop.db.insert(Customers).values([{}, {}]).returning();

    expect(new Set(rows.map((row) => row.id)).size).toBe(2);
  });

  it('can all have no email', async () => {
    const empty = await shop.run((actions) =>
      actions.createCustomer({ email: ' ' }),
    );

    await shop.run((actions) => actions.createCustomer({ email: '' }));

    const customer = await shop.db
      .query(Customers)
      .where((c) => eq(c.id, empty.id))
      .first();

    expect(customer!.email).toBeNull();
  });

  it("can't share an email, whatever its case", async () => {
    await shop.run((actions) =>
      actions.createCustomer({ email: 'bob@example.com' }),
    );

    await expect(
      shop.run((actions) =>
        actions.createCustomer({ email: 'BOB@example.com' }),
      ),
    ).rejects.toThrow('the same email');
  });

  it("don't need an email", async () => {
    await shop.run((actions) => actions.createCustomer({ phone: '+1' }));
    await shop.run((actions) => actions.createCustomer({ phone: '+2' }));
  });

  it('fail to change when unknown', async () => {
    await expect(
      shop.run((actions) =>
        actions.updateCustomer({ id: unknownId, name: 'X' }),
      ),
    ).rejects.toThrow("doesn't exist");
  });
});
