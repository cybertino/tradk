import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import { DbContext } from '@tradk/db';
import { postgresDialect } from './dialect.js';

export type PostgresDbOptions =
  /** Connection string, e.g. `postgres://user:pass@localhost:5432/app`. */
  | { connectionString: string; max?: number }
  /** Full node-postgres pool configuration. */
  | { pool: pg.PoolConfig }
  /** An existing node-postgres pool (closed by `db.destroy()`). */
  | { existingPool: pg.Pool };

/**
 * Creates a `DbContext` for PostgreSQL:
 *
 *   const db = createPostgresDb({ connectionString: process.env.DATABASE_URL! });
 *   await db.insert(Customer).values({ ... });
 *   await db.destroy(); // on shutdown
 */
export function createPostgresDb(options: PostgresDbOptions): DbContext {
  const pool =
    'existingPool' in options
      ? options.existingPool
      : new pg.Pool(
          'pool' in options
            ? options.pool
            : { connectionString: options.connectionString, max: options.max },
        );

  return new DbContext(
    new Kysely<any>({ dialect: new PostgresDialect({ pool }) }),
    postgresDialect,
  );
}
