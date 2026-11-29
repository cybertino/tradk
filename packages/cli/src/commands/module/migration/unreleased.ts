import { relative, resolve } from 'node:path';
import { listMigrations, type MigrationFile } from '../../../lib/migrationFiles.js';

export interface UnreleasedMigrationsOptions {
  cwd: string;
  dir: string;
}

/**
 * `tradk module migration unreleased`: the migrations not released in a
 * version yet (what the next `tradk module version bump` releases). Exits
 * with 1 if there are any, so `prepack` blocks publishing them.
 */
export async function unreleasedMigrations(options: UnreleasedMigrationsOptions): Promise<number> {
  const migrationsDir = resolve(options.cwd, options.dir);
  const unreleased = listMigrations(migrationsDir).filter((migration) => !migration.version);

  if (unreleased.length === 0) {
    console.log('All migrations are released.');
    return 0;
  }

  for (const migration of unreleased) console.log(describe(migration));

  console.log(
    `${unreleased.length} unreleased migration(s): run \`tradk module version bump <major|minor|patch>\`.`,
  );

  return 1;
}

function describe(migration: MigrationFile): string {
  const notes = [
    migration.breaking ? 'breaking' : undefined,
    migration.version === undefined ? 'no version field' : undefined,
  ].filter(Boolean);

  const suffix = notes.length > 0 ? `  (${notes.join(', ')})` : '';

  return `${relative(process.cwd(), migration.file)}${suffix}`;
}
