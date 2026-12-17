/** Inline arrays / objects longer than this are printed over several lines. */
const MAX_INLINE_ARRAY = 60;
const MAX_INLINE_OBJECT = 70;

/** Prints a plain value (object, array, string, number, boolean, null) as TS source. */
export function tsLiteral(value: unknown, indent = ''): string {
  if (value === null) return 'null';

  if (typeof value === 'string') return stringLiteral(value);

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  if (Array.isArray(value)) return arrayLiteral(value, indent);

  if (typeof value === 'object') {
    return objectLiteral(value as Record<string, unknown>, indent);
  }

  throw new Error(`Can't print ${typeof value} as a literal.`);
}

function stringLiteral(value: string): string {
  const escaped = value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  return `'${escaped}'`;
}

function arrayLiteral(values: unknown[], indent: string): string {
  if (values.length === 0) return '[]';

  // Short arrays of primitives stay on one line: ['storeId', 'number'].
  const primitives = values.every((v) => typeof v !== 'object' || v === null);

  if (primitives) {
    const inline = `[${values.map((v) => tsLiteral(v)).join(', ')}]`;

    if (inline.length <= MAX_INLINE_ARRAY) return inline;
  }

  const next = `${indent}  `;
  const items = values.map((v) => `${next}${tsLiteral(v, next)},`);

  return `[\n${items.join('\n')}\n${indent}]`;
}

function objectLiteral(value: Record<string, unknown>, indent: string): string {
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);

  if (entries.length === 0) return '{}';

  const inline = `{ ${entries.map(([k, v]) => `${key(k)}: ${tsLiteral(v)}`).join(', ')} }`;

  if (!inline.includes('\n') && inline.length <= MAX_INLINE_OBJECT)
    return inline;

  const next = `${indent}  `;
  const lines = entries.map(
    ([k, v]) => `${next}${key(k)}: ${tsLiteral(v, next)},`,
  );

  return `{\n${lines.join('\n')}\n${indent}}`;
}

/** Object keys are unquoted when they're valid identifiers. */
function key(name: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : stringLiteral(name);
}
