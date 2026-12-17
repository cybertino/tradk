import { now, timestamp } from '@tradk/db';

export const createdAt = () =>
  timestamp({ withTimezone: true }).notNull().default(now());

/** Set again on every update. */
export const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .default(now())
    .onUpdate(() => new Date());
