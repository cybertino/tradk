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
  ensureTrackingTable,
  forgetApplied,
  lastBatch,
  nextBatch,
  recordApplied,
  type AppliedMigration,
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
    const pending = this.pending(modules, await this.applied());

    return Promise.all(pending.map((item) => this.plan(item, 'up')));
  }

  /**
   * Applies the pending migrations of the given modules: orders them by
   * their dependencies, turns each into native SQL and runs it in a
   * transaction, recording it as applied. All of them get the same
   * `batch`, so `revertMigrations()` can undo this run.
   * Returns what was applied.
   */
  async applyMigrations(modules: ModuleMigrations[]): Promise<PlannedMigration[]> {
    const executor = this.connected();
    const applied = await this.applied();
    const batch = nextBatch(applied);
    const done: PlannedMigration[] = [];

    for (const item of this.pending(modules, applied)) {
      const planned = await this.plan(item, 'up');

      await executor.transaction().execute(async (trx) => {
        await runStatements(trx, planned.statements);
        await recordApplied(trx, item.module, item.migration, batch);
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
    const applied = await this.applied();
    const last = lastBatch(applied);

    const lastBatchItems = this.inSequence(modules, applied).filter(
      (item) => this.batchOf(applied, item) === last,
    );

    return this.revert(lastBatchItems);
  }

  /**
   * Reverts all applied migrations of the given modules, newest first,
   * using their `down`. Returns what was reverted.
   */
  async dropMigrations(modules: ModuleMigrations[]): Promise<PlannedMigration[]> {
    return this.revert(this.inSequence(modules, await this.applied()));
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

  private buildMigrationSequence(modules: ModuleMigrations[]): SequencedMigration[] {
    return buildMigrationSequence(modules);
  }

  /** The recorded migrations (creates the tracking table if needed). */
  private async applied(): Promise<AppliedMap> {
    const executor = this.connected();

    await ensureTrackingTable(executor, this.dialect);

    return appliedMigrations(executor);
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
  private async revert(items: SequencedMigration[]): Promise<PlannedMigration[]> {
    const executor = this.connected();
    const reverted: PlannedMigration[] = [];

    for (const item of [...items].reverse()) {
      const planned = await this.plan(item, 'down');

      await executor.transaction().execute(async (trx) => {
        await runStatements(trx, planned.statements);
        await forgetApplied(trx, item.module, item.migration);
      });

      reverted.push(planned);
    }

    return reverted;
  }

  /** Records the migration's operations and compiles them to native SQL. */
  private async plan(item: SequencedMigration, direction: 'up' | 'down'): Promise<PlannedMigration> {
    const run = direction === 'up' ? item.migration.up : item.migration.down;

    if (!run) {
      throw new Error(`${item.module}/${item.migration.id} has no down() and can't be reverted.`);
    }

    const operations = await recordOperations(run.bind(item.migration));
    const executor = this.connected();

    return {
      module: item.module,
      id: item.migration.id,
      version: item.migration.version,
      statements: operations.map((operation) =>
        compileOperation(executor, this.dialect, operation),
      ),
    };
  }
}

async function runStatements(executor: Kysely<any>, statements: CompiledQuery[]): Promise<void> {
  for (const statement of statements) {
    await executor.executeQuery(statement);
  }
}
