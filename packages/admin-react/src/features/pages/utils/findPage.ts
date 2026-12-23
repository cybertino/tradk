import { comparePatterns, matchPath } from '@tradk/api';

import type { Location } from '../hooks/useRouter.js';
import type { Page, PageLocation, Pages } from '../page.types.js';

export interface FoundPage {
  page: Page;
  location: PageLocation;
  /** Stays the same when going from a list to one of its items in the side panel. */
  key: string;
}

/** The page at a location, the closest match. */
export function findPage(
  pages: Pages,
  { path, query }: Location,
): FoundPage | undefined {
  for (const place of placesOf(pages)) {
    const params = matchPath(place.path, path);

    if (params) {
      const { name, page } = place;

      return {
        page,
        location: { params, query },
        key: name + JSON.stringify(matchPath(page.path, path)),
      };
    }
  }

  return undefined;
}

/** Each path a page is for, the closest match first. */
function placesOf(pages: Pages) {
  return Object.entries(pages)
    .flatMap(([name, page]) =>
      [page.path, page.itemPath]
        .filter((path) => path !== undefined)
        .map((path) => ({ name, page, path })),
    )
    .sort((a, b) => comparePatterns(a.path, b.path));
}
