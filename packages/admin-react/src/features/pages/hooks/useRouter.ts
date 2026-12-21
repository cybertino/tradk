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

  const scroll = useScrollPlaces(url);

  useEffect(() => {
    function handleBack(): void {
      if (!hasUnsaved()) {
        scroll.restoreNext();
        setUrl(browserUrl());
        return;
      }

      // It's put after the one the browser went to, so that is the one before
      window.history.pushState(null, '', url);
      ask(() => window.history.back());
    }

    window.addEventListener('popstate', handleBack);

    return () => window.removeEventListener('popstate', handleBack);
  }, [url, ask, hasUnsaved, scroll]);

  const location = useMemo(
    () => (url === undefined ? undefined : toLocation(url, basePath)),
    [url, basePath],
  );
  const href = useCallback((path: string) => basePath + path, [basePath]);

  const navigate = useCallback(
    (
      path: string,
      {
        replace = false,
        force = false,
        restoreScroll = false,
      }: NavigateOptions = {},
    ) => {
      const next = href(path);

      function go(): void {
        if (restoreScroll) {
          scroll.restoreNext();
        }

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
    [href, url, ask, hasUnsaved, scroll],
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

/**
 * Where the window is scrolled to on each URL, as it was last. Once asked to, it scrolls back there after the next
 * URL's page has rendered, e.g. a list that's shown as it was.
 */
function useScrollPlaces(url: string | undefined) {
  const [scroll] = useState(() => ({
    places: new Map<string, number>(),
    url,
    restoring: false,
    restoreNext() {
      this.restoring = true;
    },
  }));

  useEffect(() => {
    const keep = () => {
      if (scroll.url !== undefined) {
        scroll.places.set(scroll.url, window.scrollY);
      }
    };

    window.addEventListener('scroll', keep, { passive: true });

    return () => window.removeEventListener('scroll', keep);
  }, [scroll]);

  // Once the page has rendered, before it's painted
  useLayoutEffect(() => {
    scroll.url = url;

    if (url !== undefined && scroll.restoring) {
      scroll.restoring = false;
      window.scrollTo(0, scroll.places.get(url) ?? 0);
    }
  }, [url, scroll]);

  return scroll;
}
