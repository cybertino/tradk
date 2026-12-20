import { PageTitle, Select, useAdmin } from '@tradk/admin-react';
import { cn } from '@tradk/admin-react/primitives';
import type { ReactNode } from 'react';

import type { ListQueryValue } from '../utils/routes.js';
import { ListResults } from './ListResults.js';
import { SearchInput } from './SearchInput.js';

/** Shows only some of a list. It's in the URL too. */
export interface ListFilter {
  /** In the URL: `?status=open`. */
  name: string;
  label: string;
  /** Left out when it shows all. */
  value?: string;
  /** Their labels, by value. */
  options: Record<string, string>;
}

interface ListPageProps extends ListQueryValue {
  title: string;
  /** The page's own path, e.g. `/customers`. */
  path: string;
  hasMore: boolean;
  filter?: ListFilter;
  children: ReactNode[];
}

/** A list with a search and pages. */
export function ListPage({
  title,
  path,
  search,
  page,
  hasMore,
  filter,
  children,
}: ListPageProps) {
  const { navigate } = useAdmin();
  const goTo = (number: number) =>
    navigate(listPath(path, { search, page: number, filter }));

  return (
    <>
      <PageTitle>{title}</PageTitle>

      <div className={cn('mb-5', filter && 'grid grid-cols-2 gap-4')}>
        <SearchInput
          value={search}
          onSearch={(text) =>
            navigate(listPath(path, { search: text, page: 1, filter }), {
              replace: true,
            })
          }
        />
        {filter && <Filter path={path} search={search} filter={filter} />}
      </div>

      <ListResults
        page={page}
        hasMore={hasMore}
        emptyText={emptyText(search, filter)}
        onPageChange={goTo}
      >
        {children}
      </ListResults>
    </>
  );
}

function emptyText(search: string, filter: ListFilter | undefined): string {
  if (search) {
    return `Nothing matches "${search}".`;
  }

  return filter?.value ? 'Nothing has this filter.' : 'Nothing here yet.';
}

interface FilterProps {
  path: string;
  search: string;
  filter: ListFilter;
}

/** `Select` takes an empty value as nothing chosen yet. */
const ALL = 'all';

function Filter({ path, search, filter }: FilterProps) {
  const { navigate } = useAdmin();
  const options = Object.entries(filter.options).map(([value, label]) => ({
    value,
    label,
  }));

  function choose(chosen: string): void {
    const value = chosen === ALL ? undefined : chosen;

    navigate(listPath(path, { search, page: 1, filter: { ...filter, value } }));
  }

  return (
    <Select
      label={filter.label}
      value={filter.value ?? ALL}
      options={[{ value: ALL, label: 'All' }, ...options]}
      onChange={choose}
    />
  );
}

function listPath(
  path: string,
  { search, page, filter }: ListQueryValue & { filter?: ListFilter },
): string {
  const query = new URLSearchParams();

  if (filter?.value) {
    query.set(filter.name, filter.value);
  }

  if (search) {
    query.set('search', search);
  }

  if (page > 1) {
    query.set('page', String(page));
  }

  return query.size > 0 ? `${path}?${query}` : path;
}
