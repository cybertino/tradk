import { Table, randomUuid, uuid, string, text, boolean } from '@tradk/db';

export class Products extends Table('products') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  description = text();
  active = boolean().notNull().default(true);
  unavailable = boolean().notNull().default(false);
}
