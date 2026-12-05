import type { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';

export interface User {
  id: string;
  name: string;
}

export interface AuthOptions {
  /** Bearer token → user. A real app would verify a JWT or look up a session instead. */
  tokens: Record<string, User>;
}

declare module 'fastify' {
  interface FastifyRequest {
    user: User | undefined;
  }
}

// Handlers get `user` through `useFastify({ context })` (see src/index.ts)
declare module '@tradk/module' {
  interface AppContext {
    user: User | undefined;
  }
}

function bearerToken(authorization: string | undefined): string | undefined {
  const match = authorization?.match(/^Bearer (.+)$/);

  return match?.[1];
}

/**
 * Sets `request.user` from the `Authorization: Bearer <token>` header; anonymous
 * requests get `undefined`. Routes decide themselves whether a user is required.
 */
const authPlugin: FastifyPluginAsync<AuthOptions> = async (app, options) => {
  app.decorateRequest('user', undefined);

  app.addHook('onRequest', async (request) => {
    const token = bearerToken(request.headers.authorization);

    request.user = token === undefined ? undefined : options.tokens[token];
  });
};

// fastify-plugin makes the hook apply to all routes, not only inside this plugin
export const auth = fp(authPlugin, { name: 'sandbox-auth' });
