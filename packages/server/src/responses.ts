import type { ReservedCode } from '@tradk/api/internal';

/** A response as the framework should send it; `body` is serialized as JSON, `undefined` means none. */
export interface RawResponse {
  status: number;
  body?: unknown;
}

/** The standard error envelope (`{ code, message, details? }`) as a response. */
export function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): RawResponse {
  const body = details === undefined ? { code, message } : { code, message, details };

  return { status, body };
}

/** An error response with one of the codes the library itself sends. */
export function reservedErrorResponse(
  status: number,
  code: ReservedCode,
  message: string,
  details?: unknown,
): RawResponse {
  return errorResponse(status, code, message, details);
}

export function internalErrorResponse(): RawResponse {
  return reservedErrorResponse(500, 'HTTP_INTERNAL_ERROR', 'Internal server error');
}
