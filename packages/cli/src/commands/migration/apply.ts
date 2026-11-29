import { resolve } from 'node:path';
import { loadCliConfig } from '../../lib/cliConfig.js';
import { createDbDriver } from '../../lib/connectDb.js';
import { loadModuleMigrations } from '../../lib/loadApp.js';

export interface ApplyMigrationsOptions {
  cwd: string;
  profile?: string;
  set?: string[];
}

/**
 * `tradk migration apply`: applies the pending migrations of the project's
 * modules to the database of the `tradk.cli.yaml` profile.
 */
export async function applyMigrations(options: ApplyMigrationsOptions): Promise<void> {
  const projectDir = resolve(options.cwd);
  const config = loadCliConfig({ cwd: projectDir, profile: options.profile, set: options.set });
  const driver = await createDbDriver(projectDir, config);
  const modules = await loadModuleMigrations(projectDir);

  console.log(`Profile: ${config.profile}`);

  driver.connect();

  try {
    const applied = await driver.applyMigrations(modules);

    for (const migration of applied) {
      console.log(`Applied ${migration.module}/${migration.id}`);
    }

    console.log(applied.length > 0 ? `${applied.length} migration(s) applied.` : 'Nothing to apply.');
  } finally {
    await driver.disconnect();
  }
}
