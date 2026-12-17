import { badRequest, type Api, type RawResponse } from '@tradk/api/server';
import type { Tradk } from '@tradk/framework';

export interface NextHandlerOptions {
  /** The instance whose actions the handlers call. */
  tradk: Pick<Tradk<any, any>, 'connect' | 'run'>;
  /** Where the route file is, e.g. `/api/admin`. */
  basePath: string;
}

type RouteHandler = (request: Request) => Promise<Response>;

type HandledMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Serves the routes of a contract from one route handler of the App Router:
 *
 *   // app/api/admin/[...path]/route.ts
 *   export const { GET, POST, PUT, PATCH, DELETE } = nextHandler(adminApi, { tradk, basePath: '/api/admin' });
 *
 * Each request runs in an execution context. It only connects to the
 * database: apply migrations when you deploy.
 */
export function nextHandler(
  api: Api,
  { tradk, basePath }: NextHandlerOptions,
): Record<HandledMethod, RouteHandler> {
  const handle: RouteHandler = async (request) => {
    const url = new URL(request.url);
    const body = await readBody(request);

    if (!body.valid) {
      return toResponse(badRequest('The body is not valid JSON'));
    }

    tradk.connect();

    const response = await tradk.run(() =>
      api.handle({
        method: request.method,
        path: url.pathname.slice(basePath.length),
        query: queryOf(url.searchParams),
        headers: Object.fromEntries(request.headers),
        body: body.value,
      }),
    );

    return toResponse(response);
  };

  return {
    GET: handle,
    POST: handle,
    PUT: handle,
    PATCH: handle,
    DELETE: handle,
  };
}

async function readBody(
  request: Request,
): Promise<{ valid: boolean; value?: unknown }> {
  const text = await request.text();

  if (text === '') {
    return { valid: true };
  }

  try {
    return { valid: true, value: JSON.parse(text) };
  } catch {
    return { valid: false };
  }
}

/** A repeated key (`?tag=a&tag=b`) is an array, as in other frameworks. */
function queryOf(search: URLSearchParams): Record<string, string | string[]> {
  const entries = [...new Set(search.keys())].map((key) => {
    const values = search.getAll(key);

    return [key, values.length > 1 ? values : values[0]!];
  });

  return Object.fromEntries(entries);
}

function toResponse({ status, body }: RawResponse): Response {
  return body === undefined
    ? new Response(null, { status })
    : Response.json(body, { status });
}
