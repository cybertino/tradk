import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import {
  readModulePackage,
  readPackageJson,
  writePackageJson,
  type PackageJson,
} from '../../../lib/packageJson.js';
import { listMigrations } from '../../../lib/migrationFiles.js';
import { describeChanges, moduleSchemaChanges } from '../../../lib/moduleChanges.js';
import { terminalChoose } from '../../../lib/prompt.js';
import { askRenames } from '../../../lib/renames.js';
import type { SchemaChange } from '../../../lib/schemaDiff.js';

export interface GenerateMigrationOptions {
  /** The module's directory (contains its package.json). */
  cwd: string;
  /** Migration name, e.g. `add_customer_email`. */
  name?: string;
  /** Migrations directory, relative to the module. */
  dir: string;
}

/**
 * Runs before `npm publish` / `npm pack`: blocks publishing tables without
 * a migration, and migrations without a version.
 */
const PREPACK_SCRIPT = 'tradk module migration diff && tradk module migration unreleased';

/** What `prepack` ran before; replaced when found. */
const OLD_PREPACK_SCRIPTS = ['tradk module prepack', 'tradk module migration check'];

/** Indentation of code inside `up` / `down`. */
const BODY_INDENT = '    ';

// ---------------------------------------------------------------------------
// Command
// ---------------------------------------------------------------------------

/**
 * `tradk module migration generate`: writes a new (unreleased) migration with
 * the changes to the module's tables since its last migration, and updates
 * its migrations index. Writes nothing if there are no changes. When a
 * table or column was dropped and another added, asks if it's a rename.
 */
export async function generateMigration(options: GenerateMigrationOptions): Promise<void> {
  const moduleDir = resolve(options.cwd);
  const pkg = readModulePackage(moduleDir);
  const migrationsDir = resolve(moduleDir, options.dir);

  const { changes, notes } = await moduleSchemaChanges(moduleDir, pkg, migrationsDir, (current, desired) =>
    askRenames(current, desired, terminalChoose()),
  );

  if (changes.length === 0) {
    console.log('No changes: the migrations already match the tables.');
    return;
  }

  const requires = dependencyModuleVersions(moduleDir, pkg);

  const { file, index } = writeMigration(migrationsDir, {
    name: options.name,
    requires,
    changes,
  });

  console.log(`Created ${relative(process.cwd(), file)}`);
  console.log(`Updated ${relative(process.cwd(), index)}`);

  if (ensurePrepackScript(moduleDir, pkg)) {
    console.log(
      `Added "${PREPACK_SCRIPT}" to the "prepack" script in package.json, so tables without a migration and unreleased migrations can't be published.`,
    );
  }

  warnIfCliMissing(pkg);
  reportChanges(changes, notes);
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

/** Adds the checks to the module's `prepack` script if they're missing. */
function ensurePrepackScript(moduleDir: string, pkg: PackageJson): boolean {
  const current = pkg.scripts?.prepack;
  const updated = prepackScript(current);

  if (updated === current) return false;

  writePackageJson(moduleDir, { ...pkg, scripts: { ...pkg.scripts, prepack: updated } });

  return true;
}

/** The `prepack` script with the checks in it (replacing old commands). */
function prepackScript(current: string | undefined): string {
  if (!current) return PREPACK_SCRIPT;

  const replaced = OLD_PREPACK_SCRIPTS.reduce(
    (script, old) => script.replace(old, PREPACK_SCRIPT),
    current,
  );

  return replaced.includes(PREPACK_SCRIPT) ? replaced : `${PREPACK_SCRIPT} && ${replaced}`;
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

function reportChanges(changes: SchemaChange[], notes: string[]): void {
  console.log(`\n${describeChanges(changes)}\n`);

  if (changes.some((change) => change.breaking)) {
    console.log(
      'The migration is breaking (it drops or changes what other modules may use), so it can only be released in a major version.',
    );
  }

  for (const note of notes) console.warn(`Note: ${note}`);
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

  const breaking = input.changes.some((change) => change.breaking) ? '  breaking: true,\n' : '';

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
${breaking}${requiresBlock(input.requires)}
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
