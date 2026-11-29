import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import { DbDriver, type CreateDriver } from '@tradk/db';
import { postgresDialect } from './dialect.js';

/**
 * node-postgres pool configuration: a connection string or its separate
 * parts, plus pool settings (`max`, `ssl`, timeouts, ...).
 *
 *   { connectionString: 'postgres://user:pass@localhost:5432/app' }
 *   { host: 'localhost', port: 5432, database: 'app', user: 'app', password: '...' }
 */
export type PostgresDbOptions = pg.PoolConfig;

/**
 * PostgreSQL, through node-postgres:
 *
 *   const driver = usePostgres({ connectionString: process.env.DATABASE_URL! });
 *   driver.connect();
 *   await driver.applyMigrations(modules);
 *   const db = driver.createContext();
 */
export class PostgresDriver extends DbDriver {
  readonly dialect = postgresDialect;

  constructor(private readonly options: PostgresDbOptions) {
    super();
  }

  protected createExecutor(): Kysely<any> {
    return new Kysely<any>({
      dialect: new PostgresDialect({ pool: new pg.Pool(this.options) }),
    });
  }
}

export function usePostgres(options: PostgresDbOptions) {
  return new PostgresDriver(options);
}

/**
 * The driver from generic connection settings (`url` or `host` / `port` /
 * `database` / `user` / `password`); used by the CLI for `tradk.cli.yaml`.
 */
export const createDriver: CreateDriver = ({ url, ...options }) =>
  usePostgres({ ...options, connectionString: url } as PostgresDbOptions);
