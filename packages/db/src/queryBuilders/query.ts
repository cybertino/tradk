import { sql as kyselySql } from 'kysely';
import type { DbRuntime } from '../dialect.js';
import type {
  AnyColumn,
  ColumnsOf,
  CompiledQuery,
  InferSelection,
  InferSelectModel,
  JoinNullableColumns,
  RowFrom,
  QueryFields,
  SelectedFields,
} from '../types.js';
import { isSqlExpression, type SqlExpression } from '../sql.js';
import {
  baseTable,
  getTableColumns,
  getTableName,
  type AnyTable,
} from '../tableSchema.js';
import {
  tableClassOf,
  toTable,
  type AnyTableClass,
  type RelationKeys,
  type TableClassOf,
  type TableOf,
  type TableSource,
} from '../tableClass.js';
import type { RelationTarget } from '../relations.js';
import { tableSource } from '../namespaces.js';
import {
  aliasedColumns,
  buildRow,
  checkFieldsFrom,
  columnRef,
  selectionOf,
} from '../internal/encoding.js';
import { flattenFields, type FlatField } from '../internal/fields.js';
import {
  decodeRelations,
  mergeWithTrees,
  relationSelections,
  type WithTree,
} from './withRelations.js';

/**
 * Reading data: one chain, started with `db.query(source)`. Awaiting it runs
 * the query and gives all rows; `.first()` gives one row or `undefined`.
 *
 *   await db.query(Customer)
 *   await db.query(Customer).where((c) => eq(c.id, id)).with({ orders: true }).first()
 *   await db.query(Customer).select((c) => ({ id: c.id, name: c.name }))
 *
 *   await db.query(Order)
 *     .join(Customer, (o, c) => eq(o.customerId, c.id))
 *     .select((o, c) => ({ orderId: o.id, customerName: c.name }))
 *     .where((o, c) => eq(o.status, 'paid'))
 *
 * Callbacks get one argument per table, in join order: that table's columns.
 * `.with()` loads relations of a model as nested objects; `.join()` /
 * `.select()` produce flat rows. The two don't mix, so `.with()` is only
 * available before `.join()` / `.select()` and vice versa.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A table in the query, and whether its row may be missing (left join). */
export interface QueryTable<
  TTable extends AnyTable = AnyTable,
  TNullable extends boolean = boolean,
> {
  table: TTable;
  nullable: TNullable;
}

/** The callback arguments: each table's columns, in join order. */
export type ColumnArgs<TTables extends QueryTable[]> = {
  [I in keyof TTables]: TTables[I] extends QueryTable<infer T, infer N>
    ? N extends true
      ? JoinNullableColumns<ColumnsOf<T>>
      : ColumnsOf<T>
    : never;
};

type Instance<C extends AnyTableClass> = InstanceType<C>;
type ModelRow<C extends AnyTableClass> = InferSelectModel<TableOf<C>>;

/**
 * `.with()` config: which relations to load. `true` loads the related rows;
 * `{ with: { ... } }` loads them with their own relations, to any depth.
 *
 *   { orders: true }
 *   { orders: { with: { customer: true } } }
 */
export type WithConfig<C extends AnyTableClass> = {
  [K in RelationKeys<Instance<C>>]?:
    true | { with?: WithConfig<RelationTarget<Instance<C>[K]>> };
};

/**
 * Rejects keys that aren't relations, at every level (excess-property
 * checks don't apply to inferred type parameters).
 */
export type ExactWith<C extends AnyTableClass, TWith> = {
  [K in keyof TWith]: K extends RelationKeys<Instance<C>>
    ? TWith[K] extends { with: infer TNested }
      ? { with: ExactWith<RelationTarget<Instance<C>[K]>, TNested> }
      : TWith[K]
    : never;
};

/** Wraps a related row as the relation loads it: row, row | null, or row[]. */
type WrapRelation<R, TRow> = R extends { kind: 'many' }
  ? TRow[]
  : R extends { _: { nullable: true } }
    ? TRow | null
    : TRow;

/**
 * One row of model `C` with the relations in `TWith`. A single mapped type,
 * because recursive types are only deferred inside those.
 */
