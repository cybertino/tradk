import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface PackageJson {
  name?: string;
  version?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  tradk?: { module?: boolean };
  [key: string]: unknown;
}

export function readPackageJson(dir: string): PackageJson | undefined {
  const file = join(dir, 'package.json');
  if (!existsSync(file)) return undefined;
  return JSON.parse(readFileSync(file, 'utf8')) as PackageJson;
}

/** Reads the module's package.json, which must have a name and a version. */
export function readModulePackage(dir: string): PackageJson & { name: string; version: string } {
  const pkg = readPackageJson(dir);
  if (!pkg?.name || !pkg.version) {
    throw new Error(`No package.json with a "name" and "version" found in ${dir}.`);
  }
  return pkg as PackageJson & { name: string; version: string };
}

export function writePackageJson(dir: string, pkg: PackageJson): void {
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
}
