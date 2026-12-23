import type { CreateDriver, DbConnectionOptions, DbDriver } from '@tradk/db';
import { CONFIG_FILE, configSection, type CliConfig } from './cliConfig.js';
import { importInstalled } from './importInstalled.js';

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
  const loaded = await importInstalled<{ createDriver?: CreateDriver }>(
    projectDir,
    packageName,
  );

  if (typeof loaded.createDriver !== 'function') {
    throw new Error(`${packageName} doesn't export createDriver(options).`);
  }

  return loaded.createDriver;
}
