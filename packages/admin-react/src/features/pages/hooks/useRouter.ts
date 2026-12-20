import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';

import type { NavigateOptions } from '../../../hooks/useAdmin.js';
import { useLeaving } from './useLeaving.js';

/** Where the admin is, without its base path. */
export interface Location {
  path: string;
  query: Record<string, string>;
}

const browserUrl = () => window.location.pathname + window.location.search;

/**
 * The browser's URL as the admin's location. `undefined` on a server, which doesn't render pages. It's kept here, as the
 * browser's has changed already when going back, also if there are unsaved changes.
 */
export function useRouter(basePath: string) {
  const [url, setUrl] = useState<string>();
  const leaving = useLeaving();
  const { ask, hasUnsaved } = leaving;

  useLayoutEffect(() => setUrl(browserUrl()), []);

  useEffect(() => {
    function handleBack(): void {
      if (!hasUnsaved()) {
        setUrl(browserUrl());
        return;
      }

      // It's put after the one the browser went to, so that is the one before
      window.history.pushState(null, '', url);
      ask(() => window.history.back());
    }

    window.addEventListener('popstate', handleBack);

    return () => window.removeEventListener('popstate', handleBack);
  }, [url, ask, hasUnsaved]);

  const location = useMemo(
    () => (url === undefined ? undefined : toLocation(url, basePath)),
    [url, basePath],
  );
  const href = useCallback((path: string) => basePath + path, [basePath]);

  const navigate = useCallback(
    (
      path: string,
      { replace = false, force = false }: NavigateOptions = {},
    ) => {
      const next = href(path);

      function go(): void {
        window.history[replace ? 'replaceState' : 'pushState'](null, '', next);
        setUrl(browserUrl());
      }

      if (next === url) {
        return;
      }

      if (force || !hasUnsaved()) {
        go();
      } else {
        ask(go);
      }
    },
    [href, url, ask, hasUnsaved],
  );

  return { location, href, navigate, leaving };
}

function toLocation(url: string, basePath: string): Location {
  const [pathname, search] = url.split('?') as [string, string?];

  return {
    path: pathname.slice(basePath.length) || '/',
    query: Object.fromEntries(new URLSearchParams(search)),
  };
}
