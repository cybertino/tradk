import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { MigrationList } from '@tradk/db';
import type { PackageJson } from './packageJson.js';

/** What the CLI reads from a module definition. */
export interface LoadedModule {
  name?: string;
  tables?: Record<string, unknown>;
  migrations?: MigrationList;
}

/**
 * The module's built entry point (`exports["."]`, or `main`). The CLI loads
 * the compiled module, so it has to be built first.
 */
function entryPoint(moduleDir: string, pkg: PackageJson): string {
  const exports = pkg.exports as string | Record<string, unknown> | undefined;
  const fromExports =
    typeof exports === 'string'
      ? exports
      : typeof exports?.['.'] === 'string'
        ? (exports['.'] as string)
        : undefined;
  const entry = fromExports ?? (pkg.main as string | undefined) ?? 'index.js';
  return resolve(moduleDir, entry);
}

/** Loads the module definition (its default export) from its build output. */
export async function loadModule(
  moduleDir: string,
  pkg: PackageJson,
): Promise<LoadedModule> {
  const entry = entryPoint(moduleDir, pkg);
  if (!existsSync(entry)) {
    throw new Error(
      `The module isn't built: ${entry} doesn't exist. Build it first (e.g. \`pnpm build\`).`,
    );
  }
  const loaded = (await import(pathToFileURL(entry).href)) as {
    default?: LoadedModule;
  };
  if (!loaded.default || typeof loaded.default !== 'object') {
    throw new Error(`${entry} has no default export (the module's defineModule(...)).`);
  }
  return loaded.default;
}

/**
 * `@tradk/db` as the module itself resolves it, so the CLI reads the module's
 * tables with the same copy of the library that created them.
 */
export async function loadDbLibrary(moduleDir: string): Promise<typeof import('@tradk/db')> {
  const require = createRequire(join(moduleDir, 'package.json'));
  let path: string;
  try {
    path = require.resolve('@tradk/db');
  } catch {
    throw new Error(`@tradk/db can't be found from ${moduleDir}. Is it a dependency of the module?`);
  }
  return (await import(pathToFileURL(path).href)) as typeof import('@tradk/db');
}
