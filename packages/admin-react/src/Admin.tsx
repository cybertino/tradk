import { callRoute, comparePatterns, matchPath, type Route } from '@tradk/api';
import {
  keepPreviousData,
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { ErrorMessage } from './components/ErrorMessage.js';
import { Layout } from './components/Layout.js';
import { AdminContext, useAdmin } from './context.js';
import { navigationOf } from './navigation.js';
import type { Page, PageLocation, Pages } from './page.js';
import type { Registry } from './registry.js';
import { useRouter } from './router.js';

export interface AdminProps {
  pages: Pages;
  /** Where the contract's routes are served, e.g. `/api/admin`. */
  apiUrl: string;
  /** Where the admin itself is, e.g. `/admin`. */
  basePath?: string;
  registry?: Registry;
}

const NO_REGISTRY: Registry = new Map();

export function Admin({
  pages,
  apiUrl,
  basePath = '',
  registry = NO_REGISTRY,
}: AdminProps) {
  // Refused requests would be refused again
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const { location, href, navigate } = useRouter(basePath);

  const context = useMemo(
    () => location && { apiUrl, registry, location, href, navigate },
    [apiUrl, registry, location, href, navigate],
  );

  if (!context) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AdminContext value={context}>
        <Layout navigation={navigationOf(pages, context.location.path)}>
          <CurrentPage pages={pages} />
        </Layout>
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
    <div className="tradk-skeleton" aria-busy="true" />
  );
}
