import type { PageLocation } from '../features/pages/page.types.js';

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
