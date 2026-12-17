import type { Schema, SchemaTable } from '@tradk/db';
import type { Choose } from './prompt.js';

/** Tables and columns that were renamed rather than dropped and added. */
export interface Renames {
  tables: { from: string; to: string }[];
  /** `table` is the new table name. */
  columns: { table: string; from: string; to: string }[];
}

export const NO_RENAMES: Renames = { tables: [], columns: [] };

/**
 * A dropped table (or column) and an added one could be a rename: asks
 * about each added one while there are dropped ones left to match.
 * Tables first, so columns are compared under the new table names.
 */
export async function askRenames(
  current: Schema,
  desired: Schema,
  choose: Choose,
): Promise<Renames> {
  const tables = await askTableRenames(current, desired, choose);
  const columns: Renames['columns'] = [];

  for (const table of desired.values()) {
    const from =
      tables.find((rename) => rename.to === table.name)?.from ?? table.name;
    const before = current.get(from);

    if (before)
      columns.push(...(await askColumnRenames(before, table, choose)));
  }

  return { tables, columns };
}

async function askTableRenames(
  current: Schema,
  desired: Schema,
  choose: Choose,
): Promise<Renames['tables']> {
  const dropped = [...current.keys()].filter((name) => !desired.has(name));
  const added = [...desired.keys()].filter((name) => !current.has(name));

  const renames = await matchRenames(dropped, added, (name, candidates) =>
    choose(
      `Table "${name}" is new, and ${listNames(candidates)} no longer exist(s).`,
      [
        `create "${name}" as a new table`,
        ...candidates.map((from) => `rename "${from}" to "${name}"`),
      ],
    ),
  );

  return renames;
}

async function askColumnRenames(
  before: SchemaTable,
  after: SchemaTable,
  choose: Choose,
): Promise<Renames['columns']> {
  const has = (table: SchemaTable, name: string) =>
    table.columns.some((column) => column.name === name);
  const dropped = before.columns
    .filter((column) => !has(after, column.name))
    .map((column) => column.name);
  const added = after.columns
    .filter((column) => !has(before, column.name))
    .map((column) => column.name);

  const renames = await matchRenames(dropped, added, (name, candidates) =>
    choose(
      `Column "${after.name}.${name}" is new, and ${listNames(candidates)} no longer exist(s).`,
      [
        `add "${name}" as a new column`,
        ...candidates.map((from) => `rename "${from}" to "${name}"`),
      ],
    ),
  );

  return renames.map((rename) => ({ table: after.name, ...rename }));
}

/** For each added name, asks: new (choice 0), or one of the dropped names still unmatched. */
async function matchRenames(
  dropped: string[],
  added: string[],
  ask: (name: string, candidates: string[]) => Promise<number>,
): Promise<{ from: string; to: string }[]> {
  const remaining = [...dropped];
  const renames: { from: string; to: string }[] = [];

  for (const name of added) {
    if (remaining.length === 0) break;

    const choice = await ask(name, remaining);

    if (choice === 0) continue;

    renames.push({ from: remaining[choice - 1]!, to: name });
    remaining.splice(choice - 1, 1);
  }

  return renames;
}

function listNames(names: string[]): string {
  return names.map((name) => `"${name}"`).join(', ');
}

/** For commands that can't ask (`diff`): where a drop and an add might be a rename. */
export function possibleRenames(current: Schema, desired: Schema): string[] {
  const notes: string[] = [];
  const dropped = [...current.keys()].filter((name) => !desired.has(name));
  const added = [...desired.keys()].filter((name) => !current.has(name));

  if (dropped.length > 0 && added.length > 0) {
    notes.push(
      `Tables ${listNames(dropped)} → ${listNames(added)} might be renames; \`generate\` asks.`,
    );
  }

  for (const table of desired.values()) {
    const before = current.get(table.name);
    const names = (t: SchemaTable) => t.columns.map((column) => column.name);

    if (!before) continue;

    const droppedColumns = names(before).filter(
      (name) => !names(table).includes(name),
    );
    const addedColumns = names(table).filter(
      (name) => !names(before).includes(name),
    );

    if (droppedColumns.length > 0 && addedColumns.length > 0) {
      notes.push(
        `Columns of "${table.name}" ${listNames(droppedColumns)} → ${listNames(addedColumns)} might be renames; \`generate\` asks.`,
      );
    }
  }

  return notes;
}
