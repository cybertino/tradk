import {
  Button,
  PageActions,
  PageTitle,
  Select,
  TextInput,
  useAdmin,
} from '@tradk/admin-react';
import { ItemGroup } from '@tradk/admin-react/primitives';
import { type ReactNode, useEffect, useState } from 'react';

import type { ListQueryValue } from '../utils/routes.js';

/** How long to wait for the next letter before searching. */
const SEARCH_DELAY = 250;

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
  /** In the header, e.g. a button. */
  actions?: ReactNode;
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
  actions,
  children,
}: ListPageProps) {
  const { navigate } = useAdmin();
  const goTo = (number: number) =>
    navigate(listPath(path, { search, page: number, filter }));

  return (
    <>
      <PageTitle>{title}</PageTitle>
      {actions && <PageActions>{actions}</PageActions>}

      <div className={filter && 'grid grid-cols-2 gap-4'}>
        <Search path={path} search={search} filter={filter} />
        {filter && <Filter path={path} search={search} filter={filter} />}
      </div>

      <ItemGroup className="my-5">
        {children}
        {children.length === 0 && (
          <p className="p-4 text-muted-foreground">
            {emptyText(search, filter)}
          </p>
        )}
      </ItemGroup>

      <div className="flex items-center gap-2">
        <Button disabled={page === 1} onPress={() => goTo(page - 1)}>
          Previous
        </Button>
        <Button disabled={!hasMore} onPress={() => goTo(page + 1)}>
          Next
        </Button>
      </div>
    </>
  );
}

function emptyText(search: string, filter: ListFilter | undefined): string {
  if (search) {
    return `Nothing matches "${search}".`;
  }

  return filter?.value ? 'Nothing has this filter.' : 'Nothing here yet.';
}

interface SearchProps {
  path: string;
  search: string;
  filter?: ListFilter;
}

/** Searches while typing. */
function Search({ path, search, filter }: SearchProps) {
  const { navigate } = useAdmin();
  const [text, setText] = useState(search);

  useEffect(() => {
    if (text === search) {
      return undefined;
    }

    const to = listPath(path, { search: text, page: 1, filter });
    const timer = setTimeout(
      () => navigate(to, { replace: true }),
      SEARCH_DELAY,
    );

    return () => clearTimeout(timer);
  }, [text, search, path, filter, navigate]);

  return (
    <TextInput label="Search" type="search" value={text} onChange={setText} />
  );
}

/** `Select` takes an empty value as nothing chosen yet. */
const ALL = 'all';

function Filter({ path, search, filter }: Required<SearchProps>) {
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
