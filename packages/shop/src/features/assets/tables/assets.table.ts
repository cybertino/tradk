import {
  bigint,
  index,
  randomUuid,
  string,
  Table,
  text,
  timestamp,
  uuid,
} from '@tradk/db';

import { createdAt } from '../../../shared/columns/timestamps.js';

/**
 * A file, e.g. an image or a manual. Products and others refer to it, and more
 * than one can: it's deleted when none does. The files themselves are in the
 * app's storage.
 */
export class Assets extends Table('assets') {
  id = uuid().primaryKey().default(randomUuid());

  /** The name of the storage it's in. Empty if `key` is the URL of a file somewhere else. */
  storage = string();
  key = text().notNull();

  /** As it was uploaded. Empty, as what follows, for a file somewhere else. */
  filename = text();
  contentType = string();
  /** In bytes. */
  size = bigint();

  /** When to delete it, unless something refers to it by then. Empty: it was in use the last time. */
  checkUseAt = timestamp({ withTimezone: true });
  createdAt = createdAt();

  protected constraints() {
    return [index(this.checkUseAt)];
  }
}
