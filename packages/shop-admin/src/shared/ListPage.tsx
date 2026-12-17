import {
  Button,
  Select,
  TextInput,
  useAdmin,
  type PageLocation,
} from '@tradk/admin-react';
import { type ReactNode, useEffect, useState } from 'react';

/** How long to wait for the next letter before searching. */
const SEARCH_DELAY = 250;

/** Where a list is: in the URL, so it can be shared and gone back to. */
export interface ListLocation {
  search: string;
  page: number;
}

export function listLocation({ query }: PageLocation): ListLocation {
  return { search: query.search ?? '', page: Number(query.page ?? 1) };
}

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

interface ListPageProps extends ListLocation {
  title: string;
  /** The page's own path, e.g. `/customers`. */
  path: string;
  hasMore: boolean;
  filter?: ListFilter;
  /** Next to the title. */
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
      <div className="tradk-header">
        <h1>{title}</h1>
        {actions}
      </div>

      <div className={filter && 'tradk-columns'}>
        <Search path={path} search={search} filter={filter} />
        {filter && <Filter path={path} search={search} filter={filter} />}
      </div>

      <div className="tradk-list">
        {children}
        {children.length === 0 && <p>{emptyText(search, filter)}</p>}
      </div>

      <div className="tradk-actions">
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
  { search, page, filter }: ListLocation & { filter?: ListFilter },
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
