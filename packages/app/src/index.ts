import { bindNamespace, type DbContext, type DbDriver, type ModuleMigrations } from '@tradk/db';
import type { RouteHandler, TradkModule } from '@tradk/module';
import { runInContext } from '@tradk/module/internal';
import type { HttpServer } from '@tradk/server';

declare module '@tradk/module' {
  interface AppContext {
    /** The app's database, provided by the app for each request. */
    db: DbContext;
  }
}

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
    this.checkModules();
    this.bindNamespaces();
    this.options.db.connect();

    await this.applyMigrations();
    await this.startServer();
  }

  /** Stops the server first, so no request runs without a database. */
  async stop(): Promise<void> {
    await this.options.server?.stop();
    await this.options.db.disconnect();
  }

  /**
   * Last-line guard: a module with tables but no migrations would fail on its
   * first query. Modules catch this before publishing (`tradk module
   * migration diff` in `prepack`), so it means the module is broken.
   */
  private checkModules(): void {
    for (const module of this.options.modules) {
      if (Object.keys(module.tables ?? {}).length > 0 && !module.migrations) {
        throw new Error(
          `The module "${module.name}" is broken: it has tables but no migrations, ` +
            "so its tables can't be created. It has to be fixed in the module.",
        );
      }
    }
  }

  /** Puts each module's tables in its namespace (the module's name), so queries qualify them. */
  private bindNamespaces(): void {
    for (const module of this.options.modules) {
      bindNamespace(Object.values(module.tables ?? {}), module.name);
    }
  }

  private async applyMigrations(): Promise<void> {
    const applied = await this.options.db.applyMigrations(this.moduleMigrations());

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

  private moduleMigrations(): ModuleMigrations[] {
    return this.options.modules.flatMap((module) =>
      module.migrations ? [{ ...module.migrations, namespace: module.name }] : [],
    );
  }

  private routes(): RouteHandler[] {
    return this.options.modules.flatMap((module) => (module.routes ?? []).map(inFnContext));
  }
}

export function createApp(options: TradkAppOptions) {
  return new TradkApp(options);
}

/** Runs the route's handler in a context for module functions, with the request's `db`. */
function inFnContext({ route, handler }: RouteHandler): RouteHandler {
  return {
    route,
    handler: (context) => runInContext({ db: context.db }, () => handler(context)),
  };
}
