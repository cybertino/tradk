const PAGE_SIZE = 20;

/** What every list takes. */
export interface ListQuery {
  /** Text to find, as the list's action describes. */
  search?: string;
  /** From 1. */
  page?: number;
}

/** For `limit()` and `offset()`. Reads one row more than the page has, to know if there's a next one. */
export function pageRange(page = 1): { limit: number; offset: number } {
  return { limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE };
}

/** The page's rows, out of what `pageRange()` read. */
export function pageOf<T>(rows: T[]): { rows: T[]; hasMore: boolean } {
  return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

/** A pattern for `ilike()` that has `%` and `_` as they are. */
export function containing(text: string): string {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}
