import type { DbContext, DbDriver } from '@tradk/db';
import { createTradk, defineAction, defineCore } from '@tradk/framework';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fastifyTradk } from '../src/index.js';

/** Each context gets its own number, to tell requests apart. */
let contexts = 0;

const db = {
  createContext: () => fakeContext(++contexts),
} as DbDriver;

const core = defineCore({ name: 'test', tables: {}, actions: {} });

const contextNumber = defineAction(
  async ({ db }) => (db as unknown as { number: number }).number,
);

/** Without a database, so a transaction only runs the function. */
function fakeContext(number: number): DbContext {
  const context = {
    number,
    transaction: (fn: (db: unknown) => unknown) => fn(context),
  };

  return context as unknown as DbContext;
}

let fastify: FastifyInstance;

beforeEach(async () => {
  contexts = 0;
  fastify = Fastify();

  await fastify.register(fastifyTradk, { tradk: createTradk({ db, core }) });
});

afterEach(() => fastify.close());

/** A request over a real connection: the body is read from a socket. */
async function post(url: string, body: unknown): Promise<any> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  return response.json();
}

describe('fastifyTradk', () => {
  it('lets handlers call actions, after a large body and awaiting too', async () => {
    fastify.post('/', async (request) => {
      const before = await contextNumber();

      await new Promise((resolve) => setTimeout(resolve, 1));

      return {
        before,
        after: await contextNumber(),
        size: (request.body as { text: string }).text.length,
      };
    });

    const url = await fastify.listen({ port: 0 });

    expect(await post(url, { text: 'x'.repeat(500_000) })).toEqual({
      before: 1,
      after: 1,
      size: 500_000,
    });
  });

  it('uses one context for the whole request, hooks included', async () => {
    const seen: number[] = [];

    fastify.addHook(
      'onRequest',
      async () => void seen.push(await contextNumber()),
    );
    fastify.addHook(
      'preHandler',
      async () => void seen.push(await contextNumber()),
    );
    fastify.post('/', async () => seen.push(await contextNumber()));

    await post(await fastify.listen({ port: 0 }), {});

    expect(seen).toEqual([1, 1, 1]);
  });

  it('gives concurrent requests their own contexts', async () => {
    fastify.post('/', async () => {
      const before = await contextNumber();

      await new Promise((resolve) => setTimeout(resolve, 5));

      return { before, after: await contextNumber() };
    });

    const url = await fastify.listen({ port: 0 });
    const results = await Promise.all([1, 2, 3].map(() => post(url, {})));

    expect(results.map((result) => result.before).sort()).toEqual([1, 2, 3]);
    expect(results.every((result) => result.before === result.after)).toBe(
      true,
    );
  });
});
