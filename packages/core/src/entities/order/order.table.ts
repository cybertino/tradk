import { defineTable } from '@tradk/db';
import { uuid, varchar, money, timestamp } from '@tradk/postgres';
import { customer } from '../customer/customer.table.js';

export const order = defineTable('orders', {
  id: uuid().primaryKey(),
  customerId: uuid()
    .notNull()
    .references(() => customer.id),
  status: varchar().notNull(),
  total: money().notNull().default(0),
  createdAt: timestamp(),
});

order.index([order.customerId]);
