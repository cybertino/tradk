import type { Method } from '@tradk/api/internal';
import type { AppContext } from '@tradk/module';
import { HttpServer, type RawHandler, type RawRequest, type RawResponse } from '@tradk/server';
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from 'fastify';

/**
 * Maps the native request to handler context, e.g. what an auth plugin set:
 * `(request) => ({ user: request.user })`.
 */
export type FastifyContext = (
  request: FastifyRequest,
) => Partial<AppContext> | Promise<Partial<AppContext>>;

export interface FastifyOptions {
  /** Defaults to 3000; 0 picks a free port. */
  port?: number;
  /** Defaults to `localhost`; use `0.0.0.0` to listen on all interfaces. */
  host?: string;
  /** Passed to `Fastify()` (logger, bodyLimit, ...). */
  fastify?: FastifyServerOptions;
  /**
   * Configures the Fastify instance before the routes are added: plugins, hooks, decorators.
   *
   *   setup: (fastify) => {
   *     fastify.register(helmet);
   *     fastify.register(cors, { origin: true });
   *   }
   *
   * Hooks from your own plugins only reach the routes if the plugin is wrapped in `fastify-plugin`.
   */
  setup?: (fastify: FastifyInstance) => void | Promise<void>;
  /** Adds to every handler's context from the native request (see `AppContext`). */
  context?: FastifyContext;
}

/** Sends the body as JSON, so a string body is still valid JSON for the client. */
function send(reply: FastifyReply, response: RawResponse): FastifyReply {
  reply.status(response.status);

  if (response.body === undefined) {
    return reply.send();
  }

  return reply.type('application/json').send(JSON.stringify(response.body));
}

/**
 * Serves tradk routes with Fastify:
 *
 *   const server = useFastify({ port: 3000 });
 *   server.register(handleRoute(getUser, async ({ params }) => ...));
 *   await server.start();
 */
export class FastifyServer extends HttpServer {
  /** The underlying Fastify instance (prefer `setup` for configuring it). */
  readonly instance: FastifyInstance;

  /** `setup()` may be async; routes are only added once it's done. */
  private readonly setupDone: Promise<void>;

  constructor(private readonly options: FastifyOptions = {}) {
    super();

    this.instance = Fastify(options.fastify);
    this.setupDone = Promise.resolve(options.setup?.(this.instance));

    this.instance.setErrorHandler((error: { statusCode?: number; message: string }, _request, reply) =>
      send(reply, this.rejectedRequest(error.statusCode ?? 500, error.message)),
    );
  }

  override async start(): Promise<string> {
    await this.setupDone;

    return super.start();
  }

  protected addRoute(method: Method, path: string, handler: RawHandler): void {
    this.instance.route({
      method: method.toUpperCase() as Uppercase<Method>,
      url: path,
      handler: async (request, reply) =>
        send(reply, await handler(await this.toRawRequest(request))),
    });
  }

  protected setNotFoundHandler(handler: RawHandler): void {
    this.instance.setNotFoundHandler(async (request, reply) =>
      send(reply, await handler(await this.toRawRequest(request))),
    );
  }

  protected listen(): Promise<string> {
    return this.instance.listen({
      port: this.options.port ?? 3000,
      host: this.options.host ?? 'localhost',
    });
  }

  protected async close(): Promise<void> {
    await this.instance.close();
  }

  private async toRawRequest(request: FastifyRequest): Promise<RawRequest> {
    const context = (await this.options.context?.(request)) ?? {};

    return {
      params: (request.params ?? {}) as Record<string, string>,
      query: (request.query ?? {}) as Record<string, unknown>,
      body: request.body,
      headers: request.headers,
      context,
    };
  }
}

export function useFastify(options?: FastifyOptions) {
  return new FastifyServer(options);
}
