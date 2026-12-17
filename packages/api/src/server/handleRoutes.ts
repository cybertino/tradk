import type { Route } from '../route.js';
import type { Handlers } from './implement.js';

/**
 * Some of `routes`' handlers, typed by the contract, for a module of the
 * server:
 *
 *   export const customerHandlers = handleRoutes(adminRoutes, {
 *     getCustomer: ({ params: { id } }) => actions.getCustomer(id),
 *   });
 *
 * `implement()` checks that all of them are there once they're put together.
 */
export function handleRoutes<
  T extends Record<string, Route>,
  const H extends Partial<Handlers<T>>,
>(_routes: T, handlers: H & Record<Exclude<keyof H, keyof T>, never>): H {
  return handlers;
}
