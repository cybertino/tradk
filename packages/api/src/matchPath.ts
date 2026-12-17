/**
 * The params of `path` if it has the form of `pattern` (`/customers/:id`),
 * decoded; `undefined` if it doesn't.
 */
export function matchPath(
  pattern: string,
  path: string,
): Record<string, string> | undefined {
  const expected = segmentsOf(pattern);
  const actual = segmentsOf(path);

  if (expected.length !== actual.length) {
    return undefined;
  }

  const params: Record<string, string> = {};

  for (const [i, segment] of expected.entries()) {
    const value = decoded(actual[i]!);

    if (value === undefined) {
      return undefined;
    }

    if (segment.startsWith(':')) {
      params[segment.slice(1)] = value;
    } else if (segment !== value) {
      return undefined;
    }
  }

  return params;
}

/** Puts `/customers/new` before `/customers/:id`, so the first match is the closest one. */
export function comparePatterns(a: string, b: string): number {
  return sortKey(a).localeCompare(sortKey(b));
}

function sortKey(pattern: string): string {
  return segmentsOf(pattern)
    .map((segment) => (segment.startsWith(':') ? '1' : '0'))
    .join('');
}

function segmentsOf(path: string): string[] {
  return path.split('/').filter((segment) => segment !== '');
}

function decoded(segment: string): string | undefined {
  try {
    return decodeURIComponent(segment);
  } catch {
    return undefined;
  }
}
