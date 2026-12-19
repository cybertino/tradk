import { randomBytes } from 'node:crypto';
import pg from 'pg';
import {
  bindExtension,
  bindNamespace,
  type AnyTableClass,
  type AnyTableExtension,
  type DbContext,
  type Migration,
  type PackageMigrations,
} from '@tradk/db';

import { usePostgres, type PostgresDriver } from '../../src/index.js';

/** The server from `pnpm test:db` (docker-compose `postgres-test`); override with `TRADK_TEST_DB_URL`. */
const SERVER_URL =
  process.env.TRADK_TEST_DB_URL ??
  'postgres://tradk:tradk@localhost:5433/tradk';

/** A package as tests need it: its tables and the migrations that create them. */
export interface TestPackage {
  namespace: string;
  tables: AnyTableClass[];
  /** The app's key for it, if it's a plugin. */
  key?: string;
  /** Columns a plugin adds to the core's tables. */
  extensions?: AnyTableExtension[];
  migrations: Migration[];
}

export interface TestDb {
  db: DbContext;
  driver: PostgresDriver;
  /** Runs SQL past the driver, e.g. on tables that have no class anymore. Returns the rows. */
  sql(text: string): Promise<Record<string, unknown>[]>;
  /** Disconnects and drops the database. */
  drop(): Promise<void>;
}

/**
 * A new, empty database with the packages' migrations applied. Each test file
 * gets its own, so files can run in parallel.
 */
export async function createTestDb(packages: TestPackage[]): Promise<TestDb> {
  const name = `tradk_test_${randomBytes(6).toString('hex')}`;

  await onServer(`create database "${name}"`);

  const url = databaseUrl(name);
  const driver = usePostgres({ connectionString: url });

  driver.connect();

  for (const pkg of packages) {
    bindNamespace(pkg.tables, pkg.namespace);
  }

  for (const pkg of packages) {
    pkg.extensions?.forEach((extension) => bindExtension(extension, pkg.key!));
  }

  await driver.applyMigrations(packages.map(toPackageMigrations));

  return {
    db: driver.createContext(),
    driver,
    sql: (text) => runSql(url, text),
    drop: async () => {
      await driver.disconnect();
      await onServer(`drop database "${name}" with (force)`);
    },
  };
}

export function toPackageMigrations(pkg: TestPackage): PackageMigrations {
  return {
    name: `@test/${pkg.namespace}`,
    version: '0.0.0',
    namespace: pkg.namespace,
    key: pkg.key,
    migrations: pkg.migrations,
    local: true,
  };
}

function databaseUrl(name: string): string {
  const url = new URL(SERVER_URL);

  url.pathname = `/${name}`;

  return url.toString();
}

async function runSql(
  url: string,
  text: string,
): Promise<Record<string, unknown>[]> {
  const client = new pg.Client({ connectionString: url });

  await client.connect();

  try {
    return (await client.query(text)).rows;
  } finally {
    await client.end();
  }
}

/** Runs a statement on the server's default database (creating / dropping test databases). */
async function onServer(statement: string): Promise<void> {
  const client = new pg.Client({ connectionString: SERVER_URL });

  try {
    await client.connect();
  } catch (cause) {
    throw new Error(
      `No test Postgres at ${SERVER_URL}. Start it with \`pnpm test:db\`, or set TRADK_TEST_DB_URL.`,
      { cause },
    );
  }

  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}
