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
 * (and `tradk module migration unreleased`, run before publishing, refuses
 * to publish unreleased migrations).
 *
 * `requires` binds the migration to the versions of the modules it depends
 * on (the versions installed when it was generated), so the runner can order
 * it after their migrations without knowing their internal migration ids.
 */

import type { ColumnType } from './columnTypes.js';
import type { DbGenerated } from './generatedDefaults.js';
import type { ReferenceAction } from './columnSchema.js';
import { modulePackage, type ModulePackage } from './migrations/modulePackage.js';

// ---------------------------------------------------------------------------
// Operations (database-independent; the dialect turns them into SQL)
// ---------------------------------------------------------------------------

/** A column in `createTable()`. `name` is the database column name. */
export interface MigrationColumn {
  name: string;
  /** Generic column type, e.g. `{ kind: 'string', length: 64 }`. */
  type: ColumnType;
  notNull?: boolean;
  /** Database default: a literal value, or one the database generates (`{ generate: 'uuid' }`). */
  default?: string | number | boolean | null | Pick<DbGenerated, 'generate'>;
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
  /**
   * The referenced table. `module` is the package of another module whose
   * table it is (its namespace is looked up when the migration runs);
   * left out for the module's own tables.
   */
  references: { module?: string; table: string; columns: string[] };
  onDelete?: ReferenceAction;
  onUpdate?: ReferenceAction;
}

/** What `alterColumn()` changes; keys that are left out stay as they are. */
export interface MigrationColumnChanges {
  type?: ColumnType;
  notNull?: boolean;
  /** New database default. */
  default?: MigrationColumn['default'];
  /** Removes the default. */
  dropDefault?: true;
}

/**
 * What a migration's `up` / `down` receive. The operations are generic:
 * `DbDriver` turns them into the database's SQL, and `tradk module migration
 * generate` replays them to know the schema the migrations build.
 */
export interface MigrationContext {
  createTable(name: string, table: MigrationTable): Promise<void>;
  dropTable(name: string): Promise<void>;
  renameTable(from: string, to: string): Promise<void>;

  addColumn(table: string, column: MigrationColumn): Promise<void>;
  dropColumn(table: string, name: string): Promise<void>;
  alterColumn(table: string, name: string, changes: MigrationColumnChanges): Promise<void>;
  renameColumn(table: string, from: string, to: string): Promise<void>;

  addPrimaryKey(table: string, primaryKey: MigrationConstraint): Promise<void>;
  dropPrimaryKey(table: string, name: string): Promise<void>;
  addUnique(table: string, unique: MigrationConstraint): Promise<void>;
  dropUnique(table: string, name: string): Promise<void>;
  /** Renames a primary key, unique constraint or foreign key. */
  renameConstraint(table: string, from: string, to: string): Promise<void>;

  createIndex(table: string, index: MigrationIndex): Promise<void>;
  dropIndex(table: string, name: string): Promise<void>;
  renameIndex(table: string, from: string, to: string): Promise<void>;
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

/** A module's migrations, with the module they belong to. */
export interface MigrationList extends ModulePackage {
  readonly kind: 'migrations';
  readonly migrations: readonly Migration[];
}

/**
 * The module's migrations, in order. Generated by `tradk module migration
 * generate` as `src/migrations/index.ts`:
 *
 *   export default defineMigrations(import.meta.url, [m20261129045239_create_tables]);
 *
 * `url` is a file inside the module: the module's name and version are read
 * from its package.json.
 */
export function defineMigrations(url: string, migrations: Migration[]): MigrationList {
  checkUniqueIds(migrations);

  return { kind: 'migrations', ...modulePackage(url), migrations };
}

function checkUniqueIds(migrations: Migration[]): void {
  const seen = new Set<string>();

  for (const migration of migrations) {
    if (seen.has(migration.id)) {
      throw new Error(`Duplicate migration id "${migration.id}".`);
    }

    seen.add(migration.id);
  }
}
