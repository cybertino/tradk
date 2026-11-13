import { defineTable } from '@tradk/db';
import { uuid, varchar, money, timestamp } from '@tradk/postgres';
import { customers } from './customers.js';

export const orders = defineTable('orders', {
  id: uuid().primaryKey(),
  customerId: uuid()
    .notNull()
    .references(() => customers.id),
  status: varchar().notNull(),
  total: money().notNull().default(0),
  createdAt: timestamp(),
});
