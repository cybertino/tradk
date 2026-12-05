import { relative } from 'node:path';
import type { Migration, Schema } from '@tradk/db';
import { listMigrations } from './migrationFiles.js';
import { loadDbLibrary, loadModule, type LoadedModule } from './loadModule.js';
import type { PackageJson } from './packageJson.js';
import { NO_RENAMES, possibleRenames, type Renames } from './renames.js';
import { diffSchemas, type SchemaChange } from './schemaDiff.js';
import { loadDependencyModules } from './loadApp.js';
import { tableOwners, tablesSchema } from './tableSchema.js';

/** Decides which dropped + added tables and columns are renames (e.g. by asking). */
export type ResolveRenames = (current: Schema, desired: Schema) => Promise<Renames>;

/**
 * What changed in the module's tables since its migrations: the schema its
 * migrations build (replayed, no database) compared with its table classes.
 * Uses the module's build, so it has to be built first.
 *
 * Without `resolveRenames`, renames are a drop and an add, with a note.
 */
export async function moduleSchemaChanges(
  moduleDir: string,
  pkg: PackageJson,
  migrationsDir: string,
  resolveRenames?: ResolveRenames,
): Promise<{ changes: SchemaChange[]; notes: string[] }> {
  const module = await loadModule(moduleDir, pkg);
  const db = await loadDbLibrary(moduleDir);

  const current = await db.replayMigrations(builtMigrations(module, migrationsDir));
  const owners = tableOwners(db, await loadDependencyModules(moduleDir));
  const desired = tablesSchema(db, Object.values(module.tables ?? {}), owners);

  const renames = resolveRenames ? await resolveRenames(current, desired) : NO_RENAMES;
  const renameNotes = resolveRenames ? [] : possibleRenames(current, desired);
  const diff = diffSchemas(db, current, desired, renames);

  return { changes: diff.changes, notes: [...renameNotes, ...diff.notes] };
}

/**
 * The migrations in the module's build. They have to be the same as the
 * files in the migrations directory; otherwise the build is out of date and
 * the comparison would be wrong.
 */
function builtMigrations(module: LoadedModule, migrationsDir: string): readonly Migration[] {
  const files = listMigrations(migrationsDir).map((migration) => migration.id);
  const built = module.migrations?.migrations ?? [];
  const where = relative(process.cwd(), migrationsDir) || migrationsDir;

  if (files.length > 0 && !module.migrations) {
    throw new Error(
      `The module has migrations in ${where}, but its definition doesn't include them. ` +
        'Add `migrations` (from its migrations index) to defineModule(...).',
    );
  }

  if (files.join() !== built.map((migration) => migration.id).join()) {
    throw new Error(
      `The module's build is out of date: its migrations don't match the files in ${where}. ` +
        'Build it first (e.g. `pnpm build`).',
    );
  }

  return built;
}

/** `  customers: add column phone` lines, `(breaking)` marked. */
export function describeChanges(changes: SchemaChange[]): string {
  return changes
    .map((change) => `  ${change.description}${change.breaking ? '  (breaking)' : ''}`)
    .join('\n');
}
