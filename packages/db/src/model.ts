import type { AnyColumn } from './columnSchema.js';
import { isRelation, One, type AnyRelation } from './relations.js';
import {
  getForeignKeyTarget,
  getTableName,
  isTable,
  type AnyTable,
} from './tableSchema.js';

/**
 * A model is a class for a table, whose fields are its relations:
 *
 *   export class Customer extends Model(customers) {
 *     orders = many(() => Order).inverseOf('customer');
 *   }
 *
 * Models are what queries are built from (`db.query(Customer)`,
 * `db.insert(Customer)`, ...). Classes are used because their types are
 * named and resolved lazily, so models can reference each other and
 * relations can be nested to any depth.
 *
 * To add relations to a model from another package, extend it:
 *
 *   export class CustomerWithOrders extends Customer {
 *     orders = many(() => Order).inverseOf('customer');
 *   }
 */
export function Model<TTable extends AnyTable>(table: TTable) {
  abstract class BaseModel {
    static readonly table: TTable = table;
    /** Type-only: the model's table. */
    declare readonly $table: TTable;
  }
  return BaseModel;
}

/** Instance side of a model: its relation fields plus `$table`. */
export interface ModelInstance {
  readonly $table: AnyTable;
}

/** Any model class (what `db.query()` etc. accept). */
export type AnyModelClass = (abstract new () => ModelInstance) & {
  readonly table: AnyTable;
};

/** The relation field names of a model instance. */
export type ModelRelationKeys<I> = {
  [K in keyof I]: I[K] extends AnyRelation ? K : never;
}[keyof I];

/** A table, or a model's table. */
export type TableOf<T extends AnyTable | AnyModelClass> =
  T extends AnyModelClass ? T['table'] : T;

export function isModelClass(value: unknown): value is AnyModelClass {
  return typeof value === 'function' && isTable((value as any).table);
}

/** The table of a model, or the table itself. */
export function toTable<T extends AnyTable | AnyModelClass>(
  value: T,
): TableOf<T> {
  return (isModelClass(value) ? value.table : value) as TableOf<T>;
}

// ---------------------------------------------------------------------------
// Runtime: resolve a model's relations
// ---------------------------------------------------------------------------

export interface ResolvedRelation {
  kind: 'one' | 'many';
  target: AnyModelClass;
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
}

const relationFieldsCache = new WeakMap<AnyModelClass, Record<string, AnyRelation>>();
const resolvedCache = new WeakMap<AnyModelClass, Record<string, ResolvedRelation>>();

/** The relation fields of a model (instantiates it once). */
function relationFields(model: AnyModelClass): Record<string, AnyRelation> {
  let fields = relationFieldsCache.get(model);
  if (!fields) {
    const instance = new (model as unknown as new () => object)();
    fields = {};
    for (const [key, value] of Object.entries(instance)) {
      if (isRelation(value)) fields[key] = value;
    }
    relationFieldsCache.set(model, fields);
  }
  return fields;
}

/**
 * The resolved relations of a model: target, join columns and kind. Calls
 * the target thunks and checks columns, so call it once all models loaded
 * (queries do this when they run).
 */
export function getModelRelations(
  model: AnyModelClass,
): Record<string, ResolvedRelation> {
  const cached = resolvedCache.get(model);
  if (cached) return cached;

  const table = model.table;
  const name = getTableName(table);
  const out: Record<string, ResolvedRelation> = {};

  for (const [key, rel] of Object.entries(relationFields(model))) {
    const where = `${model.name || name}.${key}`;
    if (Object.prototype.hasOwnProperty.call(table, key)) {
      throw new Error(`Relation "${where}" has the same name as a column.`);
    }
    const target = rel.target();
    if (!isModelClass(target)) {
      throw new Error(`Relation "${where}" doesn't point to a model.`);
    }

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
        from,
        to,
        nullable: from.some((c) => !c.config.notNull),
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
          `Relation "${where}": "${target.name}.${rel.join.inverseOf}" is not a one() relation.`,
        );
      }
      if (inverse.target().table !== table) {
        throw new Error(
          `Relation "${where}": "${target.name}.${rel.join.inverseOf}" doesn't point back to "${name}".`,
        );
      }
      const join = withContext(`${target.name}.${rel.join.inverseOf}`, () =>
        inverse.resolveJoin(),
      );
      out[key] = {
        kind: 'many',
        target,
        from: join.to,
        to: join.from,
        nullable: false,
      };
      continue;
    }

    if ('through' in rel.join) {
      const { from, to } = rel.join.through;
      const joinTable = from[0].table;
      if (!joinTable || [...from, ...to].some((c) => c.table !== joinTable)) {
        throw new Error(
          `Relation "${where}": through() columns must all belong to one join table.`,
        );
      }
      const joinName = getTableName(joinTable);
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
        throw new Error(`Relation "${where}": "${describe(to)}" has no foreign key.`);
      }
      if (sourceColumns.some((c) => c.table !== table)) {
        throw new Error(
          `Relation "${where}": "${describe(from)}" must reference "${name}".`,
        );
      }
      if (targetColumns.some((c) => c.table !== target.table)) {
        throw new Error(
          `Relation "${where}": "${describe(to)}" must reference "${getTableName(target.table)}".`,
        );
      }
      out[key] = {
        kind: 'many',
        target,
        from: sourceColumns,
        to: targetColumns,
        nullable: false,
        through: { table: joinTable, from, to },
      };
      continue;
    }

    const { from, to } = checkedJoin(
      rel.resolveExplicitJoin()!,
      table,
      target,
      where,
    );
    out[key] = { kind: 'many', target, from, to, nullable: false };
  }

  resolvedCache.set(model, out);
  return out;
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

function checkedJoin(
  join: { from: AnyColumn[]; to: AnyColumn[] },
  table: AnyTable,
  target: AnyModelClass,
  where: string,
) {
  checkColumns(join.from, table, where, 'from');
  checkColumns(join.to, target.table, where, 'to');
  if (join.from.length !== join.to.length) {
    throw new Error(`Relation "${where}": "from" and "to" must have the same length.`);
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
