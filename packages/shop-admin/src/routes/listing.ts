import { z } from 'zod';

/** What every list takes. */
export const ListQuery = z.object({
  search: z.string().optional(),
  page: z.coerce.number<number>().int().positive().default(1),
});

/** The code every action can refuse with when a unique value is taken. */
export const ALREADY_EXISTS = {
  status: 409,
  details: z.object({ fields: z.array(z.string()) }),
} as const;

export const ById = z.object({ id: z.uuid() });

/** The fields `K` that the app adds, e.g. of its plugins: `{ loyalty: z.object({ points: z.int() }) }`. */
export type FieldsOf<S, K extends string> = S extends {
  [X in K]: infer T extends z.ZodRawShape;
}
  ? T
  : {};

export function fieldsOf<S extends object, K extends string>(
  fields: S,
  key: K,
): FieldsOf<S, K> {
  const given = (fields as Record<string, z.ZodRawShape | undefined>)[key];

  return (given ?? {}) as FieldsOf<S, K>;
}
