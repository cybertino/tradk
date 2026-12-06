import { defineModule, defineRouteContext } from '@tradk/module';
import { z } from 'zod';

import { createUser, getUser, importUsers } from './apiExamples.js';

// The app's own routes are a small module; this is what they need from each request
const routeContext = defineRouteContext({ requestId: z.string() });

interface StoredUser {
  id: string;
  name: string;
  email: string;
}

const users = new Map<string, StoredUser>([
  ['1', { id: '1', name: 'Ada', email: 'ada@example.com' }],
]);

export const getUserHandler = routeContext.handleRoute(getUser, ({ params, headers, requestId, error }) => {
  console.log(`[${requestId}] getUser from ${headers['user-agent']}`);

  const user = users.get(params.id);

  if (user === undefined) {
    throw error('NOT_FOUND', `No user with id ${params.id}`);
  }

  return { id: user.id, name: user.name };
});

export const createUserHandler = routeContext.handleRoute(createUser, ({ body, error }) => {
  const taken = [...users.values()].some((user) => user.email === body.email);

  if (taken) {
    throw error('USER_EXISTS', { field: 'email' }, 'Email is already taken');
  }

  const user = { id: String(users.size + 1), ...body };

  users.set(user.id, user);

  return { id: user.id, name: user.name };
});

// Several success statuses: the handler returns `{ status, body }`
export const importUsersHandler = routeContext.handleRoute(importUsers, ({ body }) => {
  const rows = body.csv.split('\n').slice(1);

  if (rows.length > 100) {
    return { status: 202, body: { jobId: 'job-1' } };
  }

  return { status: 200, body: { imported: rows.length } };
});

export default defineModule({
  name: 'examples',
  routeContext,
  routes: [getUserHandler, createUserHandler, importUsersHandler],
});
