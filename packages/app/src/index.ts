import type { DbDriver, MigrationList } from '@tradk/db';
import type { TradkModule } from '@tradk/module';
import type { HttpServer, RouteHandler } from '@tradk/server';

export interface TradkAppOptions {
  db: DbDriver;
  /** Serves the modules' routes (e.g. `useFastify({ port: 3000 })`); omit for an app without HTTP. */
  server?: HttpServer;
  modules: TradkModule[];
}

class TradkApp {
  constructor(private readonly options: TradkAppOptions) {}

  /**
   * Connects to the database, applies the modules' pending migrations,
   * then starts the server with the modules' routes.
   */
  async start(): Promise<void> {
    this.options.db.connect();

    await this.applyMigrations();
    await this.startServer();
  }

  /** Stops the server first, so no request runs without a database. */
  async stop(): Promise<void> {
    await this.options.server?.stop();
    await this.options.db.disconnect();
  }

  private async applyMigrations(): Promise<void> {
    const applied = await this.options.db.applyMigrations(this.migrationLists());

    for (const migration of applied) {
      console.log(`Applied ${migration.module}/${migration.id}`);
    }
  }

  private async startServer(): Promise<void> {
    const { server } = this.options;

    if (server === undefined) {
      return;
    }

    server.register(...this.routes());
    server.provide(() => ({ db: this.options.db.createContext() }));

    const url = await server.start();

    console.log(`Listening on ${url}`);
  }

  private migrationLists(): MigrationList[] {
    return this.options.modules.flatMap((module) => (module.migrations ? [module.migrations] : []));
  }

  private routes(): RouteHandler[] {
    return this.options.modules.flatMap((module) => module.routes ?? []);
  }
}

export function createApp(options: TradkAppOptions) {
  return new TradkApp(options);
}
