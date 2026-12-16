import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Generated migration files: `<14-digit timestamp>_<name>.ts`. */
const MIGRATION_FILE = /^(\d{14}_[a-z0-9_]+)\.ts$/;

/** `version: null` / `version: '1.2.3'` in a migration file. */
const VERSION_FIELD = /^(\s*version:\s*)(null|'([^']*)')/m;
const BREAKING_FIELD = /^\s*breaking:\s*true\b/m;

export interface MigrationFile {
  id: string;
  file: string;
  /** The released version, `null` if unreleased, `undefined` if the field is missing. */
  version: string | null | undefined;
  breaking: boolean;
}

/** The package's migrations, in order. */
export function listMigrations(dir: string): MigrationFile[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((name) => MIGRATION_FILE.exec(name)?.[1])
    .filter((id): id is string => id !== undefined)
    .sort()
    .map((id) => {
      const file = join(dir, `${id}.ts`);
      const source = readFileSync(file, 'utf8');
      const match = VERSION_FIELD.exec(source);
      return {
        id,
        file,
        version: match ? (match[2] === 'null' ? null : match[3]) : undefined,
        breaking: BREAKING_FIELD.test(source),
      };
    });
}

/** Sets `version: '<version>'` in a migration file. */
export function setMigrationVersion(file: string, version: string): void {
  const source = readFileSync(file, 'utf8');
  if (!VERSION_FIELD.test(source)) {
    throw new Error(`${file} has no \`version\` field.`);
  }
  writeFileSync(file, source.replace(VERSION_FIELD, `$1'${version}'`));
}
