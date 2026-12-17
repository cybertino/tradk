import { ConstraintError, type ConstraintErrorKind } from '@tradk/db';

import { ActionError } from './actionError.js';

/** The codes any action can refuse with, as its changes may break a constraint of the database. */
export type ConstraintErrorCode =
  /** Another row has the value. `details`: `entity`, the table's name, and `fields`. */
  | 'ALREADY_EXISTS'
  /** `details`: `entity`, the table's name, and `id`. */
  | 'NOT_FOUND'
  /** Others refer to the row. `details`: `entity`, the table's name. */
  | 'IN_USE';

const CODES: Record<ConstraintErrorKind, ConstraintErrorCode> = {
  taken: 'ALREADY_EXISTS',
  missing: 'NOT_FOUND',
  in_use: 'IN_USE',
};

/** Runs an action's body, with the database's constraint errors as `ActionError`s. */
export async function withConstraintErrors<R>(
  fn: () => Promise<R>,
): Promise<R> {
  try {
    return await fn();
  } catch (error) {
    throw error instanceof ConstraintError ? toActionError(error) : error;
  }
}

function toActionError(
  error: ConstraintError,
): ActionError<ConstraintErrorCode> {
  return new ActionError(CODES[error.kind], error.message, detailsOf(error));
}

function detailsOf({
  kind,
  table,
  fields,
  value,
}: ConstraintError): Record<string, unknown> {
  switch (kind) {
    case 'taken':
      return { entity: table, fields };

    case 'missing':
      return { entity: table, id: value };

    case 'in_use':
      return { entity: table };
  }
}
