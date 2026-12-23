import type { CompiledQuery, Kysely } from 'kysely';
import { DbContext, type TableReplacements } from './dbContext.js';
import type { Dialect } from './dialect.js';
import { extensionColumnName, snakeCase } from './internal/databaseNames.js';
import {
  buildMigrationSequence,
  coreOf,
  pluginsOf,
  migrationKey,
  type PackageMigrations,
  type SequencedMigration,
} from './migrations/sequence.js';
import {
  compileOperation,
  recordOperations,
  type CompileContext,
  type MigrationOperation,
} from './migrations/operations.js';
import {
  coreRenames,
  followRenames,
  type CoreRename,
} from './migrations/coreRenames.js';
import {
  checkCoreTableChanges,
  dropPlugin,
  pluginByKey,
  pluginSchema,
  renameExtension,
  type PluginSchema,
} from './migrations/plugins.js';
import {
  appliedMigrations,
  createNamespace,
  dropNamespace,
  ensureTrackingTable,
  forgetApplied,
  forgetPackage,
  lastBatch,
  nextBatch,
  recordApplied,
  recordNamespace,
  renameNamespace,
  type AppliedMigration,
  type Tracking,
} from './migrations/tracking.js';
import { qualifiedRef } from './namespaces.js';

export type { PackageMigrations } from './migrations/sequence.js';

/** A migration with the native SQL it runs. */
export interface PlannedMigration {
  package: string;
  id: string;
  version: string | null;
  statements: CompiledQuery[];
}

/**
 * Generic connection settings (e.g. the `db` section of `tradk.yaml`).
 * Each database package exports `createDriver(options)`, which turns them
 * into its driver; extra keys are passed to the driver as they are.
 */
export interface DbConnectionOptions {
  /** Connection URL, e.g. `postgres://user:pass@localhost:5432/app`. */
  url?: string;
  host?: string;
  port?: number;
  database?: string;
  user?: string;
  password?: string;
  [option: string]: unknown;
}

/** What a database package exports as `createDriver`. */
export type CreateDriver = (options: DbConnectionOptions) => DbDriver;

/** What a plugin has in the database, by qualified name (`shop.products.rev_rating`). */
export interface PluginContents {
  tables: string[];
  /** Its columns in the core's tables. */
  columns: string[];
}

/** Applied migrations, by key (`package/id`). */
type AppliedMap = Map<string, AppliedMigration>;

/**
 * One database engine (Postgres, MySQL, SQLite, ...): connects to it,
 * creates `DbContext`s for queries, and applies packages' migrations.
 * Each database package provides one (e.g. `PostgresDriver`).
 */
export abstract class DbDriver {
  /** Native types and value conversion for this database. */
  abstract readonly dialect: Dialect;

  private executor?: Kysely<any>;

  /** Creates the connection (pool) to the database. */
  protected abstract createExecutor(): Kysely<any>;

  // -------------------------------------------------------------------------
  // Connection
  // -------------------------------------------------------------------------

  connect(): void {
    this.executor ??= this.createExecutor();
  }

  async disconnect(): Promise<void> {
    await this.executor?.destroy();

    this.executor = undefined;
  }

  /**
   * A context for queries (`db.query(...)`, `db.insert(...)`, ...). In it,
   * each of the `tables` stands for another: an app's tables for its core's,
   * so the core's queries read and return the plugins' columns too. The
   * types stay the core's.
   */
  createContext(tables?: TableReplacements): DbContext {
    return new DbContext(this.connected(), this.dialect, tables);
  }

  // -------------------------------------------------------------------------
  // Migrations
  // -------------------------------------------------------------------------

  /**
   * The pending migrations of the given packages, in the order they'd run,
   * with their native SQL. Nothing is run (except creating the tracking
   * table if it doesn't exist).
   */
  async planMigrations(
    packages: PackageMigrations[],
  ): Promise<PlannedMigration[]> {
    const applied = await this.applied(packages);
    const pending = this.pending(packages, applied);

    return Promise.all(
      pending.map((item) => this.plan(packages, applied, item, 'up')),
    );
  }

