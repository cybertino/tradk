import { bindNamespace, type DbDriver, type ModuleMigrations } from '@tradk/db';
import type { RouteContextFor, RouteHandler, TradkModule } from '@tradk/module';
import { runInContext } from '@tradk/module/internal';
import type { HttpServer } from '@tradk/server';

/**
 * `Req`: the server's native request type (e.g. `FastifyRequest`).
 * `M`: the modules, whose route context the app has to provide.
 */
export type TradkAppOptions<Req = unknown, M extends readonly TradkModule[] = TradkModule[]> = {
  db: DbDriver;
  /** Serves the modules' routes (e.g. `useFastify({ port: 3000 })`); omit for an app without HTTP. */
  server?: HttpServer<Req>;
  modules: M;
} & RouteContextOption<Req, M>;

/**
 * `routeContext`: what the modules' routes need from each request
 * (`defineRouteContext()` in the modules), read from the server's native
 * request. Required when a module needs something; typed from the modules:
 *
 *   createApp({
 *     server: useFastify({ setup }),
 *     modules: [shop],
 *     routeContext: (request) => ({ user: request.user }),
 *   });
 *
 * A value may be `undefined` for a request (no logged-in user); the modules
 * handle that.
 */
type RouteContextOption<Req, M extends readonly TradkModule[]> = [keyof RouteContextFor<M>] extends [never]
  ? { routeContext?: never }
  : unknown extends Req
    ? { routeContext?: RouteContextProvider<Req, M> }
    : { routeContext: RouteContextProvider<Req, M> };

type RouteContextProvider<Req, M extends readonly TradkModule[]> = (
  request: Req,
) => RouteContextFor<M> | Promise<RouteContextFor<M>>;

class TradkApp<Req, M extends readonly TradkModule[]> {
  constructor(private readonly options: TradkAppOptions<Req, M>) {}

  /**
   * Connects to the database, applies the modules' pending migrations,
   * then starts the server with the modules' routes, each under its
   * module's name (`/shop/products`).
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
    server.provide(async (request) => ({
      ...(await this.options.routeContext?.(request)),
      db: this.options.db.createContext(),
    }));

    const url = await server.start();

    console.log(`Listening on ${url}`);
  }

  private moduleMigrations(): ModuleMigrations[] {
    return this.options.modules.flatMap((module) =>
      module.migrations ? [{ ...module.migrations, namespace: module.name }] : [],
    );
  }

  /** The modules' routes, each under its module's name: `/shop/products`. */
  private routes(): RouteHandler[] {
    return this.options.modules.flatMap((module) =>
      (module.routes ?? []).map((handler) => inFnContext(underModule(module.name, handler))),
    );
  }
}

export function createApp<Req = unknown, const M extends readonly TradkModule[] = []>(
  options: TradkAppOptions<Req, M>,
) {
  return new TradkApp(options);
}

/** The handler with its route's path under the module's name (`/products` → `/shop/products`). */
function underModule(name: string, { route, handler }: RouteHandler): RouteHandler {
  const path = route.path === '/' ? `/${name}` : `/${name}${route.path}`;

  return { route: { ...route, path }, handler };
}

/** Runs the route's handler in a context for module functions, with the request's `db`. */
function inFnContext({ route, handler }: RouteHandler): RouteHandler {
  return {
    route,
    handler: (context) => runInContext({ db: context.db }, () => handler(context)),
  };
}
