import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { startPreview, type PreviewOptions } from '../src/server/index.js';

const packages = fileURLToPath(new URL('../../', import.meta.url));

let preview: Awaited<ReturnType<typeof startPreview>>;

beforeAll(async () => {
  preview = await startPreview({
    root: fileURLToPath(new URL('./fixtures/', import.meta.url)),
    documents: 'documents.ts',
    app: 'tradk.ts',
    port: 0,
    // From the sources, so the test doesn't need a build
    alias: [
      {
        find: /^@tradk\/([a-z-]+)$/,
        replacement: `${packages}$1/src/index.ts`,
      },
    ],
  } satisfies PreviewOptions);
});

afterAll(() => preview?.close());

async function post(path: string, body: unknown = {}) {
  const response = await fetch(preview.url + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  return response.json();
}

it('lists the documents with their samples', async () => {
  expect(await post('/api/items')).toEqual({
    canLoad: true,
    items: [
      {
        name: 'letter',
        samples: {
          ada: { name: 'Ada', at: { $date: '2025-01-02T00:00:00.000Z' } },
        },
      },
    ],
  });
});

it("renders a document of the app's data", async () => {
  const { data } = await post('/api/load', {
    name: 'letter',
    payload: { name: 'Bob' },
  });
  const { filename, content } = await post('/api/render', {
    name: 'letter',
    data,
  });

  expect(filename).toBe('letter-Bob.pdf');
  expect(Buffer.from(content, 'base64').toString('latin1')).toMatch(/^%PDF-/);
});

it('says that there is no such document', async () => {
  const { error } = await post('/api/render', { name: 'other', data: {} });

  expect(error).toContain('The app has no "other".');
});
