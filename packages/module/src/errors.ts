import { ApiError } from '@tradk/api';

/**
 * A context value the request needs isn't there, e.g. no logged-in user:
 * 401. Returned by a context rule:
 *
 *   const authenticated = context.rule(({ user }) => (user ? { user } : new ContextRequiredError('user')));
 */
export class ContextRequiredError extends ApiError<'HTTP_UNAUTHORIZED'> {
  constructor(key: string) {
    super(401, { code: 'HTTP_UNAUTHORIZED', message: `Requires "${key}"` });

    this.name = 'ContextRequiredError';
  }
}

/** The request isn't allowed, e.g. the user lacks a role: 403. */
export class ForbiddenError extends ApiError<'HTTP_FORBIDDEN'> {
  constructor(message = 'Forbidden') {
    super(403, { code: 'HTTP_FORBIDDEN', message });

    this.name = 'ForbiddenError';
  }
}
