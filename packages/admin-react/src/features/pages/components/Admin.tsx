import { callRoute, comparePatterns, matchPath, type Route } from '@tradk/api';
import {
  keepPreviousData,
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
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
import type { AdminComponents } from '../../slots/slot.types.js';
import { useRouter } from '../hooks/useRouter.js';
import type { Page, PageLocation, Pages } from '../page.types.js';
import { navigationOf } from '../utils/navigation.js';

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
  const { location, href, navigate } = useRouter(basePath);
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
      },
    [apiUrl, uploadFile, components, location, pages, href, navigate],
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
          <div ref={layout.setDialogOutlet} className="font-sans" />
        </LayoutContext>
      </AdminContext>
    </QueryClientProvider>
  );
}

function CurrentPage({ pages }: { pages: Pages }) {
  const { location } = useAdmin();
  const sorted = useMemo(
    () =>
      Object.entries(pages).sort(([, a], [, b]) =>
        comparePatterns(a.path, b.path),
      ),
    [pages],
  );

  for (const [name, page] of sorted) {
    const params = matchPath(page.path, location.path);

    if (params) {
      return (
        <PageContent
          key={name + JSON.stringify(params)}
          page={page}
          location={{ params, query: location.query }}
        />
      );
    }
  }

  return <ErrorMessage message="Page not found" />;
}

interface PageContentProps {
  page: Page;
  location: PageLocation;
}

function PageContent({ page, location }: PageContentProps) {
  const { component: Component, source } = page;

  if (!source) {
    return <Component />;
  }

  return <SourceContent page={page} source={source} location={location} />;
}

function SourceContent({
  page,
  source,
  location,
}: PageContentProps & { source: Route }) {
  const { apiUrl } = useAdmin();
  const { component: Component, transform } = page;
  const request = page.input?.(location) ?? {};

  const { data, error } = useQuery({
    queryKey: ['route', source.method, source.path, request],
    // While the next page or search loads, the current one stays
    placeholderData: keepPreviousData,

    queryFn: async () => {
      const [body, refused] = await callRoute(apiUrl, source, request);

      if (refused) {
        throw refused;
      }

      return { body };
    },
  });

  if (error) {
    return <ErrorMessage message={error.message} />;
  }

  return data ? (
    <Component {...transform!({ data: data.body }, location)} />
  ) : (
    <Skeleton className="h-14" aria-busy="true" />
  );
}
