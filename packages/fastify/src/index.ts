import type { Tradk } from '@tradk/framework';
import type { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';

export interface FastifyTradkOptions {
  /** The instance whose actions the routes call (`createTradk()`). */
  tradk: Pick<Tradk<any, any>, 'run'>;
}

/**
 * Runs each request in an execution context, so route handlers (and hooks)
 * can call actions:
 *
 *   await fastify.register(fastifyTradk, { tradk });
 *
 *   fastify.post('/products', async (request) => tradk.actions.createProduct(parse(request.body)));
 *
 * Register it before plugins whose hooks call actions. Routes, validation
 * and responses are Fastify's own.
 */
const plugin: FastifyPluginAsync<FastifyTradkOptions> = async (
  fastify,
  { tradk },
) => {
  fastify.addHook('onRequest', (_request, _reply, done) => {
    tradk.run(done);
  });
};

// fastify-plugin makes the hook apply to all routes, not only inside this plugin
export const fastifyTradk = fp(plugin, {
  name: '@tradk/fastify',
  fastify: '5.x',
});

export { fastifyApi, type FastifyApiOptions } from './fastifyApi.js';
