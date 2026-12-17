import type { Dialect } from './dialect.js';
import { isTableClass } from './tableClass.js';
import { getTableName, isTable, type AnyTable } from './tableSchema.js';

/**
 * A core's tables live in a namespace with its name (`defineCore({ name:
 * 'shop', ... })`), a plugin's in one with the app's key, so they can't collide. How
 * a namespace is stored is up to the dialect: a schema on Postgres
 * (`"shop"."products"`), a prefix elsewhere (`"shop_products"`). Tables
 * and migrations use plain names.
 */

/** The library's own namespace (the migrations tracking table). */
export const TRADK_NAMESPACE = 'tradk';

/** Short lowercase identifiers, valid unquoted in every database. */
const NAMESPACE_PATTERN = /^[a-z][a-z0-9_]{0,29}$/;

const RESERVED = new Set(['public', 'information_schema', TRADK_NAMESPACE]);

/** A name inside a namespace, as the dialect stores it. */
export interface QualifiedName {
  /** The schema it's in (Postgres); absent when the namespace is a prefix. */
  schema?: string;
  name: string;
}

/** Fails unless `namespace` is a valid namespace; `where` names its source for the message. */
export function checkNamespace(namespace: unknown, where: string): string {
  if (typeof namespace !== 'string' || !NAMESPACE_PATTERN.test(namespace)) {
    throw new Error(
      `${where}: the namespace must be a short lowercase name (letters, digits, _), e.g. "shop".`,
    );
  }

  if (RESERVED.has(namespace) || namespace.startsWith('pg_')) {
    throw new Error(`${where}: the namespace "${namespace}" is reserved.`);
  }

  return namespace;
}

/** `schema.name` or `name`, as Kysely reads table references. */
export function qualifiedRef(qualified: QualifiedName): string {
  return qualified.schema
    ? `${qualified.schema}.${qualified.name}`
    : qualified.name;
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

const TableNamespace = Symbol('tradk:namespace');

type NamespacedTable = AnyTable & { [TableNamespace]?: string };

/** The namespace a table was bound to (by the app), if any. */
export function getTableNamespace(table: AnyTable): string | undefined {
  return (table as NamespacedTable)[TableNamespace];
}

/**
 * Puts a package's tables (table classes or tables) in its namespace, so
 * queries use the qualified names. The app does this for each package when
 * it starts; a table can only belong to one namespace.
 */
export function bindNamespace(tables: unknown[], namespace: string): void {
  for (const value of tables) {
    const table = isTableClass(value)
      ? value.table
      : isTable(value)
        ? value
        : undefined;

    if (table) bindTable(table as NamespacedTable, namespace);
  }
}

function bindTable(table: NamespacedTable, namespace: string): void {
  const current = table[TableNamespace];

  if (current !== undefined && current !== namespace) {
    throw new Error(
      `A table is in two namespaces: "${current}" and "${namespace}".`,
    );
  }

  table[TableNamespace] = namespace;
}

/** A table's name in queries: qualified with its namespace when it has one (`shop.products`). */
export function tableRef(dialect: Dialect, table: AnyTable): string {
  const name = getTableName(table);
  const namespace = getTableNamespace(table);

  return namespace ? qualifiedRef(dialect.qualify(namespace, name)) : name;
}

/**
 * A table as a query source, aliased (to `alias`, or its plain name) so
 * column references like `products.id` keep working:
 * `shop.products as products`.
 */
export function tableSource(
  dialect: Dialect,
  table: AnyTable,
  alias?: string,
): string {
  const ref = tableRef(dialect, table);
  const as = alias ?? getTableName(table);

  return ref === as ? ref : `${ref} as ${as}`;
}
