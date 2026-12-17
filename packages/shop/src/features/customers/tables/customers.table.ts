import { Table, many, randomUuid, uuid, string } from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { Carts } from '../../carts/tables/index.js';

/** Who buys. Signing in is up to the app: guests don't have to be customers. */
export class Customers extends Table('customers') {
  id = uuid().primaryKey().default(randomUuid());
  name = string();
  /** In lowercase, so one address can't have two customers. */
  email = string().unique();
  phone = string();
  createdAt = createdAt();
  updatedAt = updatedAt();

  carts = many(() => Carts).inverseOf('customer');
}
