import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface PackageJson {
  name?: string;
  version?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  /**
   * `core`: `true` if the package is a core, which plugins extend; `false` if
   * it's a plugin that uses nothing of its core, so it works with any.
   */
  tradk?: { core?: boolean };
  [key: string]: unknown;
}

export function readPackageJson(dir: string): PackageJson | undefined {
  const file = join(dir, 'package.json');
  if (!existsSync(file)) return undefined;
  return JSON.parse(readFileSync(file, 'utf8')) as PackageJson;
}

/** Reads the package's package.json, which must have a name and a version. */
export function readNamedPackage(
  dir: string,
): PackageJson & { name: string; version: string } {
  const pkg = readPackageJson(dir);
  if (!pkg?.name || !pkg.version) {
    throw new Error(
      `No package.json with a "name" and "version" found in ${dir}.`,
    );
  }
  return pkg as PackageJson & { name: string; version: string };
}

export function writePackageJson(dir: string, pkg: PackageJson): void {
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
}

/** Where `name` is installed, as seen from `fromDir` (`node_modules`, walking up). */
export function packageDir(fromDir: string, name: string): string | undefined {
  for (let dir = fromDir; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name);

    if (existsSync(join(candidate, 'package.json')))
      return realpathSync(candidate);

    if (dirname(dir) === dir) return undefined;
  }
}
