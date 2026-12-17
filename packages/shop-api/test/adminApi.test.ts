import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { createClient } from '@tradk/api';
import { implement } from '@tradk/api/server';
import { nextHandler } from '@tradk/next';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createAdminHandlers } from '../src/admin/server.js';
import { createTestAdmin, pluginFields, routes } from './helpers/testAdmin.js';

const admin = await createTestAdmin();
const { api, tradk } = admin;

let nextServer: Server;

/** Next.js gives its handlers web requests: this does the same, without Next.js. */
function serveNext(): Promise<Server> {
  const handlers = nextHandler(api, { tradk, basePath: '/api/admin' });

  const server = createServer(async (request, reply) => {
    const chunks = await request.toArray();
    const method = request.method as keyof typeof handlers;

    const response = await handlers[method](
      new Request(`http://localhost${request.url}`, {
        method,
        headers: request.headers as Record<string, string>,
        body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
      }),
    );

    reply.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
  });

  return new Promise((resolve) => server.listen(0, () => resolve(server)));
}

const urls: Record<string, string> = {};
let id: string;

beforeAll(async () => {
  urls.Fastify = admin.apiUrl;

  nextServer = await serveNext();
  urls['Next.js'] = `http://localhost:${(nextServer.address() as AddressInfo).port}/api/admin`;

  await tradk.run(async () => {
    ({ id } = await tradk.actions.createCustomer({ name: 'Ada', email: 'ada@example.com' }));
    await tradk.actions.createCustomer({ name: '100% Bob', email: 'bob@example.com' });
  });
});

afterAll(async () => {
  nextServer.close();
  await admin.drop();
});

describe.each(['Fastify', 'Next.js'])('the admin API on %s', (framework) => {
  const client = () => createClient(routes, urls[framework]!);

  it("lists customers with the plugin's columns and dates", async () => {
    const [data] = await client().listCustomers({ query: { search: 'ada' } });

    expect(data!.customers).toHaveLength(1);
    expect(data!.customers[0]!.createdAt).toBeInstanceOf(Date);

    // Typed as a number: the contract knows the plugin
    const points: number = data!.customers[0]!.loyalty.points;

    expect(points).toBeTypeOf('number');
  });

  it('searches for % itself', async () => {
    const [data] = await client().listCustomers({ query: { search: '%' } });

    expect(data!.customers.map(({ name }) => name)).toEqual(['100% Bob']);
  });

  it("changes a customer, and the plugin's column with it", async () => {
    const points = framework.length;
    const [, error] = await client().updateCustomer({ params: { id }, body: { phone: framework, loyalty: { points } } });

    expect(error).toBeUndefined();

    const [customer] = await client().getCustomer({ params: { id } });

    expect(customer).toMatchObject({ name: 'Ada', phone: framework, loyalty: { points } });
  });

  it('gives expected errors by code', async () => {
    const [, taken] = await client().updateCustomer({ params: { id }, body: { email: 'bob@example.com' } });

    expect(taken).toMatchObject({ code: 'ALREADY_EXISTS', status: 409, details: { fields: ['email'] } });

    const [, missing] = await client().getCustomer({ params: { id: '00000000-0000-4000-8000-000000000099' } });

    expect(missing).toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });

  it('refuses invalid data, JSON and paths, and requests without access', async () => {
    const [, invalid] = await client().updateCustomer({ params: { id }, body: { loyalty: { points: -1 } } });

    expect(invalid).toMatchObject({ code: 'HTTP_UNEXPECTED', original: { code: 'HTTP_VALIDATION_ERROR' } });

    const status = async (path: string, init?: RequestInit) => {
      const response = await fetch(urls[framework] + path, init);

      return [response.status, ((await response.json()) as { code: string }).code];
    };

    const json = { 'content-type': 'application/json' };

    expect(await status(`/customers/${id}`, { method: 'PATCH', body: '{', headers: json })).toEqual([400, 'HTTP_BAD_REQUEST']);
    expect(await status('/nothing')).toEqual([404, 'HTTP_ROUTE_NOT_FOUND']);
    expect(await status('/customers', { headers: { 'x-blocked': '1' } })).toEqual([401, 'HTTP_UNAUTHORIZED']);
  });
});

describe('implement()', () => {
  it('needs all routes', () => {
    const { getCustomer: _, ...others } = createAdminHandlers(tradk, { pluginFields });

    // @ts-expect-error A route is missing
    expect(() => implement(routes, others, { authorize: () => true })).toThrow('getCustomer');
  });

  it("doesn't take handlers for other plugins", () => {
    // @ts-expect-error The handlers don't know the plugin in the routes
    implement(routes, createAdminHandlers(tradk), { authorize: () => true });
  });
});
