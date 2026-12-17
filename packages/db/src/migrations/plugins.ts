import {
  extensionColumnName,
  extensionConstraintName,
  snakeCase,
} from '../internal/databaseNames.js';
import type { Migration } from '../migration.js';
import {
  recordOperations,
  type MigrationOperation,
  type MigrationTableRef,
} from './operations.js';
import {
  applyCoreOperation,
  applyOperation,
  replayMigration,
  type Schema,
  type SchemaTable,
} from './schema.js';
import {
  orderMigrations,
  type PackageMigrations,
  type VersionedMigrations,
} from './sequence.js';
import type { AppliedMigration } from './tracking.js';

/** What a plugin has in the database, as its applied migrations built it. */
export interface PluginSchema {
  /** Its own tables. */
  tables: SchemaTable[];
  /** What it added to the core's tables, named without its key. */
  extensions: ExtensionSchema[];
}

type ExtensionSchema = SchemaTable & Required<Pick<SchemaTable, 'coreTable'>>;

// ---------------------------------------------------------------------------
// Replay
// ---------------------------------------------------------------------------

/**
 * The schema a plugin's migrations build, with the names the core's tables
 * and columns have after the core's own migrations: both are replayed in the
 * order they run in an app.
 */
export async function replayPlugin(
  core: VersionedMigrations | undefined,
  plugin: VersionedMigrations,
): Promise<Schema> {
  const schema: Schema = new Map();

  for (const item of orderMigrations(core, [plugin])) {
    if (item.package === plugin.name) {
      await replayMigration(schema, item.migration);
    } else {
      await replayCoreMigration(schema, item.migration);
    }
  }

  return schema;
}

async function replayCoreMigration(
  schema: Schema,
  migration: Migration,
): Promise<void> {
  for (const operation of await recordOperations(
    migration.up.bind(migration),
  )) {
    applyCoreOperation(schema, operation);
  }
}

/**
 * What a plugin has in the database. Only the applied migrations count: the
 * installed versions can have newer ones.
 */
export async function pluginSchema(
  core: PackageMigrations | undefined,
  plugin: PackageMigrations,
  applied: AppliedMigration[],
): Promise<PluginSchema> {
  checkInstalled(plugin, applied);

  const schema = await replayPlugin(
    core && onlyApplied(core, applied),
    onlyApplied(plugin, applied),
  );
  const tables = [...schema.values()];

  return {
    tables: tables.filter((table) => !table.coreTable),
    extensions: tables.filter(
      (table): table is ExtensionSchema => table.coreTable !== undefined,
    ),
  };
}

function onlyApplied(
  pkg: PackageMigrations,
  applied: AppliedMigration[],
): PackageMigrations {
  const ids = appliedIds(pkg, applied);

  return {
    ...pkg,
    migrations: pkg.migrations.filter((migration) =>
      ids.includes(migration.id),
    ),
  };
}

/** Fails if migrations were applied that the installed version doesn't have. */
function checkInstalled(
  plugin: PackageMigrations,
  applied: AppliedMigration[],
): void {
  const installed = plugin.migrations.map((migration) => migration.id);
  const missing = appliedIds(plugin, applied).filter(
    (id) => !installed.includes(id),
  );

  if (missing.length === 0) return;

  throw new Error(
    `The database has migrations that ${plugin.name} ${plugin.version} doesn't: ${missing.join(', ')}. ` +
      'Install the version they were applied with.',
  );
}

function appliedIds(
  pkg: PackageMigrations,
  applied: AppliedMigration[],
): string[] {
  return applied
    .filter((migration) => migration.package === pkg.name)
    .map((migration) => migration.id);
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

/**
 * Fails if a plugin's migrations change something in the core's tables that
 * they didn't add themselves. The database wouldn't notice.
 */
export async function checkCoreTableChanges(
  core: VersionedMigrations | undefined,
  plugin: VersionedMigrations,
): Promise<void> {
  const schema: Schema = new Map();

  for (const { package: name, migration } of orderMigrations(core, [plugin])) {
    if (name !== plugin.name) {
      await replayCoreMigration(schema, migration);
      continue;
    }

    try {
      await applyToCoreTables(schema, migration.up.bind(migration));
      await applyToCoreTables(
        structuredClone(schema),
        migration.down?.bind(migration),
      );
    } catch (error) {
      throw new Error(`${name}/${migration.id}: ${(error as Error).message}`);
    }
  }
}

/** Applies only the operations on the core's tables. */
async function applyToCoreTables(
  schema: Schema,
  run: Migration['down'],
): Promise<void> {
  if (!run) return;

  for (const operation of await recordOperations(run)) {
    if (
      'table' in operation &&
      typeof operation.table === 'object' &&
      operation.kind !== 'createTable'
    ) {
      applyOperation(schema, operation);
    }
  }
}

// ---------------------------------------------------------------------------
// Rename and remove
// ---------------------------------------------------------------------------

/** Renames what a plugin added to one of the core's tables. The names are the final ones. */
export function renameExtension(
  extension: ExtensionSchema,
  from: string,
  to: string,
): MigrationOperation[] {
  const table = extension.coreTable;

  const columns = extension.columns.map(({ name }): MigrationOperation => ({
    kind: 'renameColumn',
    table,
    from: extensionColumnName(from, name),
    to: extensionColumnName(to, name),
  }));

  const constraints = [...extension.unique, ...extension.foreignKeys].map(
    ({ name }): MigrationOperation => ({
      kind: 'renameConstraint',
      table,
      from: extensionConstraintName(from, name),
      to: extensionConstraintName(to, name),
    }),
  );

  return [...columns, ...constraints];
}

/**
 * Drops everything a plugin has. Foreign keys go first, so the order of the
 * tables doesn't matter, and nothing has to cascade: if something that isn't
 * the plugin's uses its tables or columns, the database refuses.
 */
export function dropPlugin({
  tables,
  extensions,
}: PluginSchema): MigrationOperation[] {
  const foreignKeys = [...tables, ...extensions].flatMap((table) =>
    table.foreignKeys.map(({ name }): MigrationOperation => ({
      kind: 'dropForeignKey',
      table: refOf(table),
      name,
    })),
  );

  const columns = extensions.flatMap((extension) =>
    extension.columns.map(({ name }): MigrationOperation => ({
      kind: 'dropColumn',
      table: refOf(extension),
      name,
    })),
  );

  const ownTables = tables.map(({ name }): MigrationOperation => ({
    kind: 'dropTable',
    name,
  }));

  return [...foreignKeys, ...columns, ...ownTables];
}

function refOf(table: SchemaTable): MigrationTableRef {
  return table.coreTable ? { coreTable: table.coreTable } : table.name;
}

/** The plugin with the app's key `key` (a core has no key). */
export function pluginByKey(
  packages: PackageMigrations[],
  key: string,
): PackageMigrations {
  const plugin = packages.find(
    (pkg) => pkg.key !== undefined && snakeCase(pkg.key) === snakeCase(key),
  );

  if (!plugin) {
    throw new Error(`No plugin has the key "${key}".`);
  }

  return plugin;
}
