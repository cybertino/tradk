import type { AnyColumn } from '../columnSchema.js';
import type { AnyTableClass } from '../tableClass.js';
import type { AnyTableExtension } from '../tableExtension.js';
import {
  BaseTableKey,
  getTableColumns,
  TableColumnsKey,
  type AnyTable,
} from '../tableSchema.js';
import type { ColumnGroup } from '../types.js';
import { isColumn } from './fields.js';

/**
 * The table as an extension's plugin sees it: the extended table's own
 * columns and the extension's, without those of other plugins. It's the
 * same database table; only the columns differ.
 */
const extensionTables = new WeakMap<AnyTableExtension, AnyTable>();

/** Whether a value is a class made with `TableExtension()`. */
export function isTableExtension(value: unknown): value is AnyTableExtension {
  return typeof value === 'function' && 'extendedTable' in value;
}

/** Called when the extension is bound. */
export function createExtensionTable(
  extension: AnyTableExtension,
  group: ColumnGroup,
): void {
  const { prefix, extendedTable } = extension;

  extensionTables.set(
    extension,
    tableWithGroups(extendedTable.table, { [prefix]: group }),
  );
}

/** The table with its own columns and the given groups: the same database table, other columns. */
export function tableWithGroups(
  base: AnyTable,
  groups: Record<string, ColumnGroup>,
): AnyTable {
  const table = Object.create(base, {
    [BaseTableKey]: { value: base },
    [TableColumnsKey]: { value: { ...ownColumns(base), ...groups } },
  }) as AnyTable;

  // The rest is inherited from the table: its name, namespace and constraints.
  for (const [key, group] of Object.entries(groups)) {
    Object.defineProperty(table, key, { value: group });
  }

  return table;
}

export function extensionTable(extension: AnyTableExtension): AnyTable {
  const table = extensionTables.get(extension);

  if (!table) {
    throw new Error(
      `${extension.name || 'An extension'} isn't in use yet: add it to its plugin's \`extend.tables\`, ` +
        'and use it after createTradk().',
    );
  }

  return table;
}

function ownColumns(table: AnyTable): Record<string, AnyColumn> {
  return Object.fromEntries(
    Object.entries(getTableColumns(table)).filter(
      (entry): entry is [string, AnyColumn] => isColumn(entry[1]),
    ),
  );
}

// ---------------------------------------------------------------------------
// Relations between an app's tables
// ---------------------------------------------------------------------------

/** For a class made by `extendTables()`: the class it was made from, and how to get its relations' targets. */
export interface ExtendedFrom {
  base: AnyTableClass;
  extend(target: AnyTableClass): AnyTableClass;
}

const ExtendedFromKey = Symbol('tradk:extendedFrom');

export function setExtendedFrom(
  extended: AnyTableClass,
  from: ExtendedFrom,
): void {
  Object.defineProperty(extended, ExtendedFromKey, { value: from });
}

/** Also for a subclass, which the app can make to add relations. */
export function getExtendedFrom(
  model: AnyTableClass,
): ExtendedFrom | undefined {
  return (model as { [ExtendedFromKey]?: ExtendedFrom })[ExtendedFromKey];
}
