import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { CreateDriver, DbConnectionOptions, DbDriver } from '@tradk/db';
import { CONFIG_FILE, configSection, type CliConfig } from './cliConfig.js';

/**
 * The project's database driver, from the profile's `db` section:
 * `driver: postgres` is `@tradk/postgres`, installed in the project; the
 * other keys are its connection options.
 */
export async function createDbDriver(
  projectDir: string,
  config: CliConfig,
): Promise<DbDriver> {
  const { driver, ...options } = configSection(config, 'db');

  if (typeof driver !== 'string') {
    throw new Error(
      `db.driver (profile "${config.profile}") in ${CONFIG_FILE} is missing, e.g. \`driver: postgres\`.`,
    );
  }

  const createDriver = await loadCreateDriver(projectDir, `@tradk/${driver}`);

  return createDriver(options as DbConnectionOptions);
}

/** `createDriver` of the database package, as the project resolves it. */
async function loadCreateDriver(
  projectDir: string,
  packageName: string,
): Promise<CreateDriver> {
  const require = createRequire(join(projectDir, 'package.json'));
  let path: string;

  try {
    path = require.resolve(packageName);
  } catch {
    throw new Error(
      `${packageName} isn't installed in ${projectDir}. Add it as a dependency.`,
    );
  }

  const loaded = (await import(pathToFileURL(path).href)) as {
    createDriver?: CreateDriver;
  };

  if (typeof loaded.createDriver !== 'function') {
    throw new Error(`${packageName} doesn't export createDriver(options).`);
  }

  return loaded.createDriver;
}
