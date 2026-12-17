import { ColumnSchema, type AnyColumn } from './columnSchema.js';
import type { OrderDirection } from './queryBuilders/query.js';
import { isRelation, One, type AnyRelation, type Many } from './relations.js';
import {
  ForeignKey,
  Index,
  PrimaryKey,
  UniqueConstraint,
  type TableConstraint,
} from './constraints.js';
import {
  baseTable,
  defineTable,
  getForeignKeyTarget,
  getTableColumns,
  getTableName,
  TableConstraintsKey,
  type AnyTable,
  type BoundColumns,
  type DefinedTable,
} from './tableSchema.js';
import {
  extensionTable,
  getExtendedFrom,
  isTableExtension,
} from './internal/extensionTables.js';
import type {
  AnyTableExtension,
  ExtendedTableClass,
} from './tableExtension.js';
import type {
  ColumnGroup,
  ColumnsOf,
  InferNewRow,
  InferSelectModel,
} from './types.js';

/**
 * A table is defined as a class: its fields are the columns and the
 * relations; indexes and table-level constraints come from a
 * `protected constraints()` method.
 *
 *   export class Order extends Table('orders') {
 *     id = uuid().primaryKey();
 *     customerId = uuid().notNull().references(() => Customer);
 *     status = varchar().notNull();
 *
 *     customer = one(() => Customer, this.customerId);
 *
 *     protected constraints() {
 *       return [index(this.customerId)];
 *     }
 *   }
 *
 * These classes are what queries are built from (`db.query(Order)`,
 * `db.insert(Order)`, ...). Classes are used because their types are named
 * and resolved lazily, so tables can reference each other (even
 * themselves) and relations can be nested to any depth.
 *
 * Declare relations after the columns they use (class fields are
 * initialised in order). Indexes and table-level constraints are returned
 * from a `protected constraints()` method; their names are only needed for
 * migrations, which generate them by convention.
 *
 * To add relations to a table from another package, extend its class. A
 * subclass shares its parent's table, so it may add relations but not
 * columns:
 *
 *   export class CustomerWithOrders extends Customer {
 *     orders = many(() => Order).inverseOf('customer');
 *   }
 */
export function Table<TName extends string>(name: TName) {
  abstract class BaseTable {
    /** The table name, in snake_case. */
    static readonly tableName: TName = name;
    /** The model's table, built from its column fields on first use. */
    static get table(): AnyTable {
      return describeTableClass(this as unknown as AnyTableClass).table;
    }
  }
  // Runtime-only marker (kept out of the class type, so consumers' .d.ts
  // files don't need to reference it).
  Object.defineProperty(BaseTable, TableBaseKey, { value: true });
  return BaseTable;
}

/** Marks the base classes created by `Table()`. */
export const TableBaseKey = Symbol.for('tradk:ModelBase');

/** Any model class (what `db.query()` etc. accept). */
export type AnyTableClass = (abstract new () => object) & {
  readonly tableName: string;
  readonly table: AnyTable;
};

/** The column fields of a model instance, and the groups of columns other packages added to it. */
export type TableClassColumns<I> = {
  // `& ColumnSchema<unknown>` (not `<any>`) satisfies the column constraint
  // without merging the value type with `any`.
  [
    K in keyof I as I[K] extends AnyColumn | ColumnGroup ? K : never
  ]: I[K] extends AnyColumn
    ? I[K] & ColumnSchema<unknown>
    : { [F in keyof I[K]]: I[K][F] & ColumnSchema<unknown> };
};

/** The relation field names of a model instance. */
export type RelationKeys<I> = {
  [K in keyof I]: I[K] extends AnyRelation ? K : never;
}[keyof I];

/** What queries accept: a table class, a table, or a package's extension of a table class. */
export type TableSource = AnyTable | AnyTableClass | AnyTableExtension;

/**
 * The table type of a model, derived from its column fields and the
 * extensions registered for it (`TableExtensions`).
 */
export type TableClassTable<C extends AnyTableClass> = DefinedTable<
  C['tableName'],
  BoundColumns<TableClassColumns<InstanceType<C>>, C['tableName']>
>;

/** The table class of a source; an extension's has the extension's columns, and no other package's. */
export type TableClassOf<T extends TableSource> = T extends AnyTableExtension
  ? ExtendedTableClass<T>
  : T extends AnyTableClass
    ? T
    : null;

/** A table, or the table of a table class or extension. */
export type TableOf<T extends TableSource> = T extends AnyTableExtension
  ? TableClassTable<ExtendedTableClass<T>>
  : T extends AnyTableClass
    ? TableClassTable<T>
    : T;

