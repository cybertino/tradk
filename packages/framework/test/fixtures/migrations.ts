import type { Migration, MigrationList } from '@tradk/db';

/** What `defineMigrations()` makes in a package of its own. */
export function testMigrations(
  name: string,
  migrations: Migration[],
): MigrationList {
  return {
    kind: 'migrations',
    name,
    version: '0.0.0',
    local: true,
    migrations,
  };
}
