import { ColumnSchema, type AnyColumn } from './columnSchema.js';
import { toTable, type AnyTableClass, type RelationKeys, type TableOf } from './tableClass.js';
import type { AnyTableExtension, ExtendedTableClass } from './tableExtension.js';
import {
  baseTable,
  getForeignKeyTarget,
  getPrimaryKey,
  getTableName,
  type AnyTable,
  type ColumnOfTable,
} from './tableSchema.js';

/**
 * Relations are fields of model classes. They point to the target MODEL
 * through a thunk, so models can reference each other (across files too)
 * and queries can nest `with` to any depth:
 *
 *   class Order extends Table(orders) {
 *     customer = one(() => Customer, orders.customerId); // join via its FK, or the target's primary key
 *   }
 *
 *   class Customer extends Table(customers) {
 *     orders = many(() => Order).inverseOf('customer'); // join taken from Order.customer
 *   }
 *
 * The thunks are only called when a query runs, after all models loaded.
 */

type NonEmpty<T> = [T, ...T[]];
type Columns = NonEmpty<AnyColumn>;

/**
 * What a relation points to: a model, or a package's extension of one, whose
 * rows then have the package's own columns:
 *
 *   product = one(() => ProductExt, this.productId);   // review.product.rev.rating
 */
export type RelationModel = AnyTableClass | AnyTableExtension;

type ModelOf<T extends RelationModel> = T extends AnyTableExtension
  ? ExtendedTableClass<T>
  : T extends AnyTableClass
    ? T
    : never;

/** Nullable unless every column is `notNull()`. */
type IsNullable<TColumns extends Columns> =
  TColumns[number]['_']['notNull'] extends true ? false : true;

/** Columns of the table of model class `C`. */
type ColumnsOfModel<C extends RelationModel> = NonEmpty<
  ColumnOfTable<ModelOf<C>['tableName']>
>;

/** A join: columns of this model's table, and matching columns of the target's. */
export interface Join {
  from: Columns;
  to: Columns;
}

/**
 * A join, or a callback that builds it from the target model's table (so
 * that table doesn't need to be imported). Called when relations resolve.
 */
export type JoinConfig<TTarget extends RelationModel = RelationModel> =
  | Join
  | ((target: TableOf<TTarget>) => Join);

/** Loads a single row of the target model (`TNullable`: may be missing). */
export class One<
  TTarget extends RelationModel = RelationModel,
  TNullable extends boolean = boolean,
> {
  readonly kind = 'one';
  declare readonly _: { target: TTarget; nullable: TNullable };

  constructor(
    readonly target: () => TTarget,
    readonly join: JoinConfig<any> | { foreignKey: Columns },
  ) {}

  /**
   * The join columns: from the foreign key of the given column(s), or from
   * the explicit join (calling the callback with the target's table).
   */
  resolveJoin(): Join {
    const target: AnyTable = toTable(this.target());

    if (typeof this.join === 'object' && 'foreignKey' in this.join) {
      const from = this.join.foreignKey;
      const table = from[0].table;
      const describe = from
        .map((c) => `${table ? getTableName(table) : '?'}.${c.name}`)
        .join(', ');
      const targetName = getTableName(target);
      const fkTarget = table && getForeignKeyTarget(table, from);

      if (fkTarget) {
        if (fkTarget.some((c) => c.table !== baseTable(target))) {
          throw new Error(`"${describe}" doesn't reference "${targetName}".`);
        }
        return { from, to: fkTarget as Columns };
      }

      // No foreign key: join to the target's primary key.
      const pk = getPrimaryKey(target);
      if (pk.length === 0) {
        throw new Error(
          `"${describe}" has no foreign key and "${targetName}" has no primary key ` +
            `to join on. Pass the join explicitly: { from, to }.`,
        );
      }
      if (pk.length !== from.length) {
        throw new Error(
          `"${describe}" has no foreign key, and its ${from.length} column(s) don't match ` +
            `the ${pk.length}-column primary key of "${targetName}". Pass the join explicitly: { from, to }.`,
        );
      }
      return { from, to: pk as Columns };
    }
    return resolveJoin(this.join, target);
  }
}

function resolveJoin(join: JoinConfig<any>, target: AnyTable): Join {
  return typeof join === 'function' ? join(target) : join;
}

/** One column or several (composite keys). */
type ColumnOrColumns<TName extends string> =
  | ColumnOfTable<TName>
  | NonEmpty<ColumnOfTable<TName>>;

/**
 * Loads all matching rows of the target model. The join is one of:
 * - explicit `{ from, to }`;
 * - `.inverseOf(key)`: taken from a `one()` on the target;
 * - `.through(fromColumn, toColumn)`: many-to-many via a join table.
 */
