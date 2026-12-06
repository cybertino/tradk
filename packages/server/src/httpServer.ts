import type { Method } from '@tradk/api/internal';

import type { RouteHandler } from '@tradk/module';
import type { ContextProvider } from './context.js';
import { runRoute, type RawHandler, type RawRequest } from './runRoute.js';
import {
  internalErrorResponse,
  reservedErrorResponse,
  type RawResponse,
} from './responses.js';

async function routeNotFound(): Promise<RawResponse> {
  return reservedErrorResponse(404, 'HTTP_ROUTE_NOT_FOUND', 'Route not found');
}

/**
 * An HTTP server for tradk routes. Each framework package provides one
 * (e.g. `FastifyServer`) by implementing the protected methods; everything
 * that must behave the same across frameworks (validation, the error
 * envelope, unknown paths) lives here and in `runRoute()`.
 *
 *   const server = useFastify({ port: 3000 });
 *   server.register(handleRoute(getUser, async ({ params, error }) => ...));
 *   await server.start();
 *
 * `Req` is the framework's native request type, which the app's
 * `routeContext` reads (e.g. `FastifyRequest`).
 */
export abstract class HttpServer<Req = unknown> {
  /** @internal Type only: the native request type, for the app's `routeContext`. */
  declare readonly __request?: Req;

  private readonly handlers = new Map<string, RouteHandler<object>>();

  private readonly providers: ContextProvider<Req>[] = [];

  private mounted = false;

  /** Adds route handlers; must be called before `start()`. */
  register(...handlers: RouteHandler[]): this {
    for (const handler of handlers) {
      this.add(handler as RouteHandler<object>);
    }

    return this;
  }

  /**
   * Adds to every handler's context, from the native request: the app's
   * `db` and route context. Runs per request; later providers win on conflicts.
   */
  provide(provider: ContextProvider<Req>): this {
    this.providers.push(provider);

    return this;
  }

  /** Mounts the registered routes and starts listening; resolves with the URL. */
  async start(): Promise<string> {
    this.mount();

    return this.listen();
  }

  async stop(): Promise<void> {
    await this.close();
  }

  // -------------------------------------------------------------------------
  // Implemented by framework packages
  // -------------------------------------------------------------------------

  /** Adds a route; `path` uses `:param` segments. */
  protected abstract addRoute(method: Method, path: string, handler: RawHandler): void;

  /** Handles requests that match no route. */
  protected abstract setNotFoundHandler(handler: RawHandler): void;

  /** Starts listening; resolves with the URL it listens on. */
  protected abstract listen(): Promise<string>;

  protected abstract close(): Promise<void>;

  /**
   * The response for a request the framework rejected before it reached a route
   * (malformed JSON, body too large, unsupported content type, ...).
   */
  protected rejectedRequest(status: number, message: string): RawResponse {
    if (status < 400 || status >= 500) {
      return internalErrorResponse();
    }

    return reservedErrorResponse(status, 'HTTP_BAD_REQUEST', message);
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private add(handler: RouteHandler<object>): void {
    const { method, path } = handler.route;
    const key = `${method.toUpperCase()} ${path}`;

    if (this.mounted) {
      throw new Error(`Can't register ${key}: the server has already started`);
    }

    if (this.handlers.has(key)) {
      throw new Error(`${key} is registered twice`);
    }

    this.handlers.set(key, handler);
  }

  private mount(): void {
    if (this.mounted) {
      throw new Error('The server has already started');
    }

    for (const handler of this.handlers.values()) {
      this.addRoute(handler.route.method, handler.route.path, (request) => this.run(handler, request));
    }

    this.setNotFoundHandler(routeNotFound);

    this.mounted = true;
  }

  private async run(handler: RouteHandler<object>, request: RawRequest): Promise<RawResponse> {
    let context: Record<string, unknown>;

    try {
      context = await this.contextFor(request);
    } catch (error) {
      console.error(error);

      return internalErrorResponse();
    }

    return runRoute(handler, request, context);
  }

  private async contextFor(request: RawRequest): Promise<Record<string, unknown>> {
    const context: Record<string, unknown> = {};

    for (const provider of this.providers) {
      Object.assign(context, await provider(request.native as Req));
    }

    return context;
  }
}
