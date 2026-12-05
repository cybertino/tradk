import type { Migration } from '../migration.js';
import { checkNamespace } from '../namespaces.js';

/**
 * One installed module's migrations, as passed to `DbDriver.applyMigrations()`:
 * its `defineMigrations(...)` (`MigrationList`), and its module name as the
 * namespace.
 */
export interface ModuleMigrations {
  /** The module's package name, e.g. `'@vendor/crm'`. */
  name: string;
  /** The installed version of the module, e.g. `'2.1.4'`. */
  version: string;
  /** Where the module's tables live: the module's name (see `namespaces.ts`). */
  namespace: string;
  migrations: readonly Migration[];
  /**
   * The module being developed in this project. Only its unreleased
   * migrations (`version: null`) may run; an installed dependency with
   * unreleased migrations was published without `tradk module version bump`.
   */
  local?: boolean;
}

/** A migration in the overall sequence. */
export interface SequencedMigration {
  module: string;
  migration: Migration;
}

/** Unique key of a migration across modules. */
export function migrationKey(module: string, id: string): string {
  return `${module}/${id}`;
}

// ---------------------------------------------------------------------------
// Sequence
// ---------------------------------------------------------------------------

/**
 * Orders the migrations of all modules:
 * - each module's migrations in their own order;
 * - a migration with `requires: { '@vendor/crm': '2.1.4' }` after all of
 *   crm's migrations released in 2.1.4 or earlier.
 *
 * When several migrations could run next, the one whose prerequisites
 * finished most recently goes first, so a migration runs right after the
 * dependency migrations it was written against (as it did when generated).
 */
export function buildMigrationSequence(modules: ModuleMigrations[]): SequencedMigration[] {
  const byName = indexModules(modules);

  validateModules(modules, byName);

  const nodes = createNodes(modules, byName);

  return orderNodes(nodes).map((node) => ({
    module: node.module,
    migration: node.migration,
  }));
}

function indexModules(modules: ModuleMigrations[]): Map<string, ModuleMigrations> {
  const byName = new Map<string, ModuleMigrations>();
  const byNamespace = new Map<string, string>();

  for (const module of modules) {
    if (byName.has(module.name)) {
      throw new Error(`Module "${module.name}" is listed twice.`);
    }

    checkNamespace(module.namespace, module.name);

    const other = byNamespace.get(module.namespace);

    if (other) {
      throw new Error(
        `Modules "${other}" and "${module.name}" are both named "${module.namespace}".`,
      );
    }

    byName.set(module.name, module);
    byNamespace.set(module.namespace, module.name);
  }

  return byName;
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

function validateModules(
  modules: ModuleMigrations[],
  byName: Map<string, ModuleMigrations>,
): void {
  for (const module of modules) {
    for (const migration of module.migrations) {
      checkReleased(module, migration);
      checkRequires(module, migration, byName);
    }
  }
}

function checkReleased(module: ModuleMigrations, migration: Migration): void {
  if (migration.version !== null || module.local) return;

  throw new Error(
    `${module.name} contains the unreleased migration "${migration.id}": it was published ` +
      'without `tradk module version bump`.',
  );
}

function checkRequires(
  module: ModuleMigrations,
  migration: Migration,
  byName: Map<string, ModuleMigrations>,
): void {
  for (const [name, required] of Object.entries(migration.requires ?? {})) {
    const dependency = byName.get(name);

    if (!dependency) {
      throw new Error(
        `${module.name}/${migration.id} requires ${name} ${required}, which isn't installed.`,
      );
    }

    if (compareVersions(dependency.version, required) < 0) {
      throw new Error(
        `${module.name}/${migration.id} requires ${name} ${required}; ` +
          `${dependency.version} is installed. Upgrade ${name}.`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Graph
// ---------------------------------------------------------------------------

interface Node {
  key: string;
  module: string;
  migration: Migration;
  /** Position in the input (module order, then migration order): the final tie-breaker. */
  position: number;
  prerequisites: Node[];
}

function createNodes(
  modules: ModuleMigrations[],
  byName: Map<string, ModuleMigrations>,
): Node[] {
  const nodes = new Map<string, Node>();
  let position = 0;

  for (const module of modules) {
    for (const migration of module.migrations) {
      const key = migrationKey(module.name, migration.id);

      nodes.set(key, { key, module: module.name, migration, position: position++, prerequisites: [] });
    }
  }

  for (const module of modules) {
    addPrerequisites(module, byName, nodes);
  }

  return [...nodes.values()];
}

/** A migration depends on the previous one of its module, and on what it `requires`. */
function addPrerequisites(
  module: ModuleMigrations,
  byName: Map<string, ModuleMigrations>,
  nodes: Map<string, Node>,
): void {
  const migrations = module.migrations;

  migrations.forEach((migration, index) => {
    const node = nodes.get(migrationKey(module.name, migration.id))!;
    const previous = migrations[index - 1];

    if (previous) {
      node.prerequisites.push(nodes.get(migrationKey(module.name, previous.id))!);
    }

    for (const [name, required] of Object.entries(migration.requires ?? {})) {
      const last = lastMigrationUpTo(byName.get(name)!, required);

      if (last) node.prerequisites.push(nodes.get(migrationKey(name, last.id))!);
    }
  });
}

/** The dependency's last migration released in `version` or earlier. */
function lastMigrationUpTo(module: ModuleMigrations, version: string): Migration | undefined {
  let last: Migration | undefined;

  for (const migration of module.migrations) {
    if (migration.version !== null && compareVersions(migration.version, version) <= 0) {
      last = migration;
    }
  }

  return last;
}

/**
 * Topological order (Kahn's algorithm). Among the migrations that are
 * ready, it picks the one that became ready last, then the earliest input
 * position.
 */
function orderNodes(nodes: Node[]): Node[] {
  const remaining = new Map(nodes.map((node) => [node, new Set(node.prerequisites)]));
  const readyAt = new Map<Node, number>();
  const ordered: Node[] = [];

  for (const node of nodes) {
    if (node.prerequisites.length === 0) readyAt.set(node, 0);
  }

  for (let step = 1; readyAt.size > 0; step++) {
    const next = pickNext(readyAt);

    readyAt.delete(next);
    remaining.delete(next);
    ordered.push(next);

    for (const [node, prerequisites] of remaining) {
      if (prerequisites.delete(next) && prerequisites.size === 0) readyAt.set(node, step);
    }
  }

  if (remaining.size > 0) {
    const stuck = [...remaining.keys()].map((node) => node.key).join(', ');

    throw new Error(`Migrations depend on each other in a cycle: ${stuck}.`);
  }

  return ordered;
}

function pickNext(readyAt: Map<Node, number>): Node {
  let best: Node | undefined;

  for (const [node, at] of readyAt) {
    const bestAt = best ? readyAt.get(best)! : -1;

    if (!best || at > bestAt || (at === bestAt && node.position < best.position)) {
      best = node;
    }
  }

  return best!;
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

  if (parts.some(Number.isNaN)) throw new Error(`Invalid version "${version}".`);

  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}
