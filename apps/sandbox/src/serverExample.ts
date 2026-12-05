import { useFastify } from '@tradk/fastify';
import { handleRoute } from '@tradk/module';

import { createUser, getUser, importUsers } from './apiExamples.js';

// Context fields this app adds for its handlers (filled by `context` in `createServer` below)
declare module '@tradk/module' {
  interface AppContext {
    requestId: string;
  }
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
}

const users = new Map<string, StoredUser>([
  ['1', { id: '1', name: 'Ada', email: 'ada@example.com' }],
]);

export const getUserHandler = handleRoute(getUser, ({ params, headers, requestId, error }) => {
  console.log(`[${requestId}] getUser from ${headers['user-agent']}`);

  const user = users.get(params.id);

  if (user === undefined) {
    throw error('NOT_FOUND', `No user with id ${params.id}`);
  }

  return { id: user.id, name: user.name };
});

export const createUserHandler = handleRoute(createUser, ({ body, error }) => {
  const taken = [...users.values()].some((user) => user.email === body.email);

  if (taken) {
    throw error('USER_EXISTS', { field: 'email' }, 'Email is already taken');
  }

  const user = { id: String(users.size + 1), ...body };

  users.set(user.id, user);

  return { id: user.id, name: user.name };
});

// Several success statuses: the handler returns `{ status, body }`
export const importUsersHandler = handleRoute(importUsers, ({ body }) => {
  const rows = body.csv.split('\n').slice(1);

  if (rows.length > 100) {
    return { status: 202, body: { jobId: 'job-1' } };
  }

  return { status: 200, body: { imported: rows.length } };
});

export function createServer(port?: number) {
  return useFastify({
    port,
    // Native request → handler context (e.g. `user: request.user` set by an auth plugin)
    context: (request) => ({ requestId: request.id }),
  }).register(getUserHandler, createUserHandler, importUsersHandler);
}
