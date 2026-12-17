import type { Api, RawRequest } from '@tradk/api/server';
import { expect, it } from 'vitest';

import { nextHandler } from '../src/index.js';

/** Whether a request is handled in `tradk.run()`. */
let running = false;

const tradk = {
  connect: () => {},

  run: <R>(fn: () => R): R => {
    running = true;

    try {
      return fn();
    } finally {
      running = false;
    }
  },
};

/** Gives back what it got. */
const api: Api = {
  handle: async ({ method, path, query, body }: RawRequest) => ({
    status: 200,
    body: { method, path, query, body, running },
  }),
};

const { GET, POST } = nextHandler(api, { tradk, basePath: '/api/admin' });

it('passes the request on without the base path, in a context', async () => {
  const response = await POST(
    new Request('http://localhost/api/admin/notes/1?tag=a&tag=b&page=2', {
      method: 'POST',
      body: '{"text":"Milk"}',
    }),
  );

  expect(await response.json()).toEqual({
    method: 'POST',
    path: '/notes/1',
    query: { tag: ['a', 'b'], page: '2' },
    body: { text: 'Milk' },
    running: true,
  });
});

it('passes a request without a body', async () => {
  const response = await GET(new Request('http://localhost/api/admin/notes'));

  expect(await response.json()).toMatchObject({ path: '/notes', query: {} });
});

it('refuses a body that is not JSON', async () => {
  const response = await POST(
    new Request('http://localhost/api/admin/notes', {
      method: 'POST',
      body: '{',
    }),
  );

  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ code: 'HTTP_BAD_REQUEST' });
});
