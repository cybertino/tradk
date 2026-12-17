import type { Api, RawRequest } from '@tradk/api/server';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { fastifyApi } from '../src/index.js';

/** Gives back what it got. */
const api: Api = {
  handle: async ({ method, path, query, body }: RawRequest) => ({
    status: 200,
    body: { method, path, query, body },
  }),
};

let fastify: FastifyInstance;
let url: string;

beforeAll(async () => {
  fastify = Fastify();

  await fastify.register(fastifyApi, { api, prefix: '/api/admin' });

  url = `${await fastify.listen({ port: 0 })}/api/admin`;
});

afterAll(() => fastify.close());

it('passes the request on without the prefix', async () => {
  const response = await fetch(`${url}/notes/1?tag=a&tag=b`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: '{"text":"Milk"}',
  });

  expect(await response.json()).toEqual({
    method: 'PATCH',
    path: '/notes/1',
    query: { tag: ['a', 'b'] },
    body: { text: 'Milk' },
  });
});

it('refuses a body that is not JSON', async () => {
  const response = await fetch(`${url}/notes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{',
  });

  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ code: 'HTTP_BAD_REQUEST' });
});
