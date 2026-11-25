import type { SqlExpression } from './types.js';
import type { AnyTable } from './tableSchema.js';
import type { AnyTableClass } from './tableClass.js';

// ---------------------------------------------------------------------------
// Type-level column state
// ---------------------------------------------------------------------------

/**
 * Compile-time information about a column. It only exists in types
 * (`declare readonly _`), and modifiers like `notNull()` narrow it.
 */
export interface ColumnTypeConfig<V = unknown> {
  /** The TypeScript type of the column's value. */
  data: V;
  notNull: boolean;
  hasDefault: boolean;
  isPrimaryKey: boolean;
}

export type NotNull<T extends AnyColumn> = T & { readonly _: { notNull: true } };
export type HasDefault<T extends AnyColumn> = T & {
  readonly _: { hasDefault: true };
};
export type IsPrimaryKey<T extends AnyColumn> = NotNull<T> & {
  readonly _: { isPrimaryKey: true };
};
/** Overrides the value type, e.g. `jsonb().$type<Settings>()`. */
export type $Type<T extends AnyColumn, TData> = T & {
  readonly _: { $type: TData };
};

// ---------------------------------------------------------------------------
// Runtime column config
// ---------------------------------------------------------------------------

export type ReferenceAction =
  | 'cascade'
  | 'restrict'
  | 'no action'
  | 'set null'
  | 'set default';

export interface ColumnReference {
  /** The referenced column, or a model (its primary key). */
  ref: () => AnyColumn | AnyTableClass;
  onDelete?: ReferenceAction;
  onUpdate?: ReferenceAction;
}

export interface ColumnConfig<V = unknown> {
  /** Database column name. Defaults to the key in `defineTable()`. */
  name?: string;
  nativeType: string;
  notNull: boolean;
  primaryKey: boolean;
  unique: boolean;
  uniqueName?: string;
  hasDefault: boolean;
  default?: V | SqlExpression;
  defaultFn?: () => V | SqlExpression;
  onUpdateFn?: () => V | SqlExpression;
  references?: ColumnReference;
  /** Converts a value from the driver (e.g. pg returns `numeric` as a string). Set by dialect packages. */
  fromDriver?: (value: unknown) => V;
  /** Converts a value before it's sent to the driver. Set by dialect packages. */
  toDriver?: (value: V) => unknown;
}

// ---------------------------------------------------------------------------
// Column
// ---------------------------------------------------------------------------

export class ColumnSchema<V = unknown> {
  declare readonly _: ColumnTypeConfig<V>;

  readonly config: ColumnConfig<V>;

  /** The table this column belongs to. Set by `defineTable()`. */
  table?: AnyTable;

  constructor(nativeType: string, name?: string) {
    this.config = {
      name,
      nativeType,
      notNull: false,
      primaryKey: false,
      unique: false,
      hasDefault: false,
    };
  }

  /** Database column name (available after `defineTable()`). */
  get name(): string {
    return this.config.name ?? '';
  }

  notNull(): NotNull<this> {
    this.config.notNull = true;
    return this as NotNull<this>;
  }

  /** Marks the column as the primary key. Implies `notNull()`. */
  primaryKey(): IsPrimaryKey<this> {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this as IsPrimaryKey<this>;
  }

  unique(name?: string): this {
    this.config.unique = true;
    this.config.uniqueName = name;
    return this;
  }

  /** Database-side default (`DEFAULT ...`). */
  default(value: this['_']['data'] | SqlExpression): HasDefault<this> {
    this.config.hasDefault = true;
    this.config.default = value;
    return this as HasDefault<this>;
  }

  /** App-side default, computed on insert when no value is given. */
  $defaultFn(fn: () => this['_']['data'] | SqlExpression): HasDefault<this> {
    this.config.hasDefault = true;
    this.config.defaultFn = fn;
    return this as HasDefault<this>;
  }

  /** App-side value computed on every update (e.g. `updatedAt`). */
  $onUpdateFn(fn: () => this['_']['data'] | SqlExpression): HasDefault<this> {
    this.config.hasDefault = true;
    this.config.onUpdateFn = fn;
    return this as HasDefault<this>;
  }

  /**
   * Foreign key to another model's primary key, or to a specific column:
   *
   *   customerId = uuid().references(() => Customer)
   *   customerEmail = varchar().references(() => columnsOf(Customer).email)
   *
   * The callback is lazy so models can reference each other (and
   * themselves), and its return type is deliberately loose so it doesn't
   * create a type cycle between them.
   */
  references(
    ref: () => AnyColumn | AnyTableClass,
    actions: Omit<ColumnReference, 'ref'> = {},
  ): this {
    this.config.references = { ref, ...actions };
    return this;
  }

  /** Narrows the TypeScript value type without changing the SQL type. */
  $type<TData>(): $Type<this, TData> {
    return this as $Type<this, TData>;
  }

  /** @internal Called by `defineTable()`. */
  bind(table: AnyTable, key: string): void {
    this.table = table;
    this.config.name ??= key;
  }
}

export type AnyColumn = ColumnSchema<any>;

export class VarcharColumnSchema extends ColumnSchema<string> {
  constructor(
    public readonly length?: number,
    name?: string,
  ) {
    super('varchar', name);
  }
}
