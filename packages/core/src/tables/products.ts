import { defineTable } from '@tradk/db';
import { uuid, varchar, money, timestamp } from '@tradk/postgres';

export const products = defineTable('products', {
  id: uuid().primaryKey(),
  name: varchar().notNull(),
  price: money().notNull(),
  createdAt: timestamp(),
});
