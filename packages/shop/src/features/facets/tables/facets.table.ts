import { Table, randomUuid, uuid, string, text } from '@tradk/db';

export class Facets extends Table('facets') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  description = text();
}
