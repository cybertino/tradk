import { comparePatterns, matchPath } from '../matchPath.js';
import type { Route } from '../route.js';

export interface NamedRoute {
  name: string;
  route: Route;
}

/** The routes in the order to try them. Two for the same requests are a mistake. */
export function sortedRoutes(routes: Record<string, Route>): NamedRoute[] {
  const named = Object.entries(routes).map(([name, route]) => ({
    name,
    route,
  }));
  const seen = new Map<string, string>();

  for (const { name, route } of named) {
    const key = `${route.method} ${route.path.replace(/:\w+/g, ':')}`;

    if (seen.has(key)) {
      throw new Error(
        `The routes "${seen.get(key)}" and "${name}" have the same method and path.`,
      );
    }

    seen.set(key, name);
  }

  return named.sort((a, b) => comparePatterns(a.route.path, b.route.path));
}

export function matchRoute(
  routes: NamedRoute[],
  method: string,
  path: string,
): (NamedRoute & { params: Record<string, string> }) | undefined {
  for (const { name, route } of routes) {
    const params =
      route.method === method.toLowerCase()
        ? matchPath(route.path, path)
        : undefined;

    if (params) {
      return { name, route, params };
    }
  }

  return undefined;
}
