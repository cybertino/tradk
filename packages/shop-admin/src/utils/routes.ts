import type { PageLocation } from '@tradk/admin-react';
import type { z } from 'zod';

import type { ListQuery } from '../listing.routes.js';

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

/** A list's `ListQuery`, with all of it there: what the list shows. */
export type ListQueryValue = Required<z.output<typeof ListQuery>>;

/**
 * The query of the list a page shows, from the page's URL, where it's kept so
 * the list can be shared and gone back to: `/customers?search=ann&page=2` is
 * `{ search: 'ann', page: 2 }`.
 *
 * A page sends it to the list's route and gives it to `ListPage`, which puts
 * it back in the URL as the search or the page changes.
 */
export function listQueryOf({ query }: PageLocation): ListQueryValue {
  return { search: query.search ?? '', page: Number(query.page ?? 1) };
}
