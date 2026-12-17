import { z } from 'zod';

/** The fields that the contract has for a plugin's data, in one of the shop's tables. */
export interface TableFields {
  /** Its columns in what the client gets. */
  columns: z.ZodObject;
  /** The data its part of the update action takes, if the API can change it. */
  changes?: z.ZodObject;
}

/** The fields for one plugin, by the shop's table. */
export interface PluginFields {
  Customers?: TableFields;
  Products?: TableFields;
  ProductVariants?: TableFields;
  /** Orders aren't edited, so there are no changes. */
  Orders?: Pick<TableFields, 'columns'>;
}

/**
 * By the key the app gives each plugin, as in `createTradk()`. Plugins know
 * nothing about contracts: the app describes these, or a package with its contract.
 * Each API has its own, so the shop's visitors don't get what's for its staff.
 */
export type PluginsFields = Record<string, PluginFields>;

type TableName = keyof PluginFields;

/** `{ loyalty: ZodObject }`: the plugins' columns in the table `T`. */
export type ColumnsShape<P extends PluginsFields, T extends TableName> = {
  [K in keyof P as P[K] extends Record<T, { columns: z.ZodObject }> ? K & string : never]: P[K] extends Record<
    T,
    { columns: infer S extends z.ZodObject }
  >
    ? S
    : never;
};

/** Optional for each plugin, as for actions. */
export type ChangesShape<P extends PluginsFields, T extends TableName> = {
  [K in keyof P as P[K] extends Record<T, { changes: z.ZodObject }> ? K & string : never]: P[K] extends Record<
    T,
    { changes: infer S extends z.ZodObject }
  >
    ? z.ZodOptional<S>
    : never;
};

export function columnsShape<P extends PluginsFields, T extends TableName>(pluginFields: P, table: T): ColumnsShape<P, T> {
  return shapeOf(pluginFields, table, (part) => part.columns) as ColumnsShape<P, T>;
}

export function changesShape<P extends PluginsFields, T extends TableName>(pluginFields: P, table: T): ChangesShape<P, T> {
  return shapeOf(pluginFields, table, (part) => part.changes?.optional()) as ChangesShape<P, T>;
}

function shapeOf(
  pluginFields: PluginsFields,
  table: TableName,
  schemaOf: (part: TableFields) => z.ZodType | undefined,
): Record<string, z.ZodType> {
  const parts = Object.entries(pluginFields).flatMap(([key, tables]) => {
    const part = tables[table];
    const schema = part && schemaOf(part);

    return schema ? [[key, schema] as const] : [];
  });

  return Object.fromEntries(parts);
}
