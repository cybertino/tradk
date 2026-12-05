import {
  Table,
  many,
  uniqueIndex,
  columnsOf,
  randomUuid,
  uuid,
  string,
  text,
  decimal,
  boolean,
  one,
} from '@tradk/db';

export class Facets extends Table('facets') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  description = text();
}
