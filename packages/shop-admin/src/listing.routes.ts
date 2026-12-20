import { z } from 'zod';

/** What every list takes. */
export const ListQuery = z.object({
  search: z.string().optional(),
  page: z.coerce.number<number>().int().positive().default(1),
});

/** Yes or no in a URL: `?soldOut=true`. */
export const Flag = z.union([z.boolean(), z.stringbool()]);

/** The code every action can refuse with when a unique value is taken. */
export const ALREADY_EXISTS = {
  status: 409,
  details: z.object({ fields: z.array(z.string()) }),
} as const;

export const ById = z.object({ id: z.uuid() });
