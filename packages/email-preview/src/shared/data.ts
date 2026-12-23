/** A date in JSON, so that a template gets a `Date` again. */
export interface EncodedDate {
  $date: string;
}

export function isEncodedDate(value: unknown): value is EncodedDate {
  return (
    isObject(value) &&
    Object.keys(value).length === 1 &&
    typeof value.$date === 'string'
  );
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** An email's data as JSON can hold it. */
export function encodeData(value: unknown): unknown {
  if (value instanceof Date) {
    return { $date: value.toISOString() } satisfies EncodedDate;
  }

  return mapValues(value, encodeData);
}

export function decodeData(value: unknown): unknown {
  if (isEncodedDate(value)) {
    return new Date(value.$date);
  }

  return mapValues(value, decodeData);
}

function mapValues(value: unknown, map: (value: unknown) => unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(map);
  }

  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, map(item)]),
    );
  }

  return value;
}
