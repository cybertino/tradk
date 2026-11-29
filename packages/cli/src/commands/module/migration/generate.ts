import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import {
  readModulePackage,
  readPackageJson,
  writePackageJson,
  type PackageJson,
} from '../../../lib/packageJson.js';
import { listMigrations } from '../../../lib/migrationFiles.js';
import { loadDbLibrary, loadModule } from '../../../lib/loadModule.js';
import { createTablesChanges, type SchemaChange } from '../../../lib/schemaChanges.js';

export interface GenerateMigrationOptions {
  /** The module's directory (contains its package.json). */
  cwd: string;
  /** Migration name, e.g. `add_customer_email`. */
  name?: string;
  /** Migrations directory, relative to the module. */
  dir: string;
}

/** Runs before `npm publish` / `npm pack`; refuses to publish unreleased migrations. */
const CHECK_SCRIPT = 'tradk module migration check';

/** Indentation of code inside `up` / `down`. */
const BODY_INDENT = '    ';

// ---------------------------------------------------------------------------
// Command
// ---------------------------------------------------------------------------

/**
 * `tradk module migration generate`: writes a new (unreleased) migration for
 * the module and updates its migrations index.
 */
export async function generateMigration(options: GenerateMigrationOptions): Promise<void> {
  const moduleDir = resolve(options.cwd);
  const pkg = readModulePackage(moduleDir);
  const migrationsDir = resolve(moduleDir, options.dir);

  const earlierCount = listMigrations(migrationsDir).length;
  const { changes, notes } = await detectSchemaChanges(moduleDir, pkg);
  const requires = dependencyModuleVersions(moduleDir, pkg);

  const { file, index } = writeMigration(migrationsDir, {
    name: options.name,
    requires,
    changes,
  });

  console.log(`Created ${relative(process.cwd(), file)}`);
  console.log(`Updated ${relative(process.cwd(), index)}`);

  if (ensurePrepackCheck(moduleDir, pkg)) {
    console.log(
      `Added "prepack": "${CHECK_SCRIPT}" to package.json, so unreleased migrations can't be published.`,
    );
  }

  warnIfCliMissing(pkg);
  reportChanges(changes, earlierCount, notes);
}

/** Writes the migration file and regenerates the index; returns their paths. */
function writeMigration(
  migrationsDir: string,
  input: { name?: string; requires: Record<string, string>; changes: SchemaChange[] },
): { file: string; index: string } {
  mkdirSync(migrationsDir, { recursive: true });

  const id = `${nextTimestamp(migrationsDir)}_${slug(input.name ?? 'migration')}`;
  const file = join(migrationsDir, `${id}.ts`);

  writeFileSync(file, migrationSource({ ...input, id, name: input.name ?? id }));

  const index = join(migrationsDir, 'index.ts');
  const ids = listMigrations(migrationsDir).map((migration) => migration.id);

  writeFileSync(index, indexSource(ids));

  return { file, index };
}

/** Adds the publish check to the module's `prepack` script if it's missing. */
function ensurePrepackCheck(moduleDir: string, pkg: PackageJson): boolean {
  const scripts = { ...pkg.scripts };
  const prepack = scripts.prepack;

  if (prepack?.includes(CHECK_SCRIPT)) return false;

  scripts.prepack = prepack ? `${CHECK_SCRIPT} && ${prepack}` : CHECK_SCRIPT;
  writePackageJson(moduleDir, { ...pkg, scripts });

  return true;
}

/** `prepack` runs `tradk`, so the module needs `@tradk/cli` installed. */
function warnIfCliMissing(pkg: PackageJson): void {
  const devDependencies = pkg.devDependencies as Record<string, string> | undefined;
  const dependencies = { ...pkg.dependencies, ...devDependencies };

  if ('@tradk/cli' in dependencies) return;

  console.warn(
    "Warning: @tradk/cli is not in this module's devDependencies, so `tradk` won't be found " +
      'when "prepack" runs. Add it as a devDependency.',
  );
}

function reportChanges(changes: SchemaChange[], earlierCount: number, notes: string[]): void {
  if (changes.length === 0) {
    console.log('The module has no tables, so the migration is empty.');
  } else {
    console.log(`The migration creates the module's ${countTables(changes)} table(s).`);
  }

  if (earlierCount > 0 && changes.length > 0) {
    console.warn(
      "Warning: schema comparison isn't implemented yet, so this migration creates all tables " +
        `again, although ${earlierCount} earlier migration(s) exist. Remove what they already create.`,
    );
  }

  for (const note of notes) console.warn(`Note: ${note}`);
}