/** One row of a model or table: `type Customer = RowOf<typeof Customers>`. */
export type RowOf<T extends TableSource> = InferSelectModel<TableOf<T>>;

/**
 * A new row of a model or table, as plain values:
 * `type NewCustomer = NewRowOf<typeof Customers>`.
 */
export type NewRowOf<T extends TableSource> = InferNewRow<TableOf<T>>;

export function isTableClass(value: unknown): value is AnyTableClass {
  return typeof value === 'function' && TableBaseKey in value;
}

/** The table of a model or extension, or the table itself. */
export function toTable<T extends TableSource>(value: T): TableOf<T> {
  if (isTableExtension(value)) {
    return extensionTable(value) as TableOf<T>;
  }

  return (isTableClass(value) ? value.table : value) as TableOf<T>;
}

/** The table class of a source, which has its relations; `null` for a plain table. */
export function tableClassOf(source: TableSource): AnyTableClass | null {
  if (isTableExtension(source)) {
    return source.extendedTable;
  }

  return isTableClass(source) ? source : null;
}

/**
 * The columns of a model (or table), e.g. for references outside the
 * class: `columnsOf(Customer).email`.
 */
export function columnsOf<T extends TableSource>(
  source: T,
): ColumnsOf<TableOf<T>> {
  return getTableColumns(toTable(source)) as ColumnsOf<TableOf<T>>;
}

// ---------------------------------------------------------------------------
// Runtime: build a model's table from its fields
// ---------------------------------------------------------------------------

interface TableClassDescription {
  table: AnyTable;
  relations: Record<string, AnyRelation>;
}

const descriptions = new WeakMap<AnyTableClass, TableClassDescription>();

/** The class that directly extends `Table()` (the one that owns the table). */
function rootTableClass(model: AnyTableClass): AnyTableClass {
  let current = model;
  for (;;) {
    const parent = Object.getPrototypeOf(current);
    if (Object.prototype.hasOwnProperty.call(parent, TableBaseKey)) {
      return current;
    }
    current = parent;
  }
}

function isConstraint(value: unknown): value is TableConstraint {
  return (
    value instanceof PrimaryKey ||
    value instanceof Index ||
    value instanceof UniqueConstraint ||
    value instanceof ForeignKey
  );
}

/**
 * Reads a model's fields (by creating one instance) and builds its table.
 * Cached per class; a subclass reuses its root model's table.
 */
function describeTableClass(model: AnyTableClass): TableClassDescription {
  const cached = descriptions.get(model);
  if (cached) return cached;

  const instance = new (model as unknown as new () => object)();
  const columns: Record<string, AnyColumn> = {};
  const relations: Record<string, AnyRelation> = {};
  for (const [key, value] of Object.entries(instance)) {
    if (value instanceof ColumnSchema) columns[key] = value;
    else if (isRelation(value)) relations[key] = value;
    else if (isConstraint(value)) {
      throw new Error(
        `Table "${displayName(model)}": "${key}" is a constraint field. ` +
          `Return constraints from a \`protected constraints()\` method instead.`,
      );
    }
  }

  const root = rootTableClass(model);
  let table: AnyTable;

  if (root === model) {
    table = defineTable(model.tableName, columns);
    // Columns are bound to the table now, so constraints can be checked.
    for (const constraint of constraintsOf(instance)) {
      checkConstraintColumns(constraint, table, model);
      table[TableConstraintsKey].push(constraint);
    }
  } else {
    // A subclass shares the root's table; its column fields are fresh
    // objects with the same definitions, so bind them to that table.
    table = describeTableClass(root).table;
    const rootColumns = getTableColumns(table) as Record<string, AnyColumn>;
    for (const [key, column] of Object.entries(columns)) {
      if (!(key in rootColumns)) {
        throw new Error(
          `Table "${displayName(model)}" adds column "${key}". A class that extends "${displayName(root)}" ` +
            `shares its table, so it can only add relations.`,
        );
      }
      column.bind(table, key);
    }
  }

  const description = { table, relations };
  descriptions.set(model, description);
  return description;
}

/**
 * The constraints a table class returns from its `constraints()` method
 * (declared `protected` in the class; called here by the library).
 */
function constraintsOf(instance: object): TableConstraint[] {
  const method = (instance as { constraints?: unknown }).constraints;
  if (method === undefined) return [];
  if (typeof method !== 'function') {
    throw new Error(
      '`constraints` must be a method returning a list of constraints.',
    );
  }
  const result: unknown = method.call(instance);
  if (!Array.isArray(result) || !result.every(isConstraint)) {
    throw new Error(
      '`constraints()` must return a list of primaryKey() / index() / uniqueIndex() / unique() / foreignKey().',
    );
  }
  return result;
}

