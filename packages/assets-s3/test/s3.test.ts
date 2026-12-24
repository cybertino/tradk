import { createAssets, type NewAssetFile } from '@tradk/assets';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

import { useS3, type S3Options } from '../src/index.js';
import { startFakeS3 } from './fakeS3.js';

let s3: Awaited<ReturnType<typeof startFakeS3>>;

beforeAll(async () => {
  s3 = await startFakeS3();
});

afterAll(() => s3.stop());

beforeEach(() => {
  s3.objects.clear();
  s3.uploads.clear();
});

const create = (options?: Partial<S3Options>) =>
  useS3({
    bucket: 'shop',
    region: 'ap-southeast-2',
    endpoint: s3.endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    maxAttempts: 1,
    ...options,
  });

const MB = 1024 * 1024;

/** `%PDF-`, then zeros, 1 MB at a time. It fails at the end if `error` is set. */
function pdf(size: number, error?: Error): ReadableStream<Uint8Array> {
  let left = size;

  return new ReadableStream({
    pull(controller) {
      if (left === 0) {
        if (error) {
          controller.error(error);
        } else {
          controller.close();
        }

        return;
      }

      const chunk = new Uint8Array(Math.min(left, MB));

      if (left === size) {
        chunk.set(new TextEncoder().encode('%PDF-'));
      }

      left -= chunk.length;
      controller.enqueue(chunk);
    },
  });
}

const upload = (
  content: ReadableStream<Uint8Array>,
  storage = create(),
  maxSize?: number,
): Promise<NewAssetFile & { url: string }> =>
  createAssets({ storage, maxSize }).upload({
    filename: 'Инструкция.pdf',
    content,
    save: async (file) => file,
  });

it.each([
  ['at once', 1000],
  ['in parts', 12 * MB],
])('stores a file %s, and gives it back', async (_how, size) => {
  const file = await upload(pdf(size));
  const stored = s3.objects.get(`/shop/${file.key}`)!;

  expect(file).toMatchObject({ storage: 's3', size });
  expect(file.key).toMatch(/\/Инструкция\.pdf$/);
  expect(stored.content.length).toBe(size);
  expect(stored.headers).toEqual({
    'content-type': 'application/pdf',
    'content-disposition': 'inline',
    'cache-control': 'public, max-age=31536000, immutable',
  });

  const assets = createAssets({ storage: create() });
  const get = (headers: Record<string, string>) =>
    assets.respond(new Request(`http://localhost${file.url}`, { headers }));
  const whole = await get({});
  const part = await get({ range: 'bytes=1-3' });

  expect((await whole.arrayBuffer()).byteLength).toBe(size);
  expect([part.status, await part.text()]).toEqual([206, 'PDF']);
});

it('leaves nothing of a file that only came in part, or is too large', async () => {
  await expect(upload(pdf(12 * MB, new Error('Disconnected')))).rejects.toThrow(
    'Disconnected',
  );
  await expect(upload(pdf(12 * MB), create(), 8 * MB)).rejects.toMatchObject({
    code: 'ASSET_TOO_LARGE',
  });

  expect([s3.objects.size, s3.uploads.size]).toEqual([0, 0]);
});

it('deletes files, also those that are gone', async () => {
  const storage = create();
  const { key } = await upload(pdf(10));

  await storage.delete(key);
  await storage.delete(key);

  expect(await storage.size(key)).toBeUndefined();
});

it('lists the files of a directory', async () => {
  const storage = create();
  const info = { contentType: 'application/pdf', inline: true };

  for (const key of ['a/1.pdf', 'a/b/2.pdf', 'ab/3.pdf']) {
    await storage.write(key, pdf(10), info);
  }

  expect(await storage.list('a')).toEqual(['a/1.pdf', 'a/b/2.pdf']);
  expect(await storage.list('c')).toEqual([]);
});

it('fails if S3 refuses, rather than say that there is no file', async () => {
  await expect(
    create({ endpoint: 'http://127.0.0.1:1' }).size('a.pdf'),
  ).rejects.toThrow();
});

it('can have a public address', async () => {
  const storage = create({ publicUrl: 'https://cdn.example.com/' });
  const { url, key } = await upload(pdf(10), storage);

  expect(url).toBe(`https://cdn.example.com/${encodeURI(key)}`);
});
