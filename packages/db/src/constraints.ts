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

export class UniqueConstraint {
  readonly kind = 'unique';
  constructor(
    readonly columns: Columns,
    readonly name?: string,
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

export type TableConstraint = PrimaryKey | Index | UniqueConstraint | ForeignKey;

// ---------------------------------------------------------------------------
// Field helpers for models: `byCustomer = index(this.customerId)`
// ---------------------------------------------------------------------------

type ColumnOrColumns = AnyColumn | Columns;

const toColumns = (value: ColumnOrColumns): Columns =>
  Array.isArray(value) ? value : [value];

/**
 * Composite primary key, as a model field:
 * `pk = primaryKey([this.orderId, this.productId])`.
 * (For one column, use `.primaryKey()` on the column.)
 */
export function primaryKey(columns: ColumnOrColumns, name?: string): PrimaryKey {
  return new PrimaryKey(toColumns(columns), name);
}

/**
 * Index, as a model field: `byCustomer = index(this.customerId)`.
 * Without a name, it's named after the table and field (`orders_byCustomer`).
 */
export function index(columns: ColumnOrColumns, name?: string): Index {
  return new Index(toColumns(columns), false, name);
}

/** Unique index, as a model field: `byNumber = uniqueIndex(this.number)`. */
export function uniqueIndex(columns: ColumnOrColumns, name?: string): Index {
  return new Index(toColumns(columns), true, name);
}

/** Unique constraint, as a model field: `uniqueNumber = unique([this.storeId, this.number])`. */
export function unique(columns: ColumnOrColumns, name?: string): UniqueConstraint {
  return new UniqueConstraint(toColumns(columns), name);
}

/**
 * Composite (or named) foreign key, as a model field. Points to the target
 * model's primary key, or to the columns you pick:
 *
 *   fkOrder = foreignKey([this.storeId, this.orderNumber], () => Order);
 *   fkOrder = foreignKey([this.storeId, this.orderNumber], () => Order, (o) => [o.storeId, o.number]);
 *
 * The target is a thunk so it can be a model defined later or in a file
 * that imports this one. (For one column, `.references(() => Customer)` on the
 * column is shorter.)
 */
export function foreignKey<TTarget extends AnyTableClass>(
  columns: ColumnOrColumns,
  target: () => TTarget,
  options?: ForeignKeyOptions,
): ForeignKey;
export function foreignKey<TTarget extends AnyTableClass>(
  columns: ColumnOrColumns,
  target: () => TTarget,
  pick: (target: ColumnsOf<TableOf<TTarget>>) => ColumnOrColumns,
  options?: ForeignKeyOptions,
): ForeignKey;
export function foreignKey(
  columns: ColumnOrColumns,
  target: () => AnyTableClass,
  pickOrOptions?: ((target: any) => ColumnOrColumns) | ForeignKeyOptions,
  options?: ForeignKeyOptions,
): ForeignKey {
  return typeof pickOrOptions === 'function'
    ? new ForeignKey(toColumns(columns), target, options, pickOrOptions)
    : new ForeignKey(toColumns(columns), target, pickOrOptions);
}
