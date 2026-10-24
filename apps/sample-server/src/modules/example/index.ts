import type { PlatformModule, PlatformContext } from "@tradk/core";

/**
 * Reference module wired in by hand (no loader/CLI yet — see plan stage 1).
 * Demonstrates the module contract: atoms -> operations -> routes.
 */
export function exampleGreeting(options: { greeting: string }): PlatformModule {
  return {
    atoms: {
      buildGreeting: async (_ctx: PlatformContext, name: string) => {
        return `${options.greeting}, ${name}!`;
      },
    },
    operations: {
      greetCustomer: async (ctx: PlatformContext, name: string) => {
        const buildGreeting = ctx.atoms.buildGreeting as (
          ctx: PlatformContext,
          name: string,
        ) => Promise<string>;
        return buildGreeting(ctx, name);
      },
    },
    routes: (fastify, ctx) => {
      fastify.get<{ Querystring: { name?: string } }>("/example/greet", async (req, reply) => {
        const operations = ctx.operations as {
          greetCustomer: (ctx: PlatformContext, name: string) => Promise<string>;
        };
        const message = await operations.greetCustomer(ctx, req.query.name ?? "world");
        return reply.send({ message });
      });
    },
  };
}