export class Many<TTarget extends RelationModel = RelationModel> {
  readonly kind = 'many';
  declare readonly _: { target: TTarget };

  constructor(
    readonly target: () => TTarget,
    readonly join:
      | { explicit: JoinConfig<any> }
      | { inverseOf: string }
      | { through: Join }
      | undefined,
  ) {}

  /** The explicit join, if any (calls the join callback with the target's table). */
  resolveExplicitJoin(): Join | undefined {
    return this.join && 'explicit' in this.join
      ? resolveJoin(this.join.explicit, toTable(this.target()))
      : undefined;
  }

  /**
   * Uses the target's `one()` relation `key` (pointing back to this model)
   * for the join, so it's only written once.
   */
  inverseOf(key: RelationKeys<InstanceType<ModelOf<TTarget>>> & string): Many<TTarget> {
    return new Many(this.target, { inverseOf: key });
  }

  /**
   * Many-to-many through a join table. Pass the join table's foreign key
   * column(s) pointing to this model, then those pointing to the target;
   * the join conditions come from their foreign keys (`.references()` or
   * the table's `foreignKey()`):
   *
   *   products = many(() => Product).through(orderItems.orderId, orderItems.productId);
   *
   * Both must be columns of the same table. No model is needed for the join
   * table; add one only if you want to load its own columns.
   */
  through<TJoinTable extends string>(
    from: ColumnOrColumns<TJoinTable>,
    to: ColumnOrColumns<NoInfer<TJoinTable>>,
  ): Many<TTarget> {
    return new Many(this.target, {
      through: { from: toColumns(from), to: toColumns(to) },
    });
  }
}

function toColumns(value: AnyColumn | Columns): Columns {
  return Array.isArray(value) ? value : [value];
}

export type AnyRelation = One<any, boolean> | Many<any>;

/** The model class a relation points to; an extension's has the extension's columns. */
export type RelationTarget<R> =
  R extends One<infer C, any> ? ModelOf<C> : R extends Many<infer C> ? ModelOf<C> : never;

/** The join, typed: `to` must be columns of the target model's table. */
type TypedJoin<TTarget extends RelationModel, TFrom extends Columns> = {
  from: TFrom;
  to: ColumnsOfModel<TTarget>;
};

/**
 * Many-to-one (or one-to-one): each row points to one row of `target`.
 *
 * Usually pass the linking column(s) of this model's table. The join is
 * taken from their foreign key (`.references()` or the table's
 * `foreignKey()`) or, if they have none, goes to the target's primary key:
 *
 *   one(() => Customer, orders.customerId)
 *   one(() => Shipment, [items.orderId, items.storeId])
 *
 * To join to other target columns, pass `{ from, to }`, or a callback
 * receiving the target's table:
 *
 *   one(() => Price, (prices) => ({ from: [products.sku], to: [prices.sku] }))
 */
export function one<TTarget extends RelationModel, TColumn extends AnyColumn>(
  target: () => TTarget,
  foreignKey: TColumn,
): One<TTarget, IsNullable<[TColumn]>>;
export function one<
  TTarget extends RelationModel,
  const TColumns extends Columns,
>(
  target: () => TTarget,
  foreignKey: TColumns,
): One<TTarget, IsNullable<TColumns>>;
export function one<
  TTarget extends RelationModel,
  const TFrom extends Columns,
>(
  target: () => TTarget,
  join:
    | TypedJoin<TTarget, TFrom>
    | ((target: TableOf<TTarget>) => TypedJoin<TTarget, TFrom>),
): One<TTarget, IsNullable<TFrom>>;
export function one(
  target: () => RelationModel,
  join: AnyColumn | Columns | JoinConfig<any>,
): One<any, boolean> {
  if (join === undefined || (Array.isArray(join) && join.some((c) => !c))) {
    throw new Error(
      'one(): the join column is undefined. Declare relations after the columns they use.',
    );
  }
  if (join instanceof ColumnSchema) {
    return new One(target, { foreignKey: [join] });
  }
  if (Array.isArray(join)) {
    return new One(target, { foreignKey: join });
  }
  return new One(target, join);
}

/**
 * One-to-many: each row has many rows of `target`. Give the join (object
 * or callback, as in `one()`), or call `.inverseOf('relationOnTarget')` /
 * `.through(...)` instead.
 */
export function many<TTarget extends RelationModel>(
  target: () => TTarget,
  join?:
    | TypedJoin<TTarget, Columns>
    | ((target: TableOf<TTarget>) => TypedJoin<TTarget, Columns>),
): Many<TTarget> {
  return new Many(target, join ? { explicit: join } : undefined);
}

export function isRelation(value: unknown): value is AnyRelation {
  return value instanceof One || value instanceof Many;
}
