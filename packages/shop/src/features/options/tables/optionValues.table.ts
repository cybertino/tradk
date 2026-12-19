import {
  Table,
  integer,
  one,
  randomUuid,
  unique,
  uuid,
  string,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { Options } from './options.table.js';

/** A value of an option, e.g. "M". */
export class OptionValues extends Table('option_values') {
  id = uuid().primaryKey().default(randomUuid());

  optionId = uuid()
    .notNull()
    .references(() => Options, { onDelete: 'cascade' });

  code = string().notNull();
  name = string().notNull();
  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  option = one(() => Options, this.optionId);

  protected constraints() {
    return [unique([this.optionId, this.code])];
  }
}
