/**
 * Data every handler receives besides its request, e.g. `db` (added by
 * `@tradk/module`) or the authenticated user. Packages and apps add fields
 * with declaration merging:
 *
 *   declare module '@tradk/server' {
 *     interface AppContext {
 *       user: User | undefined;
 *     }
 *   }
 *
 * The values come from `server.provide()` and the adapter's own option
 * (e.g. `useFastify({ context })`); a declared field nobody provides is `undefined`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface AppContext {}

/** Request headers; names are lower-case. */
export type RequestHeaders = Record<string, string | string[] | undefined>;

/** Computes part of the context for one request. */
export type ContextProvider = (
  headers: RequestHeaders,
) => Partial<AppContext> | Promise<Partial<AppContext>>;
