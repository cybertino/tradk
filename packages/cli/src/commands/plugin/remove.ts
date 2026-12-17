import type { PackageMigrations, PluginContents } from '@tradk/db';
import {
  withAppDatabase,
  type AppDatabase,
  type AppOptions,
} from '../../lib/appDatabase.js';
import { loadPackage } from '../../lib/loadPackage.js';
import { packageDir, readNamedPackage } from '../../lib/packageJson.js';
import { terminalChoose } from '../../lib/prompt.js';

export interface RemovePluginOptions extends AppOptions {
  /** Don't ask. */
  yes: boolean;
}

/**
 * `tradk plugin remove <key>`: drops what a plugin has in the database. The
 * app must not have it anymore, or it would create everything again when it
 * starts; its package must still be installed, as its migrations tell what
 * to drop.
 */
export async function removePlugin(
  key: string | undefined,
  options: RemovePluginOptions,
): Promise<void> {
  if (!key) {
    throw new Error('Usage: tradk plugin remove <key>');
  }

  await withAppDatabase(options, async (app) => {
    const plugin = await removedPlugin(app, key);
    const packages = [
      ...app.packages.filter((pkg) => pkg.key === undefined),
      plugin,
    ];
    const contents = await app.driver.pluginContents(packages, key);

    console.log(`\n${describeContents(plugin.name, contents)}\n`);

    if (!options.yes && !(await confirm(key))) {
      console.log('Nothing was removed.');
      return;
    }

    await app.driver.removePlugin(packages, key);

    console.log(
      `Removed the plugin "${key}". Its package ${plugin.name} can be uninstalled now.`,
    );
  });
}

/** The plugin that has `key` in the database, from its package. */
async function removedPlugin(
  { projectDir, driver, packages }: AppDatabase,
  key: string,
): Promise<PackageMigrations> {
  const found = await driver.findPackage(key);

  if (!found) {
    throw new Error(`The database has no plugin "${key}".`);
  }

  const { name, namespace } = found;

  checkNotUsed(packages, name, key);

  const dir = packageDir(projectDir, name);

  if (!dir) {
    throw new Error(
      `${name} (the plugin "${key}") isn't installed. Its migrations tell what to drop: install it again.`,
    );
  }

  const { definition } = await loadPackage(dir, readNamedPackage(dir));

  if (!definition.migrations) {
    throw new Error(`${name} has no migrations, so it's unknown what to drop.`);
  }

  return { ...definition.migrations, namespace, key };
}

function checkNotUsed(
  packages: PackageMigrations[],
  name: string,
  key: string,
): void {
  const used = packages.find((pkg) => pkg.name === name);

  if (!used) return;

  if (used.key === undefined) {
    throw new Error(`"${key}" is the app's core, not a plugin.`);
  }

  throw new Error(
    `The app still has the plugin "${used.key}" (${name}), and would create its tables again. ` +
      'First remove it from createTradk(), and build the app.',
  );
}

function describeContents(
  name: string,
  { tables, columns }: PluginContents,
): string {
  const lines = [
    ...tables.map((table) => `table ${table}`),
    ...columns.map((column) => `column ${column}`),
  ];

  return [
    `This drops what ${name} has in the database, with all its data:`,
    ...lines.map((line) => `  ${line}`),
  ].join('\n');
}

async function confirm(key: string): Promise<boolean> {
  const answer = await terminalChoose()(
    `Remove the plugin "${key}"? This can't be undone.`,
    ['No', 'Yes, drop it all'],
  );

  return answer === 1;
}
