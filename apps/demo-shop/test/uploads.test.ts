import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { POST } from '../src/app/api/admin/uploads/route';
import { GET } from '../src/app/uploads/[name]/route';
import { deleteUpload, MAX_UPLOAD_BYTES } from '../src/server/uploads';

let directory: string;

beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'tradk-uploads-'));
  vi.stubEnv('UPLOADS_DIR', directory);
  vi.stubEnv('NODE_ENV', 'development');
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true });
});

const upload = (type: string, body: Uint8Array<ArrayBuffer>) =>
  POST(
    new Request('http://localhost/api/admin/uploads', {
      method: 'POST',
      headers: { 'content-type': type },
      body,
    }),
  );

const read = (name: string) =>
  GET(new Request('http://localhost'), { params: Promise.resolve({ name }) });

it('stores an image until it is deleted', async () => {
  const { url } = (await (
    await upload('image/png', new Uint8Array([1, 2]))
  ).json()) as { url: string };
  const name = url.replace('/uploads/', '');
  const response = await read(name);

  expect(response.headers.get('content-type')).toBe('image/png');
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(
    new Uint8Array([1, 2]),
  );

  await deleteUpload(url);

  expect((await read(name)).status).toBe(404);
  expect(await readdir(directory)).toEqual([]);
});

it('refuses other types, large files and, without sign-in, production', async () => {
  expect((await upload('image/svg+xml', new Uint8Array(1))).status).toBe(415);
  expect(
    (await upload('image/png', new Uint8Array(MAX_UPLOAD_BYTES + 1))).status,
  ).toBe(413);

  vi.stubEnv('NODE_ENV', 'production');
  expect((await upload('image/png', new Uint8Array(1))).status).toBe(401);
  vi.stubEnv('NODE_ENV', 'development');
});

it('only reads what was uploaded', async () => {
  expect((await read('../package.json')).status).toBe(404);
});
