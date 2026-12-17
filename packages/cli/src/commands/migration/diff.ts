import { resolve } from 'node:path';
import {
  describeChanges,
  packageSchemaChanges,
} from '../../lib/packageChanges.js';
import { readNamedPackage } from '../../lib/packageJson.js';

export interface DiffMigrationsOptions {
  cwd: string;
  dir: string;
}

/**
 * `tradk migration diff`: the changes to the package's tables that no
 * migration has yet (what `generate` would write). Exits with 1 if there are
 * any, so CI can check that migrations match the tables, e.g. after a merge.
 */
export async function diffMigrations(
  options: DiffMigrationsOptions,
): Promise<number> {
  const pkgDir = resolve(options.cwd);
  const pkg = readNamedPackage(pkgDir);
  const { changes, notes } = await packageSchemaChanges(
    pkgDir,
    pkg,
    resolve(pkgDir, options.dir),
  );

  if (changes.length === 0) {
    console.log('No changes: the migrations match the tables.');
    return 0;
  }

  console.log(`${describeChanges(changes)}\n`);

  for (const note of notes) console.warn(`Note: ${note}`);

  console.log(`${changes.length} change(s): run \`tradk migration generate\`.`);

  return 1;
}
