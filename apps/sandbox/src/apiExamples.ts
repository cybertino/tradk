import { createClient, defineRoute } from '@tradk/api';
import { z } from 'zod';

export const getUser = defineRoute({
  method: 'get',
  path: '/users/:id',
  params: z.object({ id: z.string() }),
  query: z.object({}),
  response: { 200: z.object({ id: z.string(), name: z.string() }) },
  errors: {
    NOT_FOUND: 404,
  },
});

// Multiple success statuses: the client gets a `{ status, body }` union to narrow on.
// 200 means the import finished synchronously, 202 means it was queued as a job.
export const importUsers = defineRoute({
  method: 'post',
  path: '/users/import',
  body: z.object({ csv: z.string() }),
  response: {
    200: z.object({ imported: z.number() }),
    202: z.object({ jobId: z.string() }),
  },
});

export const createUser = defineRoute({
  method: 'post',
  path: '/users',
  body: z.object({ name: z.string(), email: z.string() }),
  response: { 201: z.object({ id: z.string(), name: z.string() }) },
  errors: {
    USER_EXISTS: { status: 409, details: z.object({ field: z.string() }) },
    INVALID_INVITE: 400,
  },
});

const api = createClient(
  { getUser, importUsers, createUser },
  // The `examples` module's routes are served under its name
  'http://localhost:3000/examples',
);

async function exampleGetUser(): Promise<void> {
  const [user, error] = await api.getUser({ params: { id: '1' } });

  if (error) {
    console.log(error.code === 'NOT_FOUND' ? 'no such user' : error.message);

    return;
  }

  console.log(user.name);
}

async function exampleCreateUser(): Promise<void> {
  const [user, error] = await api.createUser({
    body: { name: 'Ada', email: 'ada@example.com' },
  });

  if (error) {
    // Every code must have a handler: declaring a new error breaks this until it's handled.
    // Each handler may return a different type; `formError` is their union.
    const formError = error.handle({
      USER_EXISTS: (e) => ({ field: e.details.field, message: 'Already taken' }),
      INVALID_INVITE: () => ({ field: 'invite', message: 'Invalid invite' }),
      HTTP_UNEXPECTED: () => undefined,
    });

    if (formError === undefined) {
      console.log('something went wrong:', error.message);

      return;
    }

    console.log(`${formError.field}: ${formError.message}`);

    return;
  }

  console.log('created', user.id);
}

async function exampleImportUsers(): Promise<void> {
  const [result, error] = await api.importUsers({ body: { csv: 'name\nAda' } });

  if (error) {
    console.log('import failed:', error.message); // error.code: 'HTTP_UNEXPECTED'

    return;
  }

  if (result.status === 202) {
    console.log('queued as', result.body.jobId);

    return;
  }

  console.log('imported', result.body.imported);
}
