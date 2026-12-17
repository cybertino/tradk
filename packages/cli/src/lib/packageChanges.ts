import { relative } from 'node:path';
import type { Schema } from '@tradk/db';
import { listMigrations } from './migrationFiles.js';
import { loadDbLibrary, type LoadedDefinition } from './loadDefinition.js';
import { loadPackage } from './loadPackage.js';
import type { PackageJson } from './packageJson.js';
import { NO_RENAMES, possibleRenames, type Renames } from './renames.js';
import { diffSchemas, type SchemaChange } from './schemaDiff.js';
import { extensionsSchema, tablesSchema } from './tableSchema.js';

type DbLibrary = typeof import('@tradk/db');

/** Decides which dropped + added tables and columns are renames (e.g. by asking). */
export type ResolveRenames = (
  current: Schema,
  desired: Schema,
) => Promise<Renames>;

/**
 * What changed in the package's tables since its migrations: the schema its
 * migrations build (replayed, no database) compared with its table classes
 * and the columns a plugin adds to the core's tables.
 * Uses the package's build, so it has to be built first.
 *
 * Without `resolveRenames`, renames are a drop and an add, with a note.
 */
export async function packageSchemaChanges(
  pkgDir: string,
  pkg: PackageJson,
  migrationsDir: string,
  resolveRenames?: ResolveRenames,
): Promise<{ changes: SchemaChange[]; notes: string[] }> {
  const { definition, core } = await loadPackage(pkgDir, pkg);
  const db = await loadDbLibrary(pkgDir);

  checkBuiltMigrations(definition, migrationsDir);

  const current = await migrationsSchema(db, definition, core);

  checkCoreTablesExist(db, current, core);

  const desired: Schema = new Map([
    ...tablesSchema(db, Object.values(definition.tables ?? {}), core),
    ...extensionsSchema(db, definition, core),
  ]);

  alignCoreTables(db, current, desired);

  const renames = resolveRenames
    ? await resolveRenames(current, desired)
    : NO_RENAMES;
  const renameNotes = resolveRenames ? [] : possibleRenames(current, desired);
  const diff = diffSchemas(db, current, desired, renames);

  return { changes: diff.changes, notes: [...renameNotes, ...diff.notes] };
}

/** A plugin's migrations are replayed with its core's, which may have renamed the tables they change. */
async function migrationsSchema(
  db: DbLibrary,
  { migrations }: LoadedDefinition,
  core?: LoadedDefinition,
): Promise<Schema> {
  if (!migrations) {
    return new Map();
  }

  return core
    ? db.replayPlugin(core.migrations, migrations)
    : db.replayMigrations(migrations.migrations);
}

/**
 * Fails if the plugin has columns in a table that the core doesn't have
 * anymore, though the core's migrations didn't rename or drop it. They would
 * be dropped and added again, with their data lost.
 */
export function checkCoreTablesExist(
  db: DbLibrary,
  current: Schema,
  core?: LoadedDefinition,
): void {
  const existing = tablesSchema(db, Object.values(core?.tables ?? {}));

  for (const { coreTable, columns } of current.values()) {
    if (!coreTable || columns.length === 0 || existing.has(coreTable)) continue;

    throw new Error(
      `The plugin has columns in the core's table "${coreTable}", which the core doesn't have anymore, ` +
        "but none of the core's migrations rename or drop it. Generate the core's migration first.",
    );
  }
}

/**
 * The core's tables always exist, so one that only one side changes is
 * added to the other without changes: its columns are then compared, rather
 * than the table created or dropped.
 */
export function alignCoreTables(
  db: DbLibrary,
  current: Schema,
  desired: Schema,
): void {
  for (const table of [...current.values(), ...desired.values()]) {
    if (!table.coreTable) continue;

    for (const schema of [current, desired]) {
      if (!schema.has(table.name)) {
        schema.set(table.name, db.coreSchemaTable(table.coreTable));
      }
    }
  }
}

/**
 * Checks the migrations in the package's build. They have to be the same as the
 * files in the migrations directory; otherwise the build is out of date and
 * the comparison would be wrong.
 */
function checkBuiltMigrations(
  definition: LoadedDefinition,
  migrationsDir: string,
): void {
  const files = listMigrations(migrationsDir).map((migration) => migration.id);
  const built = definition.migrations?.migrations ?? [];
  const where = relative(process.cwd(), migrationsDir) || migrationsDir;

  if (files.length > 0 && !definition.migrations) {
    throw new Error(
      `The package has migrations in ${where}, but its definition doesn't include them. ` +
        'Add `migrations` (from its migrations index) to it.',
    );
  }

  if (files.join() !== built.map((migration) => migration.id).join()) {
    throw new Error(
      `The package's build is out of date: its migrations don't match the files in ${where}. ` +
        'Build it first (e.g. `pnpm build`).',
    );
  }
}

/** `  customers: add column phone` lines, `(breaking)` marked. */
export function describeChanges(changes: SchemaChange[]): string {
  return changes
    .map(
      (change) =>
        `  ${change.description}${change.breaking ? '  (breaking)' : ''}`,
    )
    .join('\n');
}
