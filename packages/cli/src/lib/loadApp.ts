import { existsSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ModuleMigrations } from '@tradk/db';
import { loadModule, type LoadedModule } from './loadModule.js';
import { readPackageJson, type PackageJson } from './packageJson.js';

// ---------------------------------------------------------------------------
// Modules
// ---------------------------------------------------------------------------

/**
 * The migrations of the modules the app depends on: its dependencies whose
 * package.json has `"tradk": { "module": true }`, and theirs, recursively.
 */
export async function loadModuleMigrations(appDir: string): Promise<ModuleMigrations[]> {
  const lists: ModuleMigrations[] = [];

  for (const { module } of await loadDependencyModules(appDir)) {
    if (module.migrations) lists.push({ ...module.migrations, namespace: module.name as string });
  }

  return lists;
}

/** A module package and its definition. */
export interface DependencyModule {
  name: string;
  module: LoadedModule;
}

/**
 * The modules a package depends on (dependencies marked as modules, and
 * theirs, recursively), dependencies first. They have to be built.
 */
export async function loadDependencyModules(fromDir: string): Promise<DependencyModule[]> {
  const modules: DependencyModule[] = [];

  for (const dir of findModuleDirs(fromDir, new Set())) {
    const pkg = readPackageJson(dir)!;

    modules.push({ name: pkg.name as string, module: await loadModule(dir, pkg) });
  }

  return modules;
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
