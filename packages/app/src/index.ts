import type { DbDriver, MigrationList } from '@tradk/db';
import type { TradkModule } from '@tradk/module';

export interface TradkAppOptions {
  db: DbDriver;
  modules: TradkModule[];
}

class TradkApp {
  constructor(private readonly options: TradkAppOptions) {}

  /** Connects to the database and applies the modules' pending migrations. */
  async start(): Promise<void> {
    this.options.db.connect();

    await this.applyMigrations();
  }

  async stop(): Promise<void> {
    await this.options.db.disconnect();
  }

  private async applyMigrations(): Promise<void> {
    const applied = await this.options.db.applyMigrations(this.migrationLists());

    for (const migration of applied) {
      console.log(`Applied ${migration.module}/${migration.id}`);
    }
  }

  private migrationLists(): MigrationList[] {
    return this.options.modules.flatMap((module) => (module.migrations ? [module.migrations] : []));
  }
}

export function createApp(options: TradkAppOptions) {
  return new TradkApp(options);
}
