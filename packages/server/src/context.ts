import type { AppContext, RequestHeaders } from '@tradk/module';

/**
 * Computes part of the context for one request (see `AppContext` in
 * `@tradk/module`).
 */
export type ContextProvider = (
  headers: RequestHeaders,
) => Partial<AppContext> | Promise<Partial<AppContext>>;
