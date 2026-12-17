import { resolve } from 'node:path';
import type { DbDriver, PackageMigrations } from '@tradk/db';
import { CONFIG_FILE, loadCliConfig } from './cliConfig.js';
import { createDbDriver } from './connectDb.js';
import { loadAppMigrations } from './loadApp.js';

/** Which app, and which of its databases (`tradk.yaml` profile). */
export interface AppOptions {
  cwd: string;
  profile?: string;
  set?: string[];
}

export interface AppDatabase {
  projectDir: string;
  driver: DbDriver;
  /** The app's core and plugins, with their keys. */
  packages: PackageMigrations[];
}

/** Runs `fn` with the app's core and plugins, connected to the profile's database. */
export async function withAppDatabase<R>(
  options: AppOptions,
  fn: (app: AppDatabase) => Promise<R>,
): Promise<R> {
  const projectDir = resolve(options.cwd);
  const config = loadCliConfig({
    cwd: projectDir,
    profile: options.profile,
    set: options.set,
  });

  if (!config.app) {
    throw new Error(
      `\`app\` in ${CONFIG_FILE} is missing: the built file with createTradk(), e.g. \`app: dist/tradk.js\`.`,
    );
  }

  const driver = await createDbDriver(projectDir, config);
  const packages = await loadAppMigrations(projectDir, config.app);

  console.log(`Profile: ${config.profile}`);

  driver.connect();

  try {
    return await fn({ projectDir, driver, packages });
  } finally {
    await driver.disconnect();
  }
}
