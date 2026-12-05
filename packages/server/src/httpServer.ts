import type { Method } from '@tradk/api/internal';

import type { AppContext, RouteHandler } from '@tradk/module';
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
 */
export abstract class HttpServer {
  private readonly handlers = new Map<string, RouteHandler>();

  private readonly providers: ContextProvider[] = [];

  private mounted = false;

  /** Adds route handlers; must be called before `start()`. */
  register(...handlers: RouteHandler[]): this {
    for (const handler of handlers) {
      this.add(handler);
    }

    return this;
  }

  /**
   * Adds data to every handler's context (see `AppContext`), e.g. the app's `db`.
   * Runs per request, after the adapter's own context; later providers win on conflicts.
   */
  provide(provider: ContextProvider): this {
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

  private add(handler: RouteHandler): void {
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
      this.addRoute(handler.route.method, handler.route.path, async (request) =>
        runRoute(handler, await this.withContext(request)),
      );
    }

    this.setNotFoundHandler(routeNotFound);

    this.mounted = true;
  }

  private async withContext(request: RawRequest): Promise<RawRequest> {
    const context: Partial<AppContext> = { ...request.context };

    for (const provider of this.providers) {
      Object.assign(context, await provider(request.headers));
    }

    return { ...request, context };
  }
}
