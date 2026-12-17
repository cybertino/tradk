import { withAppDatabase, type AppOptions } from '../../lib/appDatabase.js';

/**
 * `tradk migration apply`: applies the pending migrations of the app's core
 * and plugins to the database of the `tradk.yaml` profile.
 */
export async function applyMigrations(options: AppOptions): Promise<void> {
  await withAppDatabase(options, async ({ driver, packages }) => {
    const applied = await driver.applyMigrations(packages);

    for (const migration of applied) {
      console.log(`Applied ${migration.package}/${migration.id}`);
    }

    console.log(
      applied.length > 0
        ? `${applied.length} migration(s) applied.`
        : 'Nothing to apply.',
    );
  });
}
