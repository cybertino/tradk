import type { AnyColumn, ReferenceAction } from './columnSchema.js';
import type { AnyTableClass, TableOf } from './tableClass.js';
import type { ColumnsOf } from './types.js';

/**
 * Table-level constraints and indexes. They're created with the table's
 * methods and read back with `getTableConfig(table)`:
 *
 *   orders.primaryKey([orders.orderId, orders.productId]);
 *   orders.index([orders.customerId]);
 *   orders.foreignKey([orders.customerId], () => [customers.id]);
 */

export type Columns = [AnyColumn, ...AnyColumn[]];

export class PrimaryKey {
  readonly kind = 'primaryKey';
  constructor(
    readonly columns: Columns,
    readonly name?: string,
  ) {}
}

export class Index {
  readonly kind = 'index';
  constructor(
    readonly columns: Columns,
    readonly isUnique: boolean,
    readonly name?: string,
  ) {}
}

export interface UniqueOptions {
  /** Two rows with `null` in the same columns are equal too. By default, `null` is never equal to another. */
  nullsNotDistinct?: boolean;
}

export class UniqueConstraint {
  readonly kind = 'unique';
  constructor(
    readonly columns: Columns,
    readonly name?: string,
    readonly options: UniqueOptions = {},
  ) {}
}

export interface ForeignKeyOptions {
  name?: string;
  onDelete?: ReferenceAction;
  onUpdate?: ReferenceAction;
}

export class ForeignKey {
  readonly kind = 'foreignKey';
  constructor(
    readonly columns: Columns,
    /**
     * The referenced columns, or a model (its primary key, or the columns
     * picked by `pick`). Lazy, so it can point to models / tables of files
     * that aren't loaded yet.
     */
    readonly references: () => Columns | AnyTableClass,
    readonly options: ForeignKeyOptions = {},
    /** Picks the referenced columns from the target model's columns. */
    readonly pick?: (columns: any) => AnyColumn | Columns,
  ) {}
}

export type TableConstraint =
  PrimaryKey | Index | UniqueConstraint | ForeignKey;

// ---------------------------------------------------------------------------
// Helpers for a table class's `constraints()` method
// ---------------------------------------------------------------------------
//
//   protected constraints() {
//     return [
//       primaryKey([this.storeId, this.number]),
//       index([this.customerId, this.placedAt]),
//       foreignKey([this.storeId, this.orderNumber], () => Orders),
//     ];
//   }
//
// Constraints have no names here: names only matter for migrations, which
// generate them by convention so they're consistent across all tables.

type ColumnOrColumns = AnyColumn | Columns;

const toColumns = (value: ColumnOrColumns): Columns =>
  Array.isArray(value) ? value : [value];

/** Composite primary key. (For one column, use `.primaryKey()` on the column.) */
export function primaryKey(columns: ColumnOrColumns): PrimaryKey {
  return new PrimaryKey(toColumns(columns));
}

/** Index on one or more columns. */
export function index(columns: ColumnOrColumns): Index {
  return new Index(toColumns(columns), false);
}

/** Unique index on one or more columns. */
export function uniqueIndex(columns: ColumnOrColumns): Index {
  return new Index(toColumns(columns), true);
}

/** Unique constraint on one or more columns. */
export function unique(
  columns: ColumnOrColumns,
  options?: UniqueOptions,
): UniqueConstraint {
  return new UniqueConstraint(toColumns(columns), undefined, options);
}

/** `onDelete` / `onUpdate` for `foreignKey()` (the name is generated). */
export type ForeignKeyActions = Omit<ForeignKeyOptions, 'name'>;

/**
 * Composite foreign key. Points to the target table's primary key, or to
 * the columns you pick:
 *
 *   foreignKey([this.storeId, this.orderNumber], () => Orders)
 *   foreignKey([this.storeId, this.orderNumber], () => Orders, (o) => [o.storeId, o.number])
 *
 * The target is a thunk so it can be a table defined later or in a file
 * that imports this one. (For one column, `.references(() => Customers)` on
 * the column is shorter.)
 */
export function foreignKey<TTarget extends AnyTableClass>(
  columns: ColumnOrColumns,
  target: () => TTarget,
  options?: ForeignKeyActions,
): ForeignKey;
export function foreignKey<TTarget extends AnyTableClass>(
  columns: ColumnOrColumns,
  target: () => TTarget,
  pick: (target: ColumnsOf<TableOf<TTarget>>) => ColumnOrColumns,
  options?: ForeignKeyActions,
): ForeignKey;
export function foreignKey(
  columns: ColumnOrColumns,
  target: () => AnyTableClass,
  pickOrOptions?: ((target: any) => ColumnOrColumns) | ForeignKeyActions,
  options?: ForeignKeyActions,
): ForeignKey {
  return typeof pickOrOptions === 'function'
    ? new ForeignKey(toColumns(columns), target, options, pickOrOptions)
    : new ForeignKey(toColumns(columns), target, pickOrOptions);
}
