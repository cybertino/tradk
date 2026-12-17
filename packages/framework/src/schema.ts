/**
 * The part of Standard Schema (https://standardschema.dev) used here, which
 * zod, valibot, arktype, ... implement: plugins describe their data with any.
 */
export interface Schema<TInput = any, TOutput = any> {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) => SchemaResult<TOutput> | Promise<SchemaResult<TOutput>>;
    readonly types?:
      { readonly input: TInput; readonly output: TOutput } | undefined;
  };
}

type SchemaResult<T> =
  | { readonly value: T; readonly issues?: undefined }
  | { readonly issues: readonly SchemaIssue[] };

interface SchemaIssue {
  readonly message: string;
  readonly path?:
    readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined;
}

/** The checked (and converted) value; `where` names its source for the message. */
export async function parseWith(
  schema: Schema,
  value: unknown,
  where: string,
): Promise<unknown> {
  const result = await schema['~standard'].validate(value);

  if (result.issues) {
    throw new Error(`${where}: ${result.issues.map(describeIssue).join('; ')}`);
  }

  return result.value;
}

function describeIssue({ message, path = [] }: SchemaIssue): string {
  const keys = path.map((part) =>
    String(typeof part === 'object' ? part.key : part),
  );

  return keys.length > 0 ? `${keys.join('.')}: ${message}` : message;
}
