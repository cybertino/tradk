import { relative, resolve } from 'node:path';
import { listMigrations } from '../../../lib/migrationFiles.js';

export interface CheckMigrationsOptions {
  cwd: string;
  dir: string;
}

/**
 * `tradk module migration check`: fails if any migration isn't released yet
 * (or has no version). Runs in `prepack`, so it blocks `npm publish` /
 * `npm pack` until `tradk module version bump` has stamped them.
 */
export async function checkMigrations(options: CheckMigrationsOptions): Promise<void> {
  const moduleDir = resolve(options.cwd);
  const migrations = listMigrations(resolve(moduleDir, options.dir));
  const problems = migrations.filter((m) => !m.version);

  if (problems.length > 0) {
    const list = problems
      .map((m) => `  ${relative(process.cwd(), m.file)} (${m.version === null ? 'unreleased' : 'no version field'})`)
      .join('\n');
    throw new Error(
      `${problems.length} migration(s) not released:\n${list}\n` +
        'Run `tradk module version bump <major|minor|patch>` before publishing.',
    );
  }
  console.log(`All ${migrations.length} migration(s) are released.`);
}
