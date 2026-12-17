import {
  afterAll,
  beforeAll,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from 'vitest';
import { z } from 'zod';

import { createClient, dateTime, defineRoute } from '../src/index.js';
import {
  defineHandlers,
  createApi,
  type Handlers,
  type RawRequest,
} from '../src/server.js';

const Note = z.object({ id: z.int(), text: z.string(), createdAt: dateTime() });

const routes = {
  listNotes: defineRoute({
    method: 'get',
    path: '/notes',
    query: z.object({ search: z.string().optional() }),
    response: { 200: z.object({ notes: z.array(Note) }) },
  }),

  updateNote: defineRoute({
    method: 'patch',
    path: '/notes/:id',
    params: z.object({ id: z.coerce.number<number>().int() }),
    body: z.object({ text: z.string().min(1) }),
    response: { 204: null },
    errors: {
      NOT_FOUND: 404,
      TAKEN: { status: 409, details: z.object({ by: z.int() }) },
    },
  }),
};

/** As an action refuses: with a code, and details. */
class CodeError extends Error {
  constructor(
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(code);
  }
}

const notes = [
  {
    id: 1,
    text: 'Milk',
    createdAt: new Date('2026-12-17T10:00:00Z'),
    secret: 'not sent',
  },
];

const handlers: Handlers<typeof routes> = {
  listNotes: async ({ query: { search } }) => ({
    notes: notes.filter(({ text }) => !search || text.includes(search)),
  }),

  updateNote: async ({ params: { id }, body: { text } }) => {
    if (id === 2) {
      throw new CodeError('TAKEN', { by: 1 });
    }

    if (id !== 1) {
      throw new CodeError('NOT_FOUND');
    }

    notes[0]!.text = text;
  },
};

const api = createApi(routes, handlers, {
  authorize: ({ headers }) => headers['x-blocked'] === undefined,
});

const handle = (method: string, path: string, more: Partial<RawRequest> = {}) =>
  api.handle({ method, path, query: {}, headers: {}, ...more });

/** The client, calling the API as if over HTTP. */
const client = createClient(routes, 'http://localhost/api');

beforeAll(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});

  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const { pathname, searchParams } = new URL(url);

    const { status, body } = await handle(
      init.method ?? 'GET',
      pathname.slice('/api'.length),
      {
        query: Object.fromEntries(searchParams),
        body: init.body ? JSON.parse(init.body as string) : undefined,
      },
    );

    return body === undefined
      ? new Response(null, { status })
      : Response.json(body, { status });
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('createApi()', () => {
  it('gives what the contract has, with dates, and nothing more', async () => {
    const [data] = await client.listNotes({ query: { search: 'Mi' } });

    expect(data!.notes).toEqual([
      { id: 1, text: 'Milk', createdAt: new Date('2026-12-17T10:00:00Z') },
    ]);
  });

  it('gives the errors the route declares, with their details', async () => {
    const [, taken] = await client.updateNote({
      params: { id: 2 },
      body: { text: 'Eggs' },
    });
    const [, missing] = await client.updateNote({
      params: { id: 3 },
      body: { text: 'Eggs' },
    });

    expect(taken).toMatchObject({
      code: 'TAKEN',
      status: 409,
      details: { by: 1 },
    });
    expect(missing).toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });

  it('refuses invalid data, unknown paths and requests without access', async () => {
    const [, invalid] = await client.updateNote({
      params: { id: 1 },
      body: { text: '' },
    });

    expect(invalid).toMatchObject({
      code: 'HTTP_UNEXPECTED',
      original: { code: 'HTTP_VALIDATION_ERROR' },
    });
    expect(await handle('GET', '/nothing')).toMatchObject({
      status: 404,
      body: { code: 'HTTP_ROUTE_NOT_FOUND' },
    });

    expect(
      await handle('GET', '/notes', { headers: { 'x-blocked': '1' } }),
    ).toMatchObject({
      status: 401,
      body: { code: 'HTTP_UNAUTHORIZED' },
    });
  });

  it("hides what a handler throws that the route doesn't declare", async () => {
    const failing = createApi(
      routes,
      {
        ...handlers,
        listNotes: async () => {
          throw new Error('Connection lost');
        },
      },
      { authorize: () => true },
    );

    const response = await failing.handle({
      method: 'GET',
      path: '/notes',
      query: {},
      headers: {},
    });

    expect(response).toMatchObject({
      status: 500,
      body: { code: 'HTTP_INTERNAL_ERROR' },
    });
  });

  it('needs all routes', () => {
    const { updateNote: _, ...others } = handlers;

    // @ts-expect-error A route is missing
    expect(() => createApi(routes, others, { authorize: () => true })).toThrow(
      'updateNote',
    );
  });
});

describe('defineHandlers()', () => {
  it('types some handlers by the contract', async () => {
    const some = defineHandlers(routes, {
      updateNote: async ({ params, body }) => {
        expectTypeOf(params.id).toEqualTypeOf<number>();
        expectTypeOf(body.text).toEqualTypeOf<string>();
      },
    });

    const all = createApi(
      routes,
      { ...some, listNotes: async () => ({ notes: [] }) },
      { authorize: () => true },
    );

    expect(
      (
        await all.handle({
          method: 'GET',
          path: '/notes',
          query: {},
          headers: {},
        })
      ).status,
    ).toBe(200);
  });

  it("refuses what the contract doesn't have", () => {
    defineHandlers(routes, {
      // @ts-expect-error There's no such route
      deleteNote: async () => undefined,
    });

    defineHandlers(routes, {
      // @ts-expect-error The response has notes
      listNotes: async () => ({ items: [] }),
    });
  });

  it("leaves it to createApi() to check they're all there", () => {
    const some = defineHandlers(routes, {
      listNotes: async () => ({ notes: [] }),
    });

    // @ts-expect-error updateNote is missing
    expect(() => createApi(routes, some, { authorize: () => true })).toThrow();
  });
});
