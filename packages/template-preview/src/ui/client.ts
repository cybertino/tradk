import type { Failure } from '../api.js';

/** Calls `listener` after each change, and when the server is back after a restart. */
export function onChanges(listener: () => void): void {
  const changes = new EventSource('/api/changes');
  let lost = false;

  changes.onmessage = listener;
  changes.onerror = () => {
    lost = true;
  };
  changes.onopen = () => {
    if (lost) {
      lost = false;
      listener();
    }
  };
}

/** Asks the preview's server, e.g. `/api/render`. Fails with its error. */
export async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const result = (await response.json()) as T | Failure;

  if (!response.ok) {
    throw new Error((result as Failure).error);
  }

  return result as T;
}
