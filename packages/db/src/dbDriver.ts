import type { CompiledQuery, Kysely } from 'kysely';
import { DbContext } from './dbContext.js';
import type { Dialect } from './dialect.js';
import {
  buildMigrationSequence,
  migrationKey,
  type ModuleMigrations,
  type SequencedMigration,
} from './migrations/sequence.js';
import { compileOperation, recordOperations } from './migrations/operations.js';
import {
  appliedMigrations,
  createNamespace,
  ensureTrackingTable,
  forgetApplied,
  lastBatch,
  nextBatch,
  recordApplied,
  type AppliedMigration,
  type Tracking,
} from './migrations/tracking.js';

export type { ModuleMigrations } from './migrations/sequence.js';

/** A migration with the native SQL it runs. */
export interface PlannedMigration {
  module: string;
  id: string;
  version: string | null;
  statements: CompiledQuery[];
}

/**
 * Generic connection settings (e.g. the `db` section of `tradk.cli.yaml`).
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

/** Applied migrations, by key (`module/id`). */
type AppliedMap = Map<string, AppliedMigration>;

/**
 * One database engine (Postgres, MySQL, SQLite, ...): connects to it,
 * creates `DbContext`s for queries, and applies modules' migrations.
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

  /** A context for queries (`db.query(...)`, `db.insert(...)`, ...). */
  createContext(): DbContext {
    return new DbContext(this.connected(), this.dialect);
  }

  // -------------------------------------------------------------------------
  // Migrations
  // -------------------------------------------------------------------------

  /**
   * The pending migrations of the given modules, in the order they'd run,
   * with their native SQL. Nothing is run (except creating the tracking
   * table if it doesn't exist).
   */
  async planMigrations(modules: ModuleMigrations[]): Promise<PlannedMigration[]> {
    const applied = await this.applied(modules);
    const pending = this.pending(modules, applied);

    return Promise.all(pending.map((item) => this.plan(modules, item, 'up')));
  }

  /**
   * Applies the pending migrations of the given modules: orders them by
   * their dependencies, turns each into native SQL and runs it in a
   * transaction, recording it as applied. Each module's namespace is
   * created before its first migration. All of them get the same `batch`,
   * so `revertMigrations()` can undo this run. Returns what was applied.
   */
  async applyMigrations(modules: ModuleMigrations[]): Promise<PlannedMigration[]> {
    const executor = this.connected();
    const applied = await this.applied(modules);
    const batch = nextBatch(applied);
    const created = new Set<string>();
    const done: PlannedMigration[] = [];

    for (const item of this.pending(modules, applied)) {
      const namespace = namespaceOf(modules, item.module);
      const planned = await this.plan(modules, item, 'up');

      if (!created.has(namespace)) {
        await createNamespace(this.tracking(), namespace);

        created.add(namespace);
      }

      await executor.transaction().execute(async (trx) => {
        await runStatements(trx, planned.statements);
        await recordApplied(this.tracking(trx), { module: item.module, namespace, migration: item.migration, batch });
      });

      done.push(planned);
    }

    return done;
  }

  /**
   * Reverts the last batch: everything the last `applyMigrations()`
   * run applied, newest first, using `down`. Returns what was reverted.
   */
  async revertMigrations(modules: ModuleMigrations[]): Promise<PlannedMigration[]> {
    const applied = await this.applied(modules);
    const last = lastBatch(applied);

    const lastBatchItems = this.inSequence(modules, applied).filter(
      (item) => this.batchOf(applied, item) === last,
    );

    return this.revert(modules, lastBatchItems);
  }

  /**
   * Reverts all applied migrations of the given modules, newest first,
   * using their `down`. Namespaces (schemas) are left in place: dropping
   * them is a deliberate step. Returns what was reverted.
   */
  async dropMigrations(modules: ModuleMigrations[]): Promise<PlannedMigration[]> {
    return this.revert(modules, this.inSequence(modules, await this.applied(modules)));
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

  private buildMigrationSequence(modules: ModuleMigrations[]): SequencedMigration[] {
    return buildMigrationSequence(modules);
  }

  /**
   * The recorded migrations (creates the tracking table if needed). Fails
   * if a module's namespace changed since its migrations were applied.
   */
  private async applied(modules: ModuleMigrations[]): Promise<AppliedMap> {
    const tracking = this.tracking();

    await ensureTrackingTable(tracking);

    const applied = await appliedMigrations(tracking);

    checkNamespaces(modules, applied);

    return applied;
  }

  /** Not yet applied, in sequence order. */
  private pending(modules: ModuleMigrations[], applied: AppliedMap): SequencedMigration[] {
    return this.buildMigrationSequence(modules).filter(
      (item) => !applied.has(migrationKey(item.module, item.migration.id)),
    );
  }

  /** Already applied, in sequence order. */
  private inSequence(modules: ModuleMigrations[], applied: AppliedMap): SequencedMigration[] {
    return this.buildMigrationSequence(modules).filter((item) =>
      applied.has(migrationKey(item.module, item.migration.id)),
    );
  }

  private batchOf(applied: AppliedMap, item: SequencedMigration): number | undefined {
    return applied.get(migrationKey(item.module, item.migration.id))?.batch;
  }

  /** Runs `down` for each migration, newest first, and forgets them. */
  private async revert(modules: ModuleMigrations[], items: SequencedMigration[]): Promise<PlannedMigration[]> {
    const executor = this.connected();
    const reverted: PlannedMigration[] = [];

    for (const item of [...items].reverse()) {
      const planned = await this.plan(modules, item, 'down');

      await executor.transaction().execute(async (trx) => {
        await runStatements(trx, planned.statements);
        await forgetApplied(this.tracking(trx), item.module, item.migration);
      });

      reverted.push(planned);
    }

    return reverted;
  }

  /** Records the migration's operations and compiles them to native SQL, in the module's namespace. */
  private async plan(
    modules: ModuleMigrations[],
    item: SequencedMigration,
    direction: 'up' | 'down',
  ): Promise<PlannedMigration> {
    const run = direction === 'up' ? item.migration.up : item.migration.down;

    if (!run) {
      throw new Error(`${item.module}/${item.migration.id} has no down() and can't be reverted.`);
    }

    const operations = await recordOperations(run.bind(item.migration));

    const context = {
      executor: this.connected(),
      dialect: this.dialect,
      namespace: namespaceOf(modules, item.module),
      namespaceOf: (module: string) => namespaceOf(modules, module, `${item.module}/${item.migration.id}`),
    };

    return {
      module: item.module,
      id: item.migration.id,
      version: item.migration.version,
      statements: operations.map((operation) => compileOperation(context, operation)),
    };
  }
}

/** A module's namespace; `from` names the migration that refers to it, for the error. */
function namespaceOf(modules: ModuleMigrations[], module: string, from?: string): string {
  const found = modules.find((candidate) => candidate.name === module);

  if (!found) {
    throw new Error(`${from ?? 'A migration'} references the module ${module}, which isn't installed.`);
  }

  return found.namespace;
}

/**
 * A module's tables stay where they were created: if its namespace changed
 * since, the runner can't know whether to move them, so it refuses.
 */
function checkNamespaces(modules: ModuleMigrations[], applied: AppliedMap): void {
  for (const migration of applied.values()) {
    const module = modules.find((candidate) => candidate.name === migration.module);

    if (!module || module.namespace === migration.namespace) continue;

    throw new Error(
      `${module.name} now uses the namespace "${module.namespace}", but its tables were created in ` +
        `"${migration.namespace}". Move them (e.g. rename the schema) and update tradk.migrations, ` +
        'or change the namespace back.',
    );
  }
}

async function runStatements(executor: Kysely<any>, statements: CompiledQuery[]): Promise<void> {
  for (const statement of statements) {
    await executor.executeQuery(statement);
  }
}