/** Checks that a constraint only uses columns of this table. */
function checkConstraintColumns(
  constraint: TableConstraint,
  table: AnyTable,
  model: AnyTableClass,
): void {
  for (const column of constraint.columns) {
    if (column?.table !== table) {
      throw new Error(
        `Table "${displayName(model)}": ${constraint.kind === 'index' ? 'an' : 'a'} ${constraint.kind} in constraints() uses a column ` +
          `that isn't a column of this table.`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Runtime: resolve a model's relations
// ---------------------------------------------------------------------------

export interface ResolvedRelation {
  kind: 'one' | 'many';
  /** The target model, which has its relations. */
  target: AnyTableClass;
  /** The target's table, with the columns to load: an extension's has only its package's. */
  table: AnyTable;
  /** Columns of this model's table used in the join. */
  from: AnyColumn[];
  /** Matching columns of the target model's table. */
  to: AnyColumn[];
  nullable: boolean;
  /**
   * Many-to-many only: the join table in between. Rows are joined as
   * `this.from = through.from` and `through.to = target.to`.
   */
  through?: {
    table: AnyTable;
    /** Join table columns matching `from` (pointing to this model). */
    from: AnyColumn[];
    /** Join table columns matching `to` (pointing to the target). */
    to: AnyColumn[];
  };
  /** `many()` only: columns of the target's table or the join table to sort by. */
  orderBy: { column: AnyColumn; direction: OrderDirection }[];
}

const resolvedCache = new WeakMap<
  AnyTableClass,
  Record<string, ResolvedRelation>
>();

/** The relation fields of a model. */
function relationFields(model: AnyTableClass): Record<string, AnyRelation> {
  return describeTableClass(model).relations;
}

/**
 * The resolved relations of a model: target, join columns and kind. Calls
 * the target thunks and checks columns, so call it once all models loaded
 * (queries do this when they run).
 */
export function getRelations(
  model: AnyTableClass,
): Record<string, ResolvedRelation> {
  const cached = resolvedCache.get(model);
  if (cached) return cached;

  const table = baseTable(model.table);
  const name = getTableName(table);
  const out: Record<string, ResolvedRelation> = {};

  for (const [key, rel] of Object.entries(relationFields(model))) {
    const where = `${displayName(model)}.${key}`;
    if (Object.prototype.hasOwnProperty.call(table, key)) {
      throw new Error(`Relation "${where}" has the same name as a column.`);
    }

    const source: TableSource = rel.target();
    const target = tableClassOf(source);

    if (!target) {
      throw new Error(`Relation "${where}" doesn't point to a model.`);
    }

    const targetTable = withContext(where, () => toTable(source));

    if (rel instanceof One) {
      if (typeof rel.join === 'object' && 'foreignKey' in rel.join) {
        checkColumns(rel.join.foreignKey, table, where, 'foreign key');
      }
      const { from, to } = checkedJoin(
        withContext(where, () => rel.resolveJoin()),
        table,
        target,
        where,
      );
      out[key] = {
        kind: 'one',
        target,
        table: targetTable,
        from,
        to,
        nullable: from.some((c) => !c.config.notNull),
        orderBy: [],
      };
      continue;
    }

    if (!rel.join) {
      throw new Error(
        `Relation "${where}": give { from, to } or call .inverseOf('relationOnTarget').`,
      );
    }

    if ('inverseOf' in rel.join) {
      const inverse = relationFields(target)[rel.join.inverseOf];
      if (!(inverse instanceof One)) {
        throw new Error(
          `Relation "${where}": "${displayName(target)}.${rel.join.inverseOf}" is not a one() relation.`,
        );
      }
      const inverseTarget = tableClassOf(inverse.target());

      if (!inverseTarget || baseTable(inverseTarget.table) !== table) {
        throw new Error(
          `Relation "${where}": "${displayName(target)}.${rel.join.inverseOf}" doesn't point back to "${name}".`,
        );
      }
      const join = withContext(
        `${displayName(target)}.${rel.join.inverseOf}`,
        () => inverse.resolveJoin(),
      );
      out[key] = {
        kind: 'many',
        target,
        table: targetTable,
        from: join.to,
        to: join.from,
        nullable: false,
        orderBy: checkedOrder(rel, [targetTable], where),
      };
      continue;
    }

    if ('through' in rel.join) {
      const {
        table: joinTable,
        from,
        to,
      } = withContext(where, () => rel.resolveThrough()!);
      const joinName = getTableName(joinTable);

      if ([...from, ...to].some((c) => c?.table !== joinTable)) {
        throw new Error(
          `Relation "${where}": through() needs columns of "${joinName}".`,
        );
      }

      const sourceColumns = getForeignKeyTarget(joinTable, from);
      const targetColumns = getForeignKeyTarget(joinTable, to);
      const describe = (cols: AnyColumn[]) =>
        cols.map((c) => `${joinName}.${c.name}`).join(', ');
      if (!sourceColumns) {
        throw new Error(
          `Relation "${where}": "${describe(from)}" has no foreign key.`,
        );
      }
      if (!targetColumns) {
        throw new Error(
          `Relation "${where}": "${describe(to)}" has no foreign key.`,
        );
      }
      if (sourceColumns.some((c) => c.table !== table)) {
        throw new Error(
          `Relation "${where}": "${describe(from)}" must reference "${name}".`,
        );
      }
      if (targetColumns.some((c) => c.table !== baseTable(target.table))) {
        throw new Error(
          `Relation "${where}": "${describe(to)}" must reference "${getTableName(target.table)}".`,
        );
      }
      out[key] = {
        kind: 'many',
        target,
        table: targetTable,
        from: sourceColumns,
        to: targetColumns,
        nullable: false,
        through: { table: joinTable, from, to },
        orderBy: checkedOrder(rel, [targetTable, joinTable], where),
      };
      continue;
    }

    const { from, to } = checkedJoin(
      rel.resolveExplicitJoin()!,
      table,
      target,
      where,
    );
    out[key] = {
      kind: 'many',
      target,
      table: targetTable,
      from,
      to,
      nullable: false,
      orderBy: checkedOrder(rel, [targetTable], where),
    };
  }

  const resolved = withExtendedTargets(model, out);

  resolvedCache.set(model, resolved);

  return resolved;
}

/**
 * In an app's tables (`extendTables()`), the core's relations load the app's
 * tables too, with the plugins' columns. A relation to an extension keeps
 * its own columns, and so do relations the app adds in a subclass.
 */
function withExtendedTargets(
  model: AnyTableClass,
  relations: Record<string, ResolvedRelation>,
): Record<string, ResolvedRelation> {
  const from = getExtendedFrom(model);

  if (!from) return relations;

  const inherited = relationFields(from.base);

  const entries = Object.entries(relations).map(([key, relation]) => {
    if (!(key in inherited) || relation.table !== relation.target.table)
      return [key, relation];

    const target = from.extend(relation.target);

    return [key, { ...relation, target, table: target.table }];
  });

  return Object.fromEntries(entries);
}

/**
 * A table class's name for messages. Anonymous classes
 * (`export default class extends Table('x')`) are named "default" at
 * runtime, so fall back to the table name.
 */
function displayName(model: AnyTableClass): string {
  return model.name && model.name !== 'default' ? model.name : model.tableName;
}

/** Prefixes errors from join resolution with the relation they belong to. */
function withContext<T>(where: string, fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof Error && !e.message.startsWith('Relation "')) {
      e.message = `Relation "${where}": ${e.message}`;
    }
    throw e;
  }
}

/** The columns a `many()` is sorted by, which have to belong to one of `tables`. */
function checkedOrder(
  relation: Many<any, any>,
  tables: AnyTable[],
  where: string,
): ResolvedRelation['orderBy'] {
  const order = withContext(where, () => relation.resolveOrder());
  const allowed = tables.map(baseTable);

  for (const { column } of order) {
    if (!column?.table || !allowed.includes(baseTable(column.table))) {
      throw new Error(
        `Relation "${where}": orderBy() needs a column of ${tables.map((t) => `"${getTableName(t)}"`).join(' or ')}.`,
      );
    }
  }

  return order;
}

function checkedJoin(
  join: { from: AnyColumn[]; to: AnyColumn[] },
  table: AnyTable,
  target: AnyTableClass,
  where: string,
) {
  checkColumns(join.from, table, where, 'from');
  checkColumns(join.to, baseTable(target.table), where, 'to');
  if (join.from.length !== join.to.length) {
    throw new Error(
      `Relation "${where}": "from" and "to" must have the same length.`,
    );
  }
  return join;
}

function checkColumns(
  columns: AnyColumn[],
  table: AnyTable,
  where: string,
  what: string,
): void {
  for (const col of columns) {
    if (col.table !== table) {
      throw new Error(
        `Relation "${where}": "${what}" must be columns of "${getTableName(table)}".`,
      );
    }
  }
}