export type InferModelResult<C extends AnyTableClass, TWith> = {
  [
    K in
      | Exclude<keyof ModelRow<C>, '~table'>
      | (keyof TWith & RelationKeys<Instance<C>>)
  ]: K extends RelationKeys<Instance<C>>
    ? WrapRelation<
        Instance<C>[K],
        InferModelResult<
          RelationTarget<Instance<C>[K]>,
          K extends keyof TWith
            ? TWith[K] extends { with: infer TNested }
              ? TNested
              : {}
            : {}
        >
      >
    : K extends keyof ModelRow<C>
      ? ModelRow<C>[K]
      : never;
} & RowFrom<C['tableName']>;

/** The type of one result row. */
export type QueryRow<
  TTables extends QueryTable[],
  TModel extends AnyTableClass | null,
  TSelection extends QueryFields | undefined,
  TWith,
> = TSelection extends QueryFields
  ? InferSelection<TSelection>
  : TModel extends AnyTableClass
    ? InferModelResult<TModel, TWith>
    : InferSelection<ColumnsOf<TTables[0]['table']>>;

/** Combines relations from several `.with()` calls. */
type MergeWith<TWith, TNew> = TWith extends undefined ? TNew : TWith & TNew;

export type OrderDirection = 'asc' | 'desc';

type JoinType = 'inner' | 'left';

/** A column, or a callback picking one from the query's tables. */
type ColumnPick<TTables extends QueryTable[]> =
  AnyColumn | ((...columns: ColumnArgs<TTables>) => AnyColumn);

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

interface SourceConfig {
  table: AnyTable;
  /** SQL alias; the table name unless the table appears more than once. */
  alias: string;
  /** Columns passed to callbacks (aliased if `alias` isn't the table name). */
  columns: Record<string, AnyColumn>;
  join?: { type: JoinType; on: SqlExpression };
}

/** Collected query state that is compiled to SQL. */
export interface QueryConfig {
  model: AnyTableClass | null;
  sources: SourceConfig[];
  fields?: SelectedFields;
  /** What else `select()` picks, by key: SQL. */
  expressions?: [key: string, expression: SqlExpression][];
  with: WithTree;
  where: SqlExpression[];
  orderBy: { column: AnyColumn; direction: OrderDirection }[];
  groupBy: AnyColumn[];
  limit?: number;
  offset?: number;
  /** Set by `forUpdate()`. */
  lock?: { skipLocked?: boolean };
}

function addSource(
  sources: SourceConfig[],
  table: AnyTable,
  join?: SourceConfig['join'],
): SourceConfig[] {
  const name = getTableName(table);
  const repeated = sources.some((s) => baseTable(s.table) === baseTable(table));
  const alias = repeated ? `${name}_${sources.length}` : name;
  return [
    ...sources,
    {
      table,
      alias,
      columns: repeated
        ? aliasedColumns(table, alias)
        : (getTableColumns(table) as Record<string, AnyColumn>),
      join,
    },
  ];
}

// ---------------------------------------------------------------------------
// Query
// ---------------------------------------------------------------------------

export class Query<
  TTables extends QueryTable[],
  TModel extends AnyTableClass | null,
  TSelection extends QueryFields | undefined = undefined,
  /** Relations to load; `undefined` until `.with()` is called. */
  TWith = undefined,
