import { useCallback, useMemo, useSyncExternalStore } from 'react';

/** Where the admin is, without its base path. */
export interface Location {
  path: string;
  query: Record<string, string>;
}

const NAVIGATED = 'tradk:navigated';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAVIGATED, onChange);

  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAVIGATED, onChange);
  };
}

/** The browser's URL as the admin's location. `undefined` on a server, which doesn't render pages. */
export function useRouter(basePath: string) {
  const url = useSyncExternalStore(
    subscribe,
    () => window.location.pathname + window.location.search,
    () => undefined,
  );

  const location = useMemo(
    () => (url === undefined ? undefined : toLocation(url, basePath)),
    [url, basePath],
  );
  const href = useCallback((path: string) => basePath + path, [basePath]);

  const navigate = useCallback(
    (path: string, { replace = false } = {}) => {
      window.history[replace ? 'replaceState' : 'pushState'](
        null,
        '',
        href(path),
      );
      window.dispatchEvent(new Event(NAVIGATED));
    },
    [href],
  );

  return { location, href, navigate };
}

function toLocation(url: string, basePath: string): Location {
  const [pathname, search] = url.split('?') as [string, string?];

  return {
    path: pathname.slice(basePath.length) || '/',
    query: Object.fromEntries(new URLSearchParams(search)),
  };
}
