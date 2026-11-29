import { existsSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { MigrationList } from '@tradk/db';
import { loadModule } from './loadModule.js';
import { readPackageJson, type PackageJson } from './packageJson.js';

// ---------------------------------------------------------------------------
// Modules
// ---------------------------------------------------------------------------

/**
 * The migrations of the modules the app depends on: its dependencies whose
 * package.json has `"tradk": { "module": true }`, and theirs, recursively.
 * The modules have to be built.
 */
export async function loadModuleMigrations(appDir: string): Promise<MigrationList[]> {
  const lists: MigrationList[] = [];
  const seen = new Set<string>();

  for (const dir of findModuleDirs(appDir, seen)) {
    const module = (await loadModule(dir, readPackageJson(dir)!)) as { migrations?: MigrationList };

    if (module.migrations) lists.push(module.migrations);
  }

  return lists;
}

/** Module package directories, dependencies first. */
function findModuleDirs(fromDir: string, seen: Set<string>): string[] {
  const dirs: string[] = [];

  for (const name of Object.keys(readPackageJson(fromDir)?.dependencies ?? {})) {
    const dir = packageDir(fromDir, name);
    const pkg = dir ? readPackageJson(dir) : undefined;

    if (!dir || !isModule(pkg) || seen.has(name)) continue;

    seen.add(name);
    dirs.push(...findModuleDirs(dir, seen), dir);
  }

  return dirs;
}

function isModule(pkg: PackageJson | undefined): boolean {
  return pkg?.tradk?.module === true;
}

/** Where `name` is installed, as seen from `fromDir` (`node_modules`, walking up). */
function packageDir(fromDir: string, name: string): string | undefined {
  for (let dir = fromDir; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name);

    if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate);

    if (dirname(dir) === dir) return undefined;
  }
}
