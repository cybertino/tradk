import type { DbDriver, PackageMigrations, PlannedMigration } from '@tradk/db';

/**
 * Says which migrations aren't applied, for development: otherwise there are
 * only errors about missing columns. Doesn't apply them. If it can't tell, e.g.
 * as the database is down, it says nothing: the app's queries will fail too.
 */
export async function warnOfPendingMigrations(
  db: DbDriver,
  packages: PackageMigrations[],
): Promise<void> {
  const pending = await pendingMigrations(db, packages);

  if (pending.length === 0) {
    return;
  }

  const count =
    pending.length === 1
      ? "1 migration isn't applied"
      : `${pending.length} migrations aren't applied`;
  const names = pending.map(
    (migration) => `  ${migration.package}/${migration.id}`,
  );

  console.warn(
    [
      `${count}, so parts of the app may fail. Run \`tradk migration apply\`:`,
      ...names,
    ].join('\n'),
  );
}

/** Never throws: nothing waits for it, so that would stop the process. */
async function pendingMigrations(
  db: DbDriver,
  packages: PackageMigrations[],
): Promise<PlannedMigration[]> {
  try {
    return await db.planMigrations(packages);
  } catch {
    return [];
  }
}