  /**
   * Applies the pending migrations of the given packages: orders them by
   * their dependencies, turns each into native SQL and runs it in a
   * transaction, recording it as applied. Each package's namespace is
   * created before its first migration. All of them get the same `batch`,
   * so `revertMigrations()` can undo this run. Returns what was applied.
   */
  async applyMigrations(
    packages: PackageMigrations[],
  ): Promise<PlannedMigration[]> {
    const executor = this.connected();
    const applied = await this.applied(packages);
    const batch = nextBatch(applied);
    const created = new Set<string>();
    const done: PlannedMigration[] = [];

    for (const item of this.pending(packages, applied)) {
      const { namespace } = packageNamed(packages, item.package);
      const planned = await this.plan(packages, applied, item, 'up');

      if (!created.has(namespace)) {
        await createNamespace(this.tracking(), namespace);

        created.add(namespace);
      }

      await executor.transaction().execute(async (trx) => {
        await runStatements(trx, planned.statements);
        await recordApplied(this.tracking(trx), {
          package: item.package,
          namespace,
          migration: item.migration,
          batch,
        });
      });

      done.push(planned);
    }

    return done;
  }

  /**
   * Reverts the last batch: everything the last `applyMigrations()`
   * run applied, newest first, using `down`. Returns what was reverted.
   */
  async revertMigrations(
    packages: PackageMigrations[],
  ): Promise<PlannedMigration[]> {
    const applied = await this.applied(packages);
    const last = lastBatch(applied);

    const lastBatchItems = this.inSequence(packages, applied).filter(
      (item) => this.batchOf(applied, item) === last,
    );

    return this.revert(packages, applied, lastBatchItems);
  }

  /**
   * Reverts all applied migrations of the given packages, newest first,
   * using their `down`. Namespaces (schemas) are left in place: dropping
   * them is a deliberate step. Returns what was reverted.
   */
  async dropMigrations(
    packages: PackageMigrations[],
  ): Promise<PlannedMigration[]> {
    const applied = await this.applied(packages);

    return this.revert(packages, applied, this.inSequence(packages, applied));
  }

  // -------------------------------------------------------------------------
  // Plugins
  // -------------------------------------------------------------------------

  /**
   * The package that has the key `key` in the database, if any, and its
   * namespace: how to find a plugin that the app doesn't have anymore.
   */
  async findPackage(
    key: string,
  ): Promise<{ name: string; namespace: string } | undefined> {
    const applied = await this.applied([]);
    const found = [...applied.values()].find(
      ({ namespace }) => namespace === snakeCase(key),
    );

    return found && { name: found.package, namespace: found.namespace };
  }

  /**
   * Renames a plugin's namespace, and its columns and constraints in the
   * core's tables, in a transaction. `key` is its key in `packages`,
   * `previous` the one the database was created with.
   */
  async renamePlugin(
    packages: PackageMigrations[],
    previous: string,
    key: string,
  ): Promise<void> {
    const plugin = pluginByKey(packages, key);
    const applied = await this.applied([]);

    checkPreviousKey(plugin, appliedOf(plugin, applied), previous);

    const { extensions } = await pluginSchema(coreOf(packages), plugin, [
      ...applied.values(),
    ]);

    await this.connected()
      .transaction()
      .execute(async (trx) => {
        for (const extension of extensions) {
          // Named in full already, so it's as if the core renamed them
          const context = this.compileContext(packages, coreOf(packages)!.name);

          await runOperations(
            trx,
            context,
            renameExtension(extension, previous, key),
          );
        }

        await renameNamespace(
          this.tracking(trx),
          snakeCase(previous),
          plugin.namespace,
        );
        await recordNamespace(
          this.tracking(trx),
          plugin.name,
          plugin.namespace,
        );
      });
  }

  /** What `removePlugin()` would drop. */
  async pluginContents(
    packages: PackageMigrations[],
    key: string,
  ): Promise<PluginContents> {
    const plugin = pluginByKey(packages, key);
    const { tables, extensions } = await this.pluginSchema(packages, plugin);
    const nameOf = (namespace: string, table: string) =>
      qualifiedRef(this.dialect.qualify(namespace, table));

    return {
      tables: tables.map((table) => nameOf(plugin.namespace, table.name)),

      columns: extensions.flatMap(({ coreTable, columns }) => {
        const table = nameOf(coreOf(packages)!.namespace, coreTable);

        return columns.map(
          (column) => `${table}.${extensionColumnName(key, column.name)}`,
        );
      }),
    };
  }

