import type { PageLocation } from '@tradk/admin-react';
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

/** What a list shows, which is in its page's URL. The route's `page` isn't: the list shows more of them as asked. */
export interface ListQueryValue {
  search: string;
}

/**
 * The search of the list a page shows, from the page's URL, where it's kept so
 * the list can be shared and gone back to: `/customers?search=ann` is
 * `{ search: 'ann' }`.
 *
 * A page sends it to the list's route and gives it to `ListPage`, which puts
 * it back in the URL as the search changes.
 */
export function listQueryOf({ query }: PageLocation): ListQueryValue {
  return { search: query.search ?? '' };
}
