/** What's kept of an error. Some have a whole page in the message. */
const MAX_LENGTH = 2000;

/** The code is one that a service or Node.js gave it, or else the error's type: `ValidationException`. */
export function errorCode(error: unknown): string | null {
  const { code, name } = (error ?? {}) as { code?: unknown; name?: unknown };

  if (typeof code === 'string' || typeof code === 'number') {
    return String(code);
  }

  return typeof name === 'string' && name !== 'Error' ? name : null;
}

/** What may quote the SMS. */
export function errorTexts(error: unknown): {
  message: string;
  stack: string | null;
} {
  if (!(error instanceof Error)) {
    return { message: cut(String(error)), stack: null };
  }

  return {
    message: cut(error.message),
    stack: error.stack ? cut(error.stack) : null,
  };
}

function cut(text: string): string {
  return text.slice(0, MAX_LENGTH);
}
