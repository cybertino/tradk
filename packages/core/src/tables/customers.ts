import { defineTable } from '@tradk/db';
import { uuid, varchar, timestamp } from '@tradk/postgres';

export const customers = defineTable('customers', {
  id: uuid().primaryKey(),
  name: varchar(),
  createdAt: timestamp(),
});
