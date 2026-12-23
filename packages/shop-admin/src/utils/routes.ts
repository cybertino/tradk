import type { z } from 'zod';

/** The fields `K` that the app adds, e.g. of its plugins: `{ loyalty: z.object({ points: z.int() }) }`. */
export type FieldsOf<S, K extends string> = S extends {
  [X in K]: infer T extends z.ZodRawShape;
}
  ? T
  : {};

/**
 * The fields the app adds to one of the shop's schemas, by its key in
 * `ShopAdminFields`, to spread into it: none if it adds none.
 *
 *   z.object({ ...customerFields, ...fieldsOf(fields, 'customer') })
 */
export function fieldsOf<S extends object, K extends string>(
  fields: S,
  key: K,
): FieldsOf<S, K> {
  const given = (fields as Record<string, z.ZodRawShape | undefined>)[key];

  return (given ?? {}) as FieldsOf<S, K>;
}
