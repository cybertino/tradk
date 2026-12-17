import type { AnyColumn } from '../columnSchema.js';
import type { SelectedFields } from '../types.js';

/**
 * Columns by key, possibly nested: a selection (`{ customer: { name } }`), or
 * a table's columns with those other packages added (`{ rev: { rating } }`).
 */

export interface FlatField {
  /** Path of keys in the result object, e.g. ['customer', 'name']. */
  path: string[];
  /** Column alias in SQL (unique per query). */
  alias: string;
  column: AnyColumn;
}

/** Flattens `{ a: col, b: { c: col } }` into fields with paths and aliases. */
export function flattenFields(
  fields: SelectedFields,
  prefix: string[] = [],
): FlatField[] {
  return Object.entries(fields).flatMap(([key, value]) => {
    const path = [...prefix, key];

    if (isColumn(value)) {
      return [{ path, alias: path.join('.'), column: value }];
    }

    return flattenFields(value, path);
  });
}

/**
 * Whether a value is a column (including aliased columns). Checks a method
 * too: a group may have columns named `config` and `table`.
 */
export function isColumn(value: unknown): value is AnyColumn {
  return (
    typeof value === 'object' &&
    value !== null &&
    'config' in value &&
    typeof (value as { bind?: unknown }).bind === 'function'
  );
}

/** Sets a nested value, creating the objects on the way. */
export function setPath(
  target: Record<string, unknown>,
  path: string[],
  value: unknown,
): void {
  let node = target;

  for (const key of path.slice(0, -1)) {
    node = (node[key] ??= {}) as Record<string, unknown>;
  }

  node[path.at(-1)!] = value;
}

/** A nested value, or `undefined` if an object on the way is missing. */
export function getPath(
  source: Record<string, unknown>,
  path: string[],
): unknown {
  return path.reduce<unknown>(
    (node, key) => (node as Record<string, unknown> | null | undefined)?.[key],
    source,
  );
}
