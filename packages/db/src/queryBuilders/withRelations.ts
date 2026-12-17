import {
  sql,
  type AliasedRawBuilder,
  type Expression,
  type RawBuilder,
  type SelectQueryBuilder,
} from 'kysely';
import type { AnyColumn } from '../columnSchema.js';
import type { DbRuntime } from '../dialect.js';
import { decodeJsonValue } from '../internal/encoding.js';
import { flattenFields, setPath } from '../internal/fields.js';
import { tableSource } from '../namespaces.js';
import {
  getRelations,
  type AnyTableClass,
  type ResolvedRelation,
} from '../tableClass.js';
import { getPrimaryKey, getTableColumns } from '../tableSchema.js';

/** The subqueries are built on an untyped Kysely, like the rest of the builders. */
type AnySelect = SelectQueryBuilder<any, any, any>;

/**
 * Loading relations for `.with()`: each relation is a correlated subquery in
 * the select list, which the database turns into JSON. One query, however
 * deep the nesting:
 *
 *   select "reviews"."id" as "id", ...,
 *     (select to_json(obj) from (
 *        select "product__1"."id" as "id", ...
 *        from "shop"."products" as "product__1"
 *        where "product__1"."id" = "reviews"."productId"
 *      ) as obj) as "product"
 *   from "shop"."reviews" as "reviews"
 */

/** `.with()` config as the query stores it: relation key → `true` or `{ with }`. */
export type WithTree = Record<string, true | { with?: WithTree }>;

/**
 * Select-list entries that load the relations in `tree` for the rows of
 * `model`, which the query reads as `alias`. `depth` keeps subquery aliases
 * unique along the nesting chain (siblings never see each other).
 */
export function relationSelections(
  runtime: DbRuntime,
  model: AnyTableClass,
  tree: WithTree,
  alias: string,
  depth = 1,
): AliasedRawBuilder<unknown, string>[] {
  const relations = getRelations(model);

  return Object.entries(tree).map(([key, config]) => {
    const relation = relations[key]!;
    const related = relatedRows(
      runtime,
      relation,
      key,
      nestedTree(config),
      alias,
      depth,
    );

    return wrapRelated(runtime, relation, related).as(key);
  });
}

/** The subquery's rows as JSON: one object (or `null`) for `one()`, an array for `many()`. */
function wrapRelated(
  runtime: DbRuntime,
  relation: ResolvedRelation,
  related: Expression<unknown>,
): RawBuilder<unknown> {
  if (relation.kind === 'many') {
    return runtime.dialect.jsonArray(related);
  }

  return runtime.dialect.jsonObject(related);
}

/**
 * The related rows of one outer row: the target's columns (by path) and its
 * nested relations. `many()` rows come in the relation's order, then in
 * primary key order, so results are stable.
 */
function relatedRows(
  runtime: DbRuntime,
  relation: ResolvedRelation,
  key: string,
  tree: WithTree,
  outerAlias: string,
  depth: number,
): Expression<unknown> {
  const { target } = relation;
  const alias = `${key}__${depth}`;
  const fields = flattenFields(getTableColumns(relation.table));
  const nested = relationSelections(runtime, target, tree, alias, depth + 1);

  const query = runtime.executor
    .selectFrom(tableSource(runtime.dialect, target.table, alias))
    .select([
      ...fields.map((field) =>
        sql.ref(`${alias}.${field.column.name}`).as(field.alias),
      ),
      ...nested,
    ]);

  const scoped: AnySelect = relation.through
    ? throughOuterRow(runtime, query, relation, alias, outerAlias)
    : query.where(columnsEqual(alias, relation.to, outerAlias, relation.from));

  if (relation.kind === 'one') {
    return scoped;
  }

  return orderRows(scoped, relation, alias);
}