> implements PromiseLike<QueryRow<TTables, TModel, TSelection, TWith>[]> {
  /**
   * Type-only record of the builder's state, so e.g. a query with `.with()`
   * isn't accepted where `.select()` requires "no relations yet".
   */
  declare readonly _state: { selection: TSelection; with: TWith };

  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly config: QueryConfig,
  ) {}

  /** Inner join: only rows with a match in `target`. */
  join<S extends TableSource>(
    this: Query<TTables, TModel, undefined, undefined>,
    target: S,
    on: (
      ...columns: ColumnArgs<[...TTables, QueryTable<TableOf<S>, false>]>
    ) => SqlExpression,
  ): Query<[...TTables, QueryTable<TableOf<S>, false>], null> {
    return this.addJoin('inner', target, on);
  }

  /** Left join: all rows, with `target`'s columns `null` when there's no match. */
  leftJoin<S extends TableSource>(
    this: Query<TTables, TModel, undefined, undefined>,
    target: S,
    on: (
      ...columns: ColumnArgs<[...TTables, QueryTable<TableOf<S>, true>]>
    ) => SqlExpression,
  ): Query<[...TTables, QueryTable<TableOf<S>, true>], null> {
    return this.addJoin('left', target, on);
  }

  /**
   * Picks the fields of each row, from any of the query's tables. SQL gives what the database's driver does, so the
   * type is up to who writes it: `count: sql<number>`cast(count(*) as integer)``.
   */
  select<TFields extends QueryFields>(
    this: Query<TTables, TModel, undefined, undefined>,
    fields: (...columns: ColumnArgs<TTables>) => TFields,
  ): Query<TTables, TModel, TFields> {
    const picked = Object.entries(
      fields(...(this.columnArgs() as ColumnArgs<TTables>)),
    );

    this.config.expressions = picked.filter(
      (entry): entry is [string, SqlExpression] => isSqlExpression(entry[1]),
    );
    this.config.fields = Object.fromEntries(
      picked.filter(([, value]) => !isSqlExpression(value)),
    ) as SelectedFields;

    return this as unknown as Query<TTables, TModel, TFields>;
  }

  /**
   * Loads relations of the model as nested objects:
   * `.with({ orders: { with: { customer: true } } })`.
   */
  with<
    TModelClass extends AnyTableClass,
    const TNewWith extends WithConfig<TModelClass>,
  >(
    this: Query<[QueryTable<any, false>], TModelClass, undefined, any>,
    relations: TNewWith & ExactWith<TModelClass, TNewWith>,
  ): Query<TTables, TModel, undefined, MergeWith<TWith, TNewWith>> {
    this.config.with = mergeWithTrees(this.config.with, relations as WithTree);

    return this as unknown as Query<
      TTables,
      TModel,
      undefined,
      MergeWith<TWith, TNewWith>
    >;
  }

  /** Filters rows. Several `where()` calls are combined with AND. */
  where(
    condition:
      SqlExpression | ((...columns: ColumnArgs<TTables>) => SqlExpression),
  ): this {
    this.config.where.push(
      typeof condition === 'function'
        ? (condition as (...c: unknown[]) => SqlExpression)(
            ...this.columnArgs(),
          )
        : condition,
    );
    return this;
  }

  /** `orderBy((o) => o.createdAt, 'desc')` or `orderBy(column)`. */
  orderBy(
    column: ColumnPick<TTables>,
    direction: OrderDirection = 'asc',
  ): this {
    this.config.orderBy.push({ column: this.pick(column), direction });
    return this;
  }

  groupBy(...columns: ColumnPick<TTables>[]): this {
    this.config.groupBy.push(...columns.map((c) => this.pick(c)));
    return this;
  }

  limit(limit: number): this {
    this.config.limit = limit;
    return this;
  }

  offset(offset: number): this {
    this.config.offset = offset;
    return this;
  }

  /**
   * Locks the rows until the transaction ends: others that change or lock them
   * wait, and get them as they are then. Use it before a change that depends on
   * what was read. Sort by id when locking several rows, so transactions don't
   * wait for each other forever.
   *
   * With `skipLocked`, rows that others have locked are left out instead of
   * waited for: e.g. for workers that each take other rows of a queue. Where
   * the database can't, they're waited for, so it only saves time.
   */
  forUpdate(options: { skipLocked?: boolean } = {}): this {
    this.config.lock = options;
    return this;
  }

  private rowLock({ skipLocked }: { skipLocked?: boolean }): string {
    const { rowLock, skipLocked: skip } = this.runtime.dialect;

    return skipLocked && skip ? `${rowLock} ${skip}` : rowLock;
  }

  /** Runs the query for one row: the first match, or `undefined`. */
  async first(): Promise<
    QueryRow<TTables, TModel, TSelection, TWith> | undefined
  > {
    this.config.limit = 1;
    return (await this.execute())[0];
  }

  /** @internal For `inArray()`. */
  toSubquery(): any {
    const { fields = {}, expressions = [] } = this.config;

    if (Object.keys(fields).length + expressions.length !== 1) {
      throw new Error(
        'A query in a condition has to select exactly one field.',
      );
    }

    return this.build().query;
  }

  toSQL(): CompiledQuery {
    const { sql, parameters } = this.build().query.compile();
    return { sql, params: [...parameters] };
  }

  async execute(): Promise<QueryRow<TTables, TModel, TSelection, TWith>[]> {
    const { query, fields } = this.build();
    const rows = (await query.execute()) as Record<string, unknown>[];

    return rows.map(
      (row) =>
        this.decodeRow(fields, row) as QueryRow<
          TTables,
          TModel,
          TSelection,
          TWith
        >,
    );
  }

  then<TOk = QueryRow<TTables, TModel, TSelection, TWith>[], TErr = never>(
    onFulfilled?:
      | ((
          value: QueryRow<TTables, TModel, TSelection, TWith>[],
        ) => TOk | PromiseLike<TOk>)
      | null,
    onRejected?: ((reason: unknown) => TErr | PromiseLike<TErr>) | null,
  ): Promise<TOk | TErr> {
    return this.execute().then(onFulfilled, onRejected);
  }

  // -------------------------------------------------------------------------

  private columnArgs(): Record<string, AnyColumn>[] {
    return this.config.sources.map((s) => s.columns);
  }

  private pick(
    column: AnyColumn | ((...columns: any[]) => AnyColumn),
  ): AnyColumn {
    return typeof column === 'function' ? column(...this.columnArgs()) : column;
  }

  private addJoin(
    type: JoinType,
    target: TableSource,
    on: (...columns: any[]) => SqlExpression,
  ): any {
    const sources = addSource(this.config.sources, toTable(target));
    sources[sources.length - 1]!.join = {
      type,
      on: on(...sources.map((s) => s.columns)),
    };
    this.config.sources = sources;
    this.config.model = null;
    return this;
  }

  /** The row's fields, plus its relations when `.with()` was called. */
  private decodeRow(
    fields: FlatField[],
    row: Record<string, unknown>,
  ): Record<string, unknown> {
    const result = buildRow(fields, row, this.runtime);

    for (const [key] of this.config.expressions ?? []) {
      result[key] = row[key];
    }

    if (!this.hasRelations()) {
      return result;
    }

    return {
      ...result,
      ...decodeRelations(
        this.runtime,
        this.config.model!,
        this.config.with,
        row,
      ),
    };
  }

  private hasRelations(): boolean {
    return Object.keys(this.config.with).length > 0;
  }

  /** Select-list subqueries for the relations of `.with()`. */
  private relationSelections() {
    if (!this.hasRelations()) {
      return [];
    }

    return relationSelections(
      this.runtime,
      this.config.model!,
      this.config.with,
      this.config.sources[0]!.alias,
    );
  }

  private build() {
    const { sources, where, orderBy, groupBy, limit, offset } = this.config;

    const fields = flattenFields(this.config.fields ?? sources[0]!.columns);
    checkFieldsFrom(
      fields,
      sources.map((s) => s.table),
    );

    const from = (s: SourceConfig) =>
      tableSource(this.runtime.dialect, s.table, s.alias);

    let query: any = this.runtime.executor.selectFrom(from(sources[0]!));
    for (const source of sources.slice(1)) {
      const { type, on } = source.join!;
      const method = type === 'left' ? 'leftJoin' : 'innerJoin';
      query = query[method](from(source), (join: any) =>
        join.on((eb: any) => on.build(eb, this.runtime)),
      );
    }
    query = query.select(selectionOf(fields));

    const { expressions = [] } = this.config;

    if (expressions.length > 0) {
      query = query.select((eb: any) =>
        expressions.map(([key, expression]) =>
          expression.build(eb, this.runtime).as(key),
        ),
      );
    }

    const relations = this.relationSelections();

    if (relations.length > 0) {
      query = query.select(relations);
    }

    if (where.length > 0) {
      query = query.where((eb: any) =>
        where.length === 1
          ? where[0]!.build(eb, this.runtime)
          : eb.and(where.map((w) => w.build(eb, this.runtime))),
      );
    }
    for (const item of orderBy) {
      query = query.orderBy(
        kyselySql.ref(columnRef(item.column)),
        item.direction,
      );
    }
    if (groupBy.length > 0) {
      query = query.groupBy(groupBy.map((c) => kyselySql.ref(columnRef(c))));
    }
    if (limit !== undefined) query = query.limit(limit);
    if (offset !== undefined) query = query.offset(offset);
    if (this.config.lock) {
      query = query.modifyEnd(kyselySql.raw(this.rowLock(this.config.lock)));
    }

    return { query, fields };
  }
}

/** Starts a query from a table or model (used by `db.query()`). */
export function createQuery<S extends TableSource>(
  runtime: DbRuntime,
  source: S,
): Query<[QueryTable<TableOf<S>, false>], TableClassOf<S>> {
  return new Query(runtime, {
    model: tableClassOf(source),
    sources: addSource([], toTable(source)),
    with: {},
    where: [],
    orderBy: [],
    groupBy: [],
  });
}