  /**
   * Drops a plugin's tables, its columns in the core's tables and its
   * namespace, and forgets its migrations, in a transaction. Fails if
   * something else in the database uses them.
   */
  async removePlugin(
    packages: PackageMigrations[],
    key: string,
  ): Promise<void> {
    const plugin = pluginByKey(packages, key);
    const schema = await this.pluginSchema(packages, plugin);

    await this.connected()
      .transaction()
      .execute(async (trx) => {
        await runOperations(
          trx,
          this.compileContext(packages, plugin.name),
          dropPlugin(schema),
        );
        await dropNamespace(this.tracking(trx), plugin.namespace);
        await forgetPackage(this.tracking(trx), plugin.name);
      });
  }

  private async pluginSchema(
    packages: PackageMigrations[],
    plugin: PackageMigrations,
  ): Promise<PluginSchema> {
    const applied = await this.applied(packages);

    appliedOf(plugin, applied); // Fails if it has nothing

    return pluginSchema(coreOf(packages), plugin, [...applied.values()]);
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private connected(): Kysely<any> {
    if (!this.executor) {
      throw new Error('The driver is not connected. Call connect() first.');
    }

    return this.executor;
  }

  /** Where migrations are recorded (`executor`: a transaction, or the connection). */
  private tracking(executor: Kysely<any> = this.connected()): Tracking {
    return { executor, dialect: this.dialect };
  }

  private buildMigrationSequence(
    packages: PackageMigrations[],
  ): SequencedMigration[] {
    return buildMigrationSequence(packages);
  }

  /**
   * The recorded migrations (creates the tracking table if needed). Fails
   * if a package's namespace changed since its migrations were applied, or if
   * they change columns in the core's tables that they didn't add.
   */
  private async applied(packages: PackageMigrations[]): Promise<AppliedMap> {
    const tracking = this.tracking();

    const core = coreOf(packages);

    for (const plugin of pluginsOf(packages)) {
      await checkCoreTableChanges(core, plugin);
    }

    await ensureTrackingTable(tracking);

    const applied = await appliedMigrations(tracking);

    checkNamespaces(packages, applied);

    return applied;
  }

  /** Not yet applied, in sequence order. */
  private pending(
    packages: PackageMigrations[],
    applied: AppliedMap,
  ): SequencedMigration[] {
    return this.buildMigrationSequence(packages).filter(
      (item) => !applied.has(migrationKey(item.package, item.migration.id)),
    );
  }

  /** Already applied, in sequence order. */
  private inSequence(
    packages: PackageMigrations[],
    applied: AppliedMap,
  ): SequencedMigration[] {
    return this.buildMigrationSequence(packages).filter((item) =>
      applied.has(migrationKey(item.package, item.migration.id)),
    );
  }

  private batchOf(
    applied: AppliedMap,
    item: SequencedMigration,
  ): number | undefined {
    return applied.get(migrationKey(item.package, item.migration.id))?.batch;
  }

  /** Runs `down` for each migration, newest first, and forgets them. */
  private async revert(
    packages: PackageMigrations[],
    applied: AppliedMap,
    items: SequencedMigration[],
  ): Promise<PlannedMigration[]> {
    const executor = this.connected();
    const remaining = new Map(applied);
    const reverted: PlannedMigration[] = [];

    for (const item of [...items].reverse()) {
      const planned = await this.plan(packages, remaining, item, 'down');

      await executor.transaction().execute(async (trx) => {
        await runStatements(trx, planned.statements);
        await forgetApplied(this.tracking(trx), item.package, item.migration);
      });

      remaining.delete(migrationKey(item.package, item.migration.id));
      reverted.push(planned);
    }

    return reverted;
  }

  /**
   * Records the migration's operations and compiles them to native SQL, in
   * the package's namespace. `applied` is what the database has already.
   */
  private async plan(
    packages: PackageMigrations[],
    applied: AppliedMap,
    item: SequencedMigration,
    direction: 'up' | 'down',
  ): Promise<PlannedMigration> {
    const run = direction === 'up' ? item.migration.up : item.migration.down;

    if (!run) {
      throw new Error(
        `${item.package}/${item.migration.id} has no down() and can't be reverted.`,
      );
    }

    const operations = await recordOperations(run.bind(item.migration));
    const renames = await this.renamesSince(packages, applied, item);

    const context = this.compileContext(packages, item.package);

    return {
      package: item.package,
      id: item.migration.id,
      version: item.migration.version,
      statements: operations.map((operation) =>
        compileOperation(context, followRenames(operation, renames)),
      ),
    };
  }

  /**
   * What the core has already renamed in the database, although it did so
   * after the plugin's migration was written: a plugin can be installed (or
   * reverted) later than that.
   */
  private async renamesSince(
    packages: PackageMigrations[],
    applied: AppliedMap,
    item: SequencedMigration,
  ): Promise<CoreRename[]> {
    const core = coreOf(packages);

    if (!core || !packageNamed(packages, item.package).key) return [];

    const sequence = this.buildMigrationSequence(packages);
    const position = sequence.findIndex(
      ({ migration }) => migration === item.migration,
    );

    const later = sequence
      .slice(position + 1)
      .filter(
        ({ package: name, migration }) =>
          name === core.name && applied.has(migrationKey(name, migration.id)),
      );

    return coreRenames(later.map(({ migration }) => migration));
  }

  /** How operations of the package `name` become SQL. */
  private compileContext(
    packages: PackageMigrations[],
    name: string,
  ): CompileContext {
    const { namespace, key } = packageNamed(packages, name);

    return {
      executor: this.connected(),
      dialect: this.dialect,
      namespace,
      coreNamespace: coreOf(packages)?.namespace,
      key,
    };
  }
}

/** The applied migrations of one package; fails if there are none. */
function appliedOf(
  plugin: PackageMigrations,
  applied: AppliedMap,
): AppliedMigration[] {
  const own = [...applied.values()].filter(
    (migration) => migration.package === plugin.name,
  );

  if (own.length === 0) {
    throw new Error(
      `The database has nothing from ${plugin.name}: none of its migrations were applied.`,
    );
  }

  return own;
}

/** Fails unless the database was created with the key `previous`, and not the plugin's current one. */
function checkPreviousKey(
  plugin: PackageMigrations,
  applied: AppliedMigration[],
  previous: string,
): void {
  const { namespace } = applied[0]!;

  if (namespace === plugin.namespace) {
    throw new Error(
      `Nothing to rename: ${plugin.name} already has the key "${plugin.key}" in the database.`,
    );
  }

  if (namespace !== snakeCase(previous)) {
    throw new Error(
      `${plugin.name} has the key "${namespace}" in the database, not "${previous}".`,
    );
  }
}

/** One of the installed packages, by a name that came from them. */
function packageNamed(
  packages: PackageMigrations[],
  name: string,
): PackageMigrations {
  return packages.find((pkg) => pkg.name === name)!;
}

/**
 * A package's tables stay where they were created: if its namespace changed
 * since, the runner can't know whether to move them, so it refuses.
 */
function checkNamespaces(
  packages: PackageMigrations[],
  applied: AppliedMap,
): void {
  for (const migration of applied.values()) {
    const pkg = packages.find(
      (candidate) => candidate.name === migration.package,
    );

    if (!pkg || pkg.namespace === migration.namespace) continue;

    if (pkg.key !== undefined) {
      throw new Error(changedKeyMessage(pkg, pkg.key, migration.namespace));
    }

    throw new Error(
      `${pkg.name} now uses the namespace "${pkg.namespace}", but its tables were created in ` +
        `"${migration.namespace}". Move them (e.g. rename the schema) and update tradk.migrations, ` +
        'or change the namespace back.',
    );
  }
}

/** A plugin's key names its namespace and its columns in the core's tables. */
function changedKeyMessage(
  plugin: PackageMigrations,
  key: string,
  previous: string,
): string {
  return (
    `The plugin ${plugin.name} has the key "${key}" in this app, but the database was created with ` +
    `another one: its tables are in "${previous}", and its columns in the core's tables start with ` +
    `"${previous}_". Change the key back, or run \`tradk plugin rename ${previous} ${key}\`.`
  );
}

async function runStatements(
  executor: Kysely<any>,
  statements: CompiledQuery[],
): Promise<void> {
  for (const statement of statements) {
    await executor.executeQuery(statement);
  }
}

async function runOperations(
  executor: Kysely<any>,
  context: CompileContext,
  operations: MigrationOperation[],
): Promise<void> {
  await runStatements(
    executor,
    operations.map((operation) => compileOperation(context, operation)),
  );
}
