import type { AnyColumn, ReferenceAction } from './columnSchema.js';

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
    /** Lazy, so it can point to tables of files that aren't loaded yet. */
    readonly references: () => Columns,
    readonly options: ForeignKeyOptions = {},
  ) {}
}

export type TableConstraint = PrimaryKey | Index | UniqueConstraint | ForeignKey;