/** Sorts by the relation's `orderBy()` columns, then by primary key. */
function orderRows(
  query: AnySelect,
  relation: ResolvedRelation,
  alias: string,
): AnySelect {
  const { target, through, orderBy } = relation;

  const sorted = orderBy.reduce((ordered, { column, direction }) => {
    const source =
      column.table === through?.table ? throughAliasOf(alias) : alias;

    return ordered.orderBy(sql.ref(`${source}.${column.name}`), direction);
  }, query);

  return getPrimaryKey(target.table).reduce(
    (ordered, column) => ordered.orderBy(sql.ref(`${alias}.${column.name}`)),
    sorted,
  );
}

/** The alias of the join table in a many-to-many subquery. */
function throughAliasOf(alias: string): string {
  return `${alias}_through`;
}

/**
 * Many-to-many: the target rows linked to the outer row by the join table,
 * `outer.from = through.from` and `through.to = target.to`.
 */
function throughOuterRow(
  runtime: DbRuntime,
  query: AnySelect,
  relation: ResolvedRelation,
  alias: string,
  outerAlias: string,
): AnySelect {
  const through = relation.through!;
  const throughAlias = throughAliasOf(alias);

  return query
    .innerJoin(
      tableSource(runtime.dialect, through.table, throughAlias),
      (join) =>
        join.on(columnsEqual(throughAlias, through.to, alias, relation.to)),
    )
    .where(columnsEqual(throughAlias, through.from, outerAlias, relation.from));
}

/** `left.a = right.a and ...`, pairing the columns in order. */
function columnsEqual(
  leftAlias: string,
  left: AnyColumn[],
  rightAlias: string,
  right: AnyColumn[],
): RawBuilder<boolean> {
  const pairs = left.map(
    (column, i) =>
      sql`${sql.ref(`${leftAlias}.${column.name}`)} = ${sql.ref(`${rightAlias}.${right[i]!.name}`)}`,
  );

  return sql<boolean>`${sql.join(pairs, sql` and `)}`;
}

function nestedTree(config: true | { with?: WithTree }): WithTree {
  return config === true ? {} : (config.with ?? {});
}

/**
 * Adds `added` to `tree` (several `.with()` calls): a relation in both keeps
 * the nested relations of both.
 */
export function mergeWithTrees(tree: WithTree, added: WithTree): WithTree {
  const out: WithTree = { ...tree };

  for (const [key, config] of Object.entries(added)) {
    const current = out[key];

    if (current === undefined) {
      out[key] = config;

      continue;
    }

    out[key] = {
      with: mergeWithTrees(nestedTree(current), nestedTree(config)),
    };
  }

  return out;
}

// ---------------------------------------------------------------------------
// Decoding
// ---------------------------------------------------------------------------

/** The relations in `tree`, read from a row (or a JSON object) and decoded. */
export function decodeRelations(
  runtime: DbRuntime,
  model: AnyTableClass,
  tree: WithTree,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const relations = getRelations(model);
  const out: Record<string, unknown> = {};

  for (const [key, config] of Object.entries(tree)) {
    out[key] = decodeRelated(
      runtime,
      relations[key]!,
      nestedTree(config),
      row[key],
    );
  }

  return out;
}

function decodeRelated(
  runtime: DbRuntime,
  relation: ResolvedRelation,
  tree: WithTree,
  value: unknown,
): unknown {
  if (relation.kind === 'many') {
    const rows = (value ?? []) as Record<string, unknown>[];

    return rows.map((row) => decodeJsonRow(runtime, relation, tree, row));
  }

  if (value === null || value === undefined) {
    return null;
  }

  return decodeJsonRow(
    runtime,
    relation,
    tree,
    value as Record<string, unknown>,
  );
}

/** One related row from JSON: each column decoded by its type, then its own relations. */
function decodeJsonRow(
  runtime: DbRuntime,
  relation: ResolvedRelation,
  tree: WithTree,
  json: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const { path, alias, column } of flattenFields(
    getTableColumns(relation.table),
  )) {
    setPath(out, path, decodeJsonValue(column, json[alias], runtime));
  }

  return { ...out, ...decodeRelations(runtime, relation.target, tree, json) };
}
