import type {
  Failure,
  LoadRequest,
  MailerInfo,
  Rendered,
  RenderRequest,
  SendRequest,
} from '../shared/api.js';

export const client = {
  emails: () => call<MailerInfo>('/api/emails'),
  load: (body: LoadRequest) => call<{ data: unknown }>('/api/load', body),
  render: (body: RenderRequest) => call<Rendered>('/api/render', body),
  send: (body: SendRequest) => call<{ sent: number }>('/api/send', body),
};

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

async function call<T>(path: string, body?: unknown): Promise<T> {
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
