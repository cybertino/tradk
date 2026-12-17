import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { defineRoute, matchPath } from '../src/index.js';
import { createApi } from '../src/server.js';

const response = { 200: z.object({ name: z.string() }) };

describe('matchPath()', () => {
  it('decodes params', () => {
    expect(matchPath('/customers/:id', '/customers/a%2Fb/')).toEqual({
      id: 'a/b',
    });
  });

  it("doesn't match other paths, or invalid encoding", () => {
    expect(matchPath('/customers/:id', '/customers')).toBeUndefined();
    expect(matchPath('/customers/:id', '/orders/1')).toBeUndefined();
    expect(matchPath('/customers/:id', '/customers/%')).toBeUndefined();
  });
});

describe('createApi()', () => {
  const byId = defineRoute({ method: 'get', path: '/customers/:id', response });

  it('prefers a path without params', async () => {
    const recent = defineRoute({
      method: 'get',
      path: '/customers/recent',
      response,
    });

    const api = createApi(
      { byId, recent },
      {
        byId: async () => ({ name: 'byId' }),
        recent: async () => ({ name: 'recent' }),
      },
      { authorize: () => true },
    );

    expect(
      await api.handle({
        method: 'GET',
        path: '/customers/recent',
        query: {},
        headers: {},
      }),
    ).toEqual({
      status: 200,
      body: { name: 'recent' },
    });
  });

  it('refuses two routes for the same requests', () => {
    const same = defineRoute({
      method: 'get',
      path: '/customers/:name',
      response,
    });
    const handler = async () => ({ name: '' });

    expect(() =>
      createApi(
        { byId, same },
        { byId: handler, same: handler },
        { authorize: () => true },
      ),
    ).toThrow('"byId" and "same"');
  });
});
