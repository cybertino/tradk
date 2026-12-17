import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AnyTableExtension, MigrationList } from '@tradk/db';
import type { PackageJson } from './packageJson.js';

/** What the CLI reads from a core or plugin. */
export interface LoadedDefinition {
  name?: string;
  tables?: Record<string, unknown>;
  extensions?: AnyTableExtension[];
  migrations?: MigrationList;
}

/**
 * The package's built entry point (`exports["."]`, or `main`). The CLI loads
 * the compiled package, so it has to be built first.
 */
function entryPoint(pkgDir: string, pkg: PackageJson): string {
  const exports = pkg.exports as string | Record<string, unknown> | undefined;
  const fromExports =
    typeof exports === 'string'
      ? exports
      : typeof exports?.['.'] === 'string'
        ? (exports['.'] as string)
        : undefined;
  const entry = fromExports ?? (pkg.main as string | undefined) ?? 'index.js';
  return resolve(pkgDir, entry);
}

/** Loads a core's definition from its build output. */
export async function loadCoreDefinition(
  pkgDir: string,
  pkg: PackageJson,
): Promise<LoadedDefinition> {
  const definition = await loadDefinition(pkgDir, pkg);

  if (typeof definition !== 'object') {
    throw new Error(
      `${pkg.name ?? pkgDir} is a plugin, so it can't be used as a core.`,
    );
  }

  return definition as LoadedDefinition;
}

/** The package's default export: an object, or a plugin's function. */
export async function loadDefinition(
  pkgDir: string,
  pkg: PackageJson,
): Promise<object> {
  const entry = entryPoint(pkgDir, pkg);
  if (!existsSync(entry)) {
    throw new Error(
      `It isn't built: ${entry} doesn't exist. Build it first (e.g. \`pnpm build\`).`,
    );
  }
  const loaded = (await import(pathToFileURL(entry).href)) as {
    default?: unknown;
  };

  if (
    !loaded.default ||
    !['object', 'function'].includes(typeof loaded.default)
  ) {
    throw new Error(
      `${entry} has no default export (defineCore(...) or definePlugin(...)).`,
    );
  }

  return loaded.default as object;
}

/**
 * `@tradk/db` as the package itself resolves it, so the CLI reads the package's
 * tables with the same copy of the library that created them.
 */
export async function loadDbLibrary(
  pkgDir: string,
): Promise<typeof import('@tradk/db')> {
  const require = createRequire(join(pkgDir, 'package.json'));
  let path: string;
  try {
    path = require.resolve('@tradk/db');
  } catch {
    throw new Error(
      `@tradk/db can't be found from ${pkgDir}. Is it a dependency of the package?`,
    );
  }
  return (await import(pathToFileURL(path).href)) as typeof import('@tradk/db');
}
