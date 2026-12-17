import { withAppDatabase, type AppOptions } from '../../lib/appDatabase.js';

/**
 * `tradk plugin rename <old key> <new key>`: the database follows the app,
 * which already has the plugin under its new key.
 */
export async function renamePlugin(
  previous: string | undefined,
  key: string | undefined,
  options: AppOptions,
): Promise<void> {
  if (!previous || !key) {
    throw new Error('Usage: tradk plugin rename <old key> <new key>');
  }

  await withAppDatabase(options, async ({ driver, packages }) => {
    if (!packages.some((pkg) => pkg.key === key)) {
      throw new Error(
        `The app has no plugin "${key}". First change its key in createTradk(), and build the app.`,
      );
    }

    await driver.renamePlugin(packages, previous, key);

    console.log(`Renamed the plugin "${previous}" to "${key}".`);
  });
}
