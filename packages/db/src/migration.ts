/**
 * Migrations belong to modules: each module ships the migrations for its own
 * tables, generated with `tradk module migration generate`.
 *
 *   export default defineMigration({
 *     id: '20261129042204_add_customer_email',
 *     version: null,
 *     requires: { '@vendor/crm': '2.1.4' },
 *     async up(ctx) { ... },
 *     async down(ctx) { ... },
 *   });
 *
 * `version` is the module version the migration ships in. New migrations
 * have `null` (not released yet); `tradk module version bump` sets it to the
 * new version
 * (and `tradk module migration check`, run before publishing, refuses to
 * publish unreleased migrations).
 *
 * `requires` binds the migration to the versions of the modules it depends
 * on (the versions installed when it was generated), so the runner can order
 * it after their migrations without knowing their internal migration ids.
 *
 * Not implemented yet: the operations available on the context, and the
 * runner that applies migrations and records them.
 */

import type { ColumnType } from './columnTypes.js';
import type { ReferenceAction } from './columnSchema.js';

// ---------------------------------------------------------------------------
// Operations (database-independent; the dialect turns them into SQL)
// ---------------------------------------------------------------------------

/** A column in `createTable()`. `name` is the database column name. */
export interface MigrationColumn {
  name: string;
  /** Generic column type, e.g. `{ kind: 'string', length: 64 }`. */
  type: ColumnType;
  notNull?: boolean;
  /** Database default (a literal value). */
  default?: string | number | boolean | null;
}

export interface MigrationConstraint {
  name: string;
  columns: string[];
}

export interface MigrationTable {
  columns: MigrationColumn[];
  primaryKey?: MigrationConstraint;
  unique?: MigrationConstraint[];
}

export interface MigrationIndex extends MigrationConstraint {
  unique?: boolean;
}

export interface MigrationForeignKey extends MigrationConstraint {
  references: { table: string; columns: string[] };
  onDelete?: ReferenceAction;
  onUpdate?: ReferenceAction;
}

/**
 * What a migration's `up` / `down` receive. The operations are generic;
 * the runner (not implemented yet) applies them through the dialect.
 */
export interface MigrationContext {
  createTable(name: string, table: MigrationTable): Promise<void>;
  dropTable(name: string): Promise<void>;
  createIndex(table: string, index: MigrationIndex): Promise<void>;
  dropIndex(table: string, name: string): Promise<void>;
  addForeignKey(table: string, foreignKey: MigrationForeignKey): Promise<void>;
  dropForeignKey(table: string, name: string): Promise<void>;
}

/** A released module version, e.g. `'1.2.0'`. */
export type MigrationVersion = `${number}.${number}.${number}`;

export interface MigrationDefinition {
  /** Stable identity (recorded when applied); doesn't change if the file is renamed. */
  id: string;
  /** The module version this migration ships in; `null` until it's released. */
  version: MigrationVersion | null;
  /**
   * Removes or changes something other modules may rely on (the "contract"
   * step of expand / contract). Only allowed in a major version.
   */
  breaking?: boolean;
  /** Dependency module → the version this migration was written against. */
  requires?: Record<string, string>;
  up(ctx: MigrationContext): void | Promise<void>;
  down?(ctx: MigrationContext): void | Promise<void>;
}

export interface Migration extends MigrationDefinition {
  readonly kind: 'migration';
}

export function defineMigration(definition: MigrationDefinition): Migration {
  return { kind: 'migration', ...definition };
}

/** A module's migrations, in the order they were generated. */
export interface MigrationList {
  readonly kind: 'migrations';
  readonly migrations: readonly Migration[];
}

export function defineMigrations(migrations: Migration[]): MigrationList {
  const seen = new Set<string>();
  for (const migration of migrations) {
    if (seen.has(migration.id)) {
      throw new Error(`Duplicate migration id "${migration.id}".`);
    }
    seen.add(migration.id);
  }
  return { kind: 'migrations', migrations };
}
