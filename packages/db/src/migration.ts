/**
 * Migrations belong to packages: each package ships the migrations for its own
 * tables, generated with `tradk migration generate`.
 *
 *   export default defineMigration({
 *     id: '20261129042204_add_customer_email',
 *     version: null,
 *     core: '2.1.4',
 *     async up(ctx) { ... },
 *     async down(ctx) { ... },
 *   });
 *
 * `version` is the package version the migration ships in. New migrations
 * have `null` (not released yet); `tradk version bump` sets it to the new
 * version (and `tradk migration unreleased`, run before publishing, refuses
 * to publish unreleased migrations).
 *
 * `core`, in a plugin's migrations, is the version of the core it was written
 * for (the one installed when it was generated), so the runner can order it
 * after the core's migrations without knowing their ids. It's `false` in a
 * plugin that uses nothing of its core, so it works with any.
 */

import type { ColumnType } from './columnTypes.js';
import type { DbGenerated } from './generatedDefaults.js';
import type { ReferenceAction } from './columnSchema.js';
import { packageInfo, type PackageInfo } from './migrations/packageInfo.js';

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

export interface MigrationUnique extends MigrationConstraint {
  /** Two rows with `null` in the same columns are equal too. */
  nullsNotDistinct?: boolean;
}

export interface MigrationTable {
  columns: MigrationColumn[];
  primaryKey?: MigrationConstraint;
  unique?: MigrationUnique[];
}

export interface MigrationIndex extends MigrationConstraint {
  unique?: boolean;
}

export interface MigrationForeignKey extends MigrationConstraint {
  /**
   * The referenced table. `core`: in a plugin's migrations, a table of the
   * core rather than the plugin's own.
   */
  references: { core?: true; table: string; columns: string[] };
  onDelete?: ReferenceAction;
  onUpdate?: ReferenceAction;
}

/** Rows to copy from one of the package's tables to another. */
export interface MigrationCopy {
  from: string;
  to: string;
  /** The columns of `to`, each with the column of `from` it gets. The others get their defaults. */
  columns: Record<string, string>;
  /** Only rows whose `column` is (or isn't) among the values of another table's column. */
  where?: { column: string; not?: boolean; in: MigrationColumnRef };
}

/** A column of another table, which can't have `null`. */
export interface MigrationColumnRef {
  table: string;
  column: string;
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
 * `DbDriver` turns them into the database's SQL, and `tradk migration
 * generate` replays them to know the schema the migrations build.
 */
export interface MigrationContext {
  createTable(name: string, table: MigrationTable): Promise<void>;
  dropTable(name: string): Promise<void>;
  renameTable(from: string, to: string): Promise<void>;

  addColumn(table: string, column: MigrationColumn): Promise<void>;
  dropColumn(table: string, name: string): Promise<void>;
  alterColumn(
    table: string,
    name: string,
    changes: MigrationColumnChanges,
  ): Promise<void>;
  renameColumn(table: string, from: string, to: string): Promise<void>;

  addPrimaryKey(table: string, primaryKey: MigrationConstraint): Promise<void>;
  dropPrimaryKey(table: string, name: string): Promise<void>;
  addUnique(table: string, unique: MigrationUnique): Promise<void>;
  dropUnique(table: string, name: string): Promise<void>;
  /** Renames a primary key, unique constraint or foreign key. */
  renameConstraint(table: string, from: string, to: string): Promise<void>;

  createIndex(table: string, index: MigrationIndex): Promise<void>;
  dropIndex(table: string, name: string): Promise<void>;
  renameIndex(table: string, from: string, to: string): Promise<void>;
  addForeignKey(table: string, foreignKey: MigrationForeignKey): Promise<void>;
  dropForeignKey(table: string, name: string): Promise<void>;

  /** Copies rows, e.g. into a table that takes over a part of another. Written by hand: `generate` only compares tables. */
  copyRows(copy: MigrationCopy): Promise<void>;

  /**
   * A table of the core that this plugin extends (`TableExtension()`).
   * Columns and constraints are named as in the plugin; the app's key for it
   * is added when the migration runs:
   *
   *   // column reviews_rating
   *   await ctx.coreTable('products').addColumn({ name: 'rating', ... });
   */
  coreTable(name: string): CoreTable;
}

/**
 * What a plugin's migration can do to a table of the core: add columns, and
 * change the ones the plugin's migrations added.
 */
export interface CoreTable {
  addColumn(column: MigrationColumn): Promise<void>;
  dropColumn(name: string): Promise<void>;
  alterColumn(name: string, changes: MigrationColumnChanges): Promise<void>;
  renameColumn(from: string, to: string): Promise<void>;

  addUnique(unique: MigrationUnique): Promise<void>;
  dropUnique(name: string): Promise<void>;
  /** Renames a unique constraint or foreign key. */
  renameConstraint(from: string, to: string): Promise<void>;

  addForeignKey(foreignKey: MigrationForeignKey): Promise<void>;
  dropForeignKey(name: string): Promise<void>;
}

/** A released package version, e.g. `'1.2.0'`. */
export type MigrationVersion = `${number}.${number}.${number}`;

export interface MigrationDefinition {
  /** Stable identity (recorded when applied); doesn't change if the file is renamed. */
  id: string;
  /** The package version this migration ships in; `null` until it's released. */
  version: MigrationVersion | null;
  /**
   * Removes or changes something other packages may rely on (the "contract"
   * step of expand / contract). Only allowed in a major version.
   */
  breaking?: boolean;
  /** In a plugin: the version of the core this migration was written for, or `false` if it works with any. */
  core?: string | false;
  up(ctx: MigrationContext): void | Promise<void>;
  down?(ctx: MigrationContext): void | Promise<void>;
}

export interface Migration extends MigrationDefinition {
  readonly kind: 'migration';
}

export function defineMigration(definition: MigrationDefinition): Migration {
  return { kind: 'migration', ...definition };
}

/** A package's migrations, with the package they belong to. */
export interface MigrationList extends PackageInfo {
  readonly kind: 'migrations';
  readonly migrations: readonly Migration[];
}

/**
 * The package's migrations, in order. Generated by `tradk migration
 * generate` as `src/migrations/index.ts`:
 *
 *   export default defineMigrations(import.meta.url, [m20261129045239_create_tables]);
 *
 * `url` is a file inside the package: the package's name and version are read
 * from its package.json.
 */
export function defineMigrations(
  url: string,
  migrations: Migration[],
): MigrationList {
  checkUniqueIds(migrations);

  return { kind: 'migrations', ...packageInfo(url), migrations };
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
