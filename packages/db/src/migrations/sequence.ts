import type { Migration } from '../migration.js';
import { checkNamespace, TRADK_NAMESPACE } from '../namespaces.js';

/**
 * One installed package's migrations, as passed to `DbDriver.applyMigrations()`:
 * its `defineMigrations(...)` (`MigrationList`), with the core's name or the
 * plugin's key as the namespace.
 */
export interface PackageMigrations {
  /** The package's name, e.g. `'@vendor/crm'`. */
  name: string;
  /** The installed version of the package, e.g. `'2.1.4'`. */
  version: string;
  /** Where the package's tables live: the core's name or the plugin's key (see `namespaces.ts`). */
  namespace: string;
  migrations: readonly Migration[];
  /** The app's key for a plugin, which its columns in the core's tables start with. The core has none. */
  key?: string;
  /**
   * The package being developed in this project. Only its unreleased
   * migrations (`version: null`) may run; an installed dependency with
   * unreleased migrations was published without `tradk version bump`.
   */
  local?: boolean;
  /**
   * The framework's own tables (e.g. the job queue's): neither the core nor a
   * plugin. Its migrations run first and don't depend on the core.
   */
  system?: true;
}

/** A migration in the overall sequence. */
export interface SequencedMigration {
  package: string;
  migration: Migration;
}

/** Unique key of a migration across packages. */
export function migrationKey(pkg: string, id: string): string {
  return `${pkg}/${id}`;
}

/** The app's core: the one package without a key. */
export function coreOf(
  packages: PackageMigrations[],
): PackageMigrations | undefined {
  return packages.find(isCore);
}

function isCore(pkg: PackageMigrations): boolean {
  return pkg.key === undefined && !pkg.system;
}

/** The packages of the core's plugins. */
export function pluginsOf(packages: PackageMigrations[]): PackageMigrations[] {
  return packages.filter((pkg) => pkg.key !== undefined);
}

// ---------------------------------------------------------------------------
// Sequence
// ---------------------------------------------------------------------------

/**
 * Orders the migrations of the core and its plugins. The core's run in their
 * own order, and each of a plugin's right after the ones that existed in the
 * core's version it was written for: later ones may rename or drop what it
 * uses. Plugins don't depend on each other.
 */
export function buildMigrationSequence(
  packages: PackageMigrations[],
): SequencedMigration[] {
  checkPackages(packages);

  const system = packages
    .filter((pkg) => pkg.system)
    .flatMap(({ name, migrations }) =>
      migrations.map((migration) => ({ package: name, migration })),
    );

  return [...system, ...orderMigrations(coreOf(packages), pluginsOf(packages))];
}

/** What ordering needs to know about a package. */
export type VersionedMigrations = Pick<
  PackageMigrations,
  'name' | 'version' | 'migrations'
>;

/** `buildMigrationSequence()` without checking that the packages fit together in an app. */
export function orderMigrations(
  core: VersionedMigrations | undefined,
  plugins: VersionedMigrations[],
): SequencedMigration[] {
  const own = (core?.migrations ?? []).map((migration) => [
    { package: core!.name, migration },
  ]);

  // Slot 0 is before the core's first migration, slot 1 right after it, ...
  const slots: SequencedMigration[][] = [[], ...own];

  for (const plugin of plugins) {
    let slot = 0;

    for (const migration of plugin.migrations) {
      slot = Math.max(slot, core ? slotAfter(core, plugin, migration) : 0);
      slots[slot]!.push({ package: plugin.name, migration });
    }
  }

  return slots.flat();
}

/** How many of the core's migrations existed when the plugin's was written. */
function slotAfter(
  core: VersionedMigrations,
  plugin: VersionedMigrations,
  migration: Migration,
): number {
  if (migration.core === false) {
    return 0;
  }

  const version = requiredCore(core, plugin, migration);

  const existed = core.migrations.map((candidate) =>
    existedFor(candidate, version, migration),
  );

  return existed.lastIndexOf(true) + 1;
}

/**
 * Unreleased migrations have no version to tell; ids start with a timestamp,
 * so the older id was first.
 */
function existedFor(
  candidate: Migration,
  version: string,
  dependent: Migration,
): boolean {
  if (candidate.version === null) {
    return candidate.id < dependent.id;
  }

  return compareVersions(candidate.version, version) <= 0;
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

function checkPackages(packages: PackageMigrations[]): void {
  const names = new Set<string>();
  const namespaces = new Map<string, string>();

  for (const pkg of packages) {
    const { name, namespace } = pkg;
    const other = namespaces.get(namespace);

    if (names.has(name)) throw new Error(`Package "${name}" is listed twice.`);

    if (!pkg.system || namespace !== TRADK_NAMESPACE) {
      checkNamespace(namespace, name);
    }

    if (other)
      throw new Error(
        `Packages "${other}" and "${name}" are both named "${namespace}".`,
      );

    checkReleased(pkg);
    names.add(name);
    namespaces.set(namespace, name);
  }

  checkOneCore(packages);
}

function checkOneCore(packages: PackageMigrations[]): void {
  const cores = packages.filter(isCore);

  if (cores.length > 1) {
    throw new Error(
      `An app has one core, but got ${cores.map((core) => core.name).join(' and ')}.`,
    );
  }
}

function checkReleased(pkg: PackageMigrations): void {
  const unreleased = pkg.migrations.find(
    (migration) => migration.version === null,
  );

  if (!unreleased || pkg.local) return;

  throw new Error(
    `${pkg.name} contains the unreleased migration "${unreleased.id}": it was published ` +
      'without `tradk version bump`.',
  );
}

/** The core's version a plugin's migration was written for; the installed one can't be older. */
function requiredCore(
  core: VersionedMigrations,
  plugin: VersionedMigrations,
  migration: Migration,
): string {
  if (!migration.core) {
    throw new Error(
      `${plugin.name}/${migration.id} needs \`core\`: the version of ${core.name} it was written for.`,
    );
  }

  if (compareVersions(core.version, migration.core) < 0) {
    throw new Error(
      `${plugin.name}/${migration.id} requires ${core.name} ${migration.core}; ` +
        `${core.version} is installed. Upgrade ${core.name}.`,
    );
  }

  return migration.core;
}

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

/** Compares `1.2.3`-style versions (`2.1` counts as `2.1.0`). */
export function compareVersions(a: string, b: string): number {
  const left = versionParts(a);
  const right = versionParts(b);

  for (let i = 0; i < 3; i++) {
    const difference = left[i]! - right[i]!;

    if (difference !== 0) return difference;
  }

  return 0;
}

function versionParts(version: string): number[] {
  const parts = version.split('-')[0]!.split('.').map(Number);

  if (parts.some(Number.isNaN))
    throw new Error(`Invalid version "${version}".`);

  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}
