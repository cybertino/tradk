import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { PackageMigrations } from '@tradk/db';
import { CONFIG_FILE } from './cliConfig.js';

/**
 * The migrations of the app's core and plugins. Only the app knows the keys
 * of its plugins, so they come from its `createTradk()`: `app` (in
 * `tradk.yaml`) is the built file that exports it as `tradk`. The app isn't
 * started, and its database isn't used.
 */
export async function loadAppMigrations(
  appDir: string,
  app: string,
): Promise<PackageMigrations[]> {
  const file = resolve(appDir, app);

  if (!existsSync(file)) {
    throw new Error(
      `The app isn't built: ${file} (\`app\` in ${CONFIG_FILE}) doesn't exist. Build it first.`,
    );
  }

  const { tradk } = (await import(pathToFileURL(file).href)) as {
    tradk?: { migrations?: () => PackageMigrations[] };
  };

  if (typeof tradk?.migrations !== 'function') {
    throw new Error(
      `${file} (\`app\` in ${CONFIG_FILE}) has to export \`const tradk = createTradk(...)\`.`,
    );
  }

  return tradk.migrations();
}
