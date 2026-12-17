import { badRequest, type Api, type RawResponse } from '@tradk/api/server';
import type { FastifyPluginAsync, FastifyReply } from 'fastify';

export interface FastifyApiOptions {
  /** The routes with their handlers (`createApi()`). */
  api: Api;
}

/**
 * Serves the routes of a contract, under a prefix if you like:
 *
 *   await fastify.register(fastifyTradk, { tradk });
 *   await fastify.register(fastifyApi, { api: adminApi, prefix: '/api/admin' });
 */
export const fastifyApi: FastifyPluginAsync<FastifyApiOptions> = async (
  fastify,
  { api },
) => {
  // What Fastify refuses itself, e.g. invalid JSON. Errors of handlers are the api's own.
  fastify.setErrorHandler(
    (error: { message: string; statusCode?: number }, _request, reply) => {
      return send(reply, {
        ...badRequest(error.message),
        status: error.statusCode ?? 500,
      });
    },
  );

  fastify.route({
    method: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    url: '/*',

    handler: async ({ method, url, query, headers, body }, reply) => {
      const [path] = url.slice(fastify.prefix.length).split('?');

      return send(
        reply,
        await api.handle({
          method,
          path: path!,
          query: query as Record<string, unknown>,
          headers,
          body,
        }),
      );
    },
  });
};

function send(
  reply: FastifyReply,
  { status, body }: RawResponse,
): FastifyReply {
  return reply.status(status).send(body);
}
