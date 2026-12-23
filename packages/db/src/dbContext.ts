import { sql, type Kysely } from 'kysely';
import type { DbRuntime, Dialect } from './dialect.js';
import { DeleteBuilder } from './queryBuilders/deleteQuery.js';
import { InsertBuilder, UpsertBuilder } from './queryBuilders/insertQuery.js';
import {
  createQuery,
  type Query,
  type QueryTable,
} from './queryBuilders/query.js';
import { UpdateBuilder } from './queryBuilders/updateQuery.js';
import {
  toTable,
  type AnyTableClass,
  type TableClassOf,
  type TableOf,
  type TableSource,
} from './tableClass.js';

/** Gives each savepoint a name of its own. */
let savepoints = 0;

/** Table classes, and the classes that stand for them in a context. */
export type TableReplacements = ReadonlyMap<AnyTableClass, AnyTableClass>;

/**
 * Entry point for queries. It knows nothing about tables or models: every
 * operation takes its types from the model / table passed to it, so any
 * function can accept a `DbContext` and pass it along.
 *
 * Created by a database driver (e.g. `usePostgres(...).createContext()` in
 * `@tradk/postgres`); the engine behind it is an implementation detail.
 */
export class DbContext {
  private readonly runtime: DbRuntime;
  private readonly tables: TableReplacements;

  /**
   * @internal Use a database package's factory to create one (e.g. `usePostgres(...).createContext()`).
   * See `DbDriver.createContext()` for `tables`.
   */
  constructor(
    executor: Kysely<any>,
    dialect: Dialect,
    tables: TableReplacements = new Map(),
  ) {
    this.runtime = { executor, dialect };
    this.tables = tables;
  }

  /** The dialect of the database in use (native types, value conversion). */
  get dialect(): Dialect {
    return this.runtime.dialect;
  }

  /**
   * Reads data from a table or model, as one chain:
   *
   *   await db.query(Customer).where((c) => eq(c.id, id)).with({ orders: true }).first()
   *   await db.query(Order)
   *     .join(Customer, (o, c) => eq(o.customerId, c.id))
   *     .select((o, c) => ({ orderId: o.id, customerName: c.name }))
   */
  query<S extends TableSource>(
    source: S,
  ): Query<[QueryTable<TableOf<S>, false>], TableClassOf<S>> {
    return createQuery(this.runtime, this.resolve(source));
  }

  /** Accepts a table or a model: `db.insert(Customer)`. */
  insert<T extends TableSource>(target: T): InsertBuilder<TableOf<T>> {
    return new InsertBuilder(this.runtime, this.tableOf(target));
  }

  /**
   * Inserts rows, or updates them if they already exist (by primary key,
   * or the columns given to `.on()`): `db.upsert(Customer).values({ id, name })`.
   */
  upsert<T extends TableSource>(target: T): UpsertBuilder<TableOf<T>> {
    return new UpsertBuilder(this.runtime, this.tableOf(target));
  }

  /** Accepts a table or a model: `db.update(Customer)`. */
  update<T extends TableSource>(target: T): UpdateBuilder<TableOf<T>> {
    return new UpdateBuilder(this.runtime, this.tableOf(target));
  }

  /** Accepts a table or a model: `db.delete(Customer).where((c) => eq(c.id, id))`. */
  delete<T extends TableSource>(target: T): DeleteBuilder<TableOf<T>> {
    return new DeleteBuilder(this.runtime, this.tableOf(target));
  }

  /**
   * Runs `fn` in a transaction. `tx` is a `DbContext` too, so functions
   * just receive it and pass it along. If this context is already a
   * transaction, `fn` joins it.
   */
  async transaction<T>(fn: (tx: DbContext) => Promise<T>): Promise<T> {
    const { executor, dialect } = this.runtime;
    if (executor.isTransaction) return fn(this);
    return executor
      .transaction()
      .execute((trx) => fn(new DbContext(trx, dialect, this.tables)));
  }

  /**
   * Runs `fn` in a savepoint of this transaction: if it throws, only what
   * `fn` changed is undone, and the error is thrown on. Outside a
   * transaction, `fn` runs in a transaction of its own.
   */
  async savepoint<T>(fn: (tx: DbContext) => Promise<T>): Promise<T> {
    const { executor } = this.runtime;

    if (!executor.isTransaction) {
      return this.transaction(fn);
    }

    const name = sql.id(`tradk_savepoint_${++savepoints}`);

    await sql`savepoint ${name}`.execute(executor);

    try {
      const result = await fn(this);

      await sql`release savepoint ${name}`.execute(executor);

      return result;
    } catch (error) {
      await sql`rollback to savepoint ${name}`.execute(executor);

      throw error;
    }
  }

  /** The class that stands for `source` here, typed as `source`. */
  private resolve<S extends TableSource>(source: S): S {
    const replaced = this.tables.get(source as AnyTableClass);

    return (replaced ?? source) as S;
  }

  private tableOf<T extends TableSource>(target: T): TableOf<T> {
    return toTable(this.resolve(target));
  }

  /** Closes the connection pool. */
  destroy(): Promise<void> {
    return this.runtime.executor.destroy();
  }
}