function countTables(changes: SchemaChange[]): number {
  return changes.filter((change) => change.up.startsWith('await ctx.createTable(')).length;
}

// ---------------------------------------------------------------------------
// Schema changes
// ---------------------------------------------------------------------------

/**
 * The changes for the module's tables. Comparing with the previous schema
 * (snapshot or database) isn't implemented yet, so this returns the steps
 * that create all the module's tables, as if none existed.
 */
async function detectSchemaChanges(
  moduleDir: string,
  pkg: PackageJson,
): Promise<{ changes: SchemaChange[]; notes: string[] }> {
  const module = await loadModule(moduleDir, pkg);
  const db = await loadDbLibrary(moduleDir);

  return createTablesChanges(db, Object.values(module.tables ?? {}));
}

// ---------------------------------------------------------------------------
// Dependency versions (`requires`)
// ---------------------------------------------------------------------------

/**
 * The installed versions of the module's dependencies that are themselves
 * modules (`"tradk": { "module": true }` in their package.json). A migration
 * is bound to these versions, so it runs after their migrations.
 */
function dependencyModuleVersions(moduleDir: string, pkg: PackageJson): Record<string, string> {
  const versions: Record<string, string> = {};

  for (const name of Object.keys(pkg.dependencies ?? {})) {
    const dependency = readPackageJson(join(moduleDir, 'node_modules', name));

    if (dependency?.tradk?.module && dependency.version) {
      versions[name] = dependency.version;
    }
  }

  return versions;
}

// ---------------------------------------------------------------------------
// Ids
// ---------------------------------------------------------------------------

/** UTC timestamp `YYYYMMDDHHmmss`, so files sort in creation order. */
function timestamp(date = new Date()): string {
  return date.toISOString().replace(/\D/g, '').slice(0, 14);
}

/** `YYYYMMDDHHmmss` → milliseconds since the epoch (UTC). */
function parseTimestamp(value: string): number {
  const part = (start: number, end: number) => Number(value.slice(start, end));

  return Date.UTC(part(0, 4), part(4, 6) - 1, part(6, 8), part(8, 10), part(10, 12), part(12, 14));
}

/**
 * The current timestamp, but always later than the newest existing
 * migration, so ids sort in creation order even within one second.
 */
function nextTimestamp(dir: string): string {
  const now = timestamp();
  const latest = listMigrations(dir).at(-1)?.id.slice(0, 14);

  if (!latest || now > latest) return now;

  return timestamp(new Date(parseTimestamp(latest) + 1000));
}

/** `Add Customer-Email` → `add_customer_email`. */
function slug(name: string): string {
  const result = name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  return result || 'migration';
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

function migrationSource(input: {
  id: string;
  name: string;
  requires: Record<string, string>;
  changes: SchemaChange[];
}): string {
  const up = codeBlock(input.changes.map((change) => change.up));
  const down = codeBlock([...input.changes].reverse().map((change) => change.down));

  return `import { defineMigration } from '@tradk/db';

/**
 * ${input.name}
 *
 * Generated by \`tradk module migration generate\`. \`version\` is set by
 * \`tradk module version bump\` when the module is released.
 */
export default defineMigration({
  id: '${input.id}',
  version: null,
${requiresBlock(input.requires)}
  async up(ctx) {
${up}  },

  async down(ctx) {
${down}  },
});
`;
}

/** `requires: { ... },` lines, or nothing if the migration requires no modules. */
function requiresBlock(requires: Record<string, string>): string {
  const entries = Object.entries(requires);

  if (entries.length === 0) return '';

  const lines = entries.map(
    ([name, version]) => `    ${JSON.stringify(name)}: ${JSON.stringify(version)},`,
  );

  return `  requires: {\n${lines.join('\n')}\n  },\n`;
}

/**
 * The body of `up` / `down`: each change indented (changes can span several
 * lines) and separated from the next by a blank line.
 */
function codeBlock(changes: string[]): string {
  if (changes.length === 0) return `${BODY_INDENT}// TODO\n`;

  const indented = changes.map((change) =>
    change
      .split('\n')
      .map((line) => `${BODY_INDENT}${line}`)
      .join('\n'),
  );

  return `${indented.join('\n\n')}\n`;
}

function indexSource(ids: string[]): string {
  const name = (id: string) => `m${id}`;
  const imports = ids.map((id) => `import ${name(id)} from './${id}.js';`);
  const entries = ids.map((id) => `  ${name(id)},`);

  return `// Generated by \`tradk module migration generate\`. Do not edit.
import { defineMigrations } from '@tradk/db';
${imports.join('\n')}

export default defineMigrations(import.meta.url, [
${entries.join('\n')}
]);
`;
}
