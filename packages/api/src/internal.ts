/**
 * Building blocks for server and adapter packages (`@tradk/server`, ...).
 * Not meant for route authors or UI code: use the main entry point there.
 */
export {
  errorDetailsSchema,
  errorStatus,
  type ErrorDef,
  type ErrorMap,
  type Infer,
  type Method,
  type ResponseAs,
  type ResponseMap,
  type RouteSchemas,
  type SchemaSide,
} from './route.js';

export {
  RESERVED_CODES,
  RESERVED_PREFIX,
  UNEXPECTED,
  type ReservedCode,
  type RouteErrors,
} from './errors.js';
