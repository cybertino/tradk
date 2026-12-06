/**
 * Computes the handlers' context for one request (the app's `db` and route
 * context) from the framework's native request.
 */
export type ContextProvider<Req> = (request: Req) => Record<string, unknown> | Promise<Record<string, unknown>>;
