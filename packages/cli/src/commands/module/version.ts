import { relative, resolve } from 'node:path';
import { readModulePackage, writePackageJson } from '../../lib/packageJson.js';
import { listMigrations, setMigrationVersion } from '../../lib/migrationFiles.js';

export type BumpLevel = 'major' | 'minor' | 'patch';

export interface VersionOptions {
  cwd: string;
  dir: string;
}

/** `tradk module version`: the current version and the unreleased migrations. */
export async function showVersion(options: VersionOptions): Promise<void> {
  const moduleDir = resolve(options.cwd);
  const pkg = readModulePackage(moduleDir);
  const unreleased = listMigrations(resolve(moduleDir, options.dir)).filter(
    (m) => m.version === null,
  );
  console.log(`${pkg.name} ${pkg.version}`);
  if (unreleased.length === 0) {
    console.log('No unreleased migrations.');
    return;
  }
  console.log(`Unreleased migrations (${unreleased.length}):`);
  for (const m of unreleased) {
    console.log(`  ${m.id}${m.breaking ? '  (breaking)' : ''}`);
  }
}

/**
 * `tradk module version bump <major|minor|patch>`: bumps the version in
 * package.json and sets it on every unreleased migration. A breaking
 * migration can only be released in a major version.
 */
export async function bumpVersion(
  level: string | undefined,
  options: VersionOptions,
): Promise<void> {
  if (level !== 'major' && level !== 'minor' && level !== 'patch') {
    throw new Error('Usage: tradk module version bump <major|minor|patch>');
  }

  const moduleDir = resolve(options.cwd);
  const pkg = readModulePackage(moduleDir);
  const unreleased = listMigrations(resolve(moduleDir, options.dir)).filter(
    (m) => m.version === null,
  );

  const breaking = unreleased.filter((m) => m.breaking);
  if (breaking.length > 0 && level !== 'major') {
    throw new Error(
      `Unreleased migration ${breaking.map((m) => m.id).join(', ')} is breaking; ` +
        'it can only be released with `tradk module version bump major`.',
    );
  }

  const version = nextVersion(pkg.version, level);
  writePackageJson(moduleDir, { ...pkg, version });
  for (const m of unreleased) setMigrationVersion(m.file, version);

  console.log(`${pkg.name}: ${pkg.version} → ${version}`);
  if (unreleased.length > 0) {
    console.log(`Released ${unreleased.length} migration(s) in ${version}:`);
    for (const m of unreleased) console.log(`  ${relative(process.cwd(), m.file)}`);
  }
  console.log('Commit package.json and the migrations.');
}

/** `1.2.3` + minor → `1.3.0`. Pre-release versions aren't supported yet. */
function nextVersion(current: string, level: BumpLevel): string {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(current);
  if (!match) {
    throw new Error(
      `Can't bump "${current}": only plain versions like 1.2.3 are supported.`,
    );
  }
  const [major, minor, patch] = match.slice(1).map(Number) as [number, number, number];
  if (level === 'major') return `${major + 1}.0.0`;
  if (level === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}
