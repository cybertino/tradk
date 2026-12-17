import type { Migration, MigrationForeignKey } from '../migration.js';
import {
  recordOperations,
  type MigrationOperation,
  type MigrationTableRef,
} from './operations.js';

/** A table or column of the core that got another name. */
export type CoreRename = Extract<
  MigrationOperation,
  { kind: 'renameTable' | 'renameColumn' }
>;

/** What the core's migrations rename, in order. */
export async function coreRenames(
  migrations: readonly Migration[],
): Promise<CoreRename[]> {
  const renames: CoreRename[] = [];

  for (const migration of migrations) {
    const operations = await recordOperations(migration.up.bind(migration));

    renames.push(...operations.filter(isRename));
  }

  return renames;
}

function isRename(operation: MigrationOperation): operation is CoreRename {
  return operation.kind === 'renameTable' || operation.kind === 'renameColumn';
}

/**
 * An operation of a plugin, written before the core's `renames`, with the
 * names the core's tables and columns have after them.
 */
export function followRenames(
  operation: MigrationOperation,
  renames: CoreRename[],
): MigrationOperation {
  if (!('table' in operation) || operation.kind === 'createTable') {
    return operation;
  }

  const table = followTableRef(operation.table, renames);

  if (operation.kind === 'addForeignKey') {
    return {
      ...operation,
      table,
      foreignKey: followForeignKey(operation.foreignKey, renames),
    };
  }

  return { ...operation, table } as MigrationOperation;
}

/** A plugin's foreign key, if it references one of the core's tables, after `renames`. */
export function followForeignKey(
  foreignKey: MigrationForeignKey,
  renames: CoreRename[],
): MigrationForeignKey {
  if (!foreignKey.references.core) {
    return foreignKey;
  }

  return {
    ...foreignKey,
    references: renames.reduce(followReference, foreignKey.references),
  };
}

type Reference = MigrationForeignKey['references'];

function followReference(reference: Reference, rename: CoreRename): Reference {
  if (rename.kind === 'renameTable') {
    return { ...reference, table: followTable(reference.table, rename) };
  }

  if (rename.table !== reference.table) {
    return reference;
  }

  const columns = reference.columns.map((column) =>
    column === rename.from ? rename.to : column,
  );

  return { ...reference, columns };
}

/** The plugin's own tables keep their names. */
function followTableRef(
  table: MigrationTableRef,
  renames: CoreRename[],
): MigrationTableRef {
  if (typeof table === 'string') {
    return table;
  }

  return { coreTable: renames.reduce(followTable, table.coreTable) };
}

function followTable(table: string, rename: CoreRename): string {
  return rename.kind === 'renameTable' && rename.from === table
    ? rename.to
    : table;
}
