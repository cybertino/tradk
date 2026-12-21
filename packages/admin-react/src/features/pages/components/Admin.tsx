import { comparePatterns, matchPath, type Route } from '@tradk/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';

import { ErrorMessage } from '../../../components/ErrorMessage.js';
import { Layout } from '../../../components/Layout.js';
import { Skeleton } from '../../../primitives/Skeleton.js';
import {
  AdminContext,
  type UploadFile,
  useAdmin,
} from '../../../hooks/useAdmin.js';
import { LayoutContext, useLayoutState } from '../../../hooks/useLayout.js';
import { useSource } from '../../../hooks/useSource.js';
import { useSourcePages } from '../../../hooks/useSourcePages.js';
import type { AdminComponents } from '../../slots/slot.types.js';
import { useRouter } from '../hooks/useRouter.js';
import { useLastVisits } from '../hooks/useLastVisits.js';
import type { MoreRows, Page, PageLocation, Pages } from '../page.types.js';
import { navigationOf } from '../utils/navigation.js';
import { LeaveDialog } from './LeaveDialog.js';

export interface AdminProps {
  pages: Pages;
  /** Above the menu: the shop's name or its logo. */
  title?: ReactNode;
  /** Where the contract's routes are served, e.g. `/api/admin`. */
  apiUrl: string;
  /** Where the admin itself is, e.g. `/admin`. */
  basePath?: string;
  /** Stores a file where the app has them, and returns its URL. Without it, images can't be added. */
  uploadFile?: UploadFile;
  /** What the app puts in the slots: `defineComponents()`. */
  components?: AdminComponents;
}

const NO_COMPONENTS: AdminComponents = new Map();

export function Admin({
  pages,
  title = 'Admin',
  apiUrl,
  basePath = '',
  uploadFile,
  components = NO_COMPONENTS,
}: AdminProps) {
  // Refused requests would be refused again
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const { location, href, navigate, leaving } = useRouter(basePath);
  const { keepUnsaved } = leaving;
  const lastVisitOf = useLastVisits(location);
  const layout = useLayoutState();

  const context = useMemo(
    () =>
      location && {
        apiUrl,
        uploadFile,
        components,
        location,
        navigation: navigationOf(pages, location.path),
        href,
        navigate,
        lastVisitOf,
        keepUnsaved,
      },
    [
      apiUrl,
      uploadFile,
      components,
      location,
      pages,
      href,
      navigate,
      lastVisitOf,
      keepUnsaved,
    ],
  );

  if (!context) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AdminContext value={context}>
        <LayoutContext value={layout}>
          <Layout title={title} navigation={context.navigation}>
            <CurrentPage pages={pages} />
          </Layout>
          <LeaveDialog
            open={leaving.asking}
            onStay={leaving.stay}
            onDiscard={leaving.discard}
          />
          <div ref={layout.setDialogOutlet} className="font-sans" />
        </LayoutContext>
      </AdminContext>
    </QueryClientProvider>
  );
}

function CurrentPage({ pages }: { pages: Pages }) {
  const { location } = useAdmin();
  const places = useMemo(() => placesOf(pages), [pages]);

  for (const { name, page, path } of places) {
    const params = matchPath(path, location.path);

    if (params) {
      return (
        <PageContent
          key={name + JSON.stringify(matchPath(page.path, location.path))}
          page={page}
          location={{ params, query: location.query }}
        />
      );
    }
  }

  return <ErrorMessage message="Page not found" />;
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

interface PageContentProps {
  page: Page;
  location: PageLocation;
}

function PageContent({ page, location }: PageContentProps) {
  const { component: Component, source, rows } = page;

  if (!source) {
    return <Component />;
  }

  if (rows) {
    return (
      <ListContent
        page={page}
        source={source}
        rows={rows}
        location={location}
      />
    );
  }

  return <SourceContent page={page} source={source} location={location} />;
}

/** There are none to load, for a page that isn't a list. */
const NO_MORE: MoreRows = { load: () => {}, loading: false };

function SourceContent({
  page,
  source,
  location,
}: PageContentProps & { source: Route }) {
  const loading = useSource(source, page.input?.(location) ?? {});

  return (
    <LoadedContent
      page={page}
      location={location}
      {...loading}
      more={NO_MORE}
    />
  );
}

function ListContent({
  page,
  source,
  rows,
  location,
}: PageContentProps & { source: Route; rows: string }) {
  const loading = useSourcePages(source, page.input?.(location) ?? {}, rows);

  return <LoadedContent page={page} location={location} {...loading} />;
}

interface LoadedContentProps extends PageContentProps {
  data: unknown;
  loaded: boolean;
  error: { message: string } | null;
  more: MoreRows;
}

function LoadedContent({
  page,
  location,
  data,
  loaded,
  error,
  more,
}: LoadedContentProps) {
  const { component: Component, transform } = page;

  if (error) {
    return <ErrorMessage message={error.message} />;
  }

  return loaded ? (
    <Component {...transform!({ data, more }, location)} />
  ) : (
    <Skeleton className="h-14" aria-busy="true" />
  );
}
