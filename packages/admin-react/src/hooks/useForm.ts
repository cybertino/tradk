import { useCallback, useState } from 'react';

/** An error of a client's call, as a form needs it. */
interface FormError {
  code: string;
  message: string;
  details?: unknown;
  /** What the server sent, if the route doesn't declare it. */
  original?: { code: string; details?: unknown };
}

interface Errors {
  /** By field. */
  fields: Record<string, string>;
  form?: string;
}

const NO_ERRORS: Errors = { fields: {} };

/**
 * What was changed in a form, so only that is sent, and the errors to show:
 *
 *   const { changes, change, errors, fail, reset } = useForm<CustomerChanges>();
 *   const [, error] = await run({ params, body: changes });
 *
 *   if (error) {
 *     fail(error, { email: 'Another customer has this email.' });
 *   }
 */
export function useForm<TChanges extends object>() {
  const [changes, setChanges] = useState<Partial<TChanges>>({});
  const [errors, setErrors] = useState(NO_ERRORS);

  const change = useCallback(
    (more: Partial<TChanges>) =>
      setChanges((current) => ({ ...current, ...more })),
    [],
  );

  /** Shows an error. `taken` has the messages for fields whose value has to be unique. */
  const fail = useCallback(
    (error: FormError, taken: Record<string, string> = {}) => {
      setErrors(errorsOf(error, taken));
    },
    [],
  );

  const reset = useCallback(() => {
    setChanges({});
    setErrors(NO_ERRORS);
  }, []);

  return {
    changes,
    change,
    errors,
    fail,
    reset,
    changed: Object.keys(changes).length > 0,
  };
}

function errorsOf(error: FormError, taken: Record<string, string>): Errors {
  const fields =
    error.code === 'ALREADY_EXISTS'
      ? takenFields(error, taken)
      : invalidFields(error);

  return Object.keys(fields).length > 0
    ? { fields }
    : { fields, form: error.message };
}

function takenFields(
  { details }: FormError,
  taken: Record<string, string>,
): Record<string, string> {
  const { fields } = details as { fields: string[] };

  return Object.fromEntries(
    fields.map((field) => [field, taken[field] ?? 'This is already used.']),
  );
}

/** What the contract's schemas refused. A field in a list has its own name: `variants.0.sku` is `sku`. */
function invalidFields({ original }: FormError): Record<string, string> {
  if (original?.code !== 'HTTP_VALIDATION_ERROR') {
    return {};
  }

  const { issues } = original.details as {
    issues: { path: string[]; message: string }[];
  };

  return Object.fromEntries(
    issues.map(({ path, message }) => [path.at(-1)!, message]),
  );
}
