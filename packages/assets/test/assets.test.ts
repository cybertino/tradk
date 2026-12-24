import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  assetTypes,
  commonTypes,
  createAssets,
  imageTypes,
  useLocalDirectory,
  type AssetsOptions,
  type NewAssetFile,
} from '../src/index.js';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'tradk-assets-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true });
});

const create = (options?: Partial<AssetsOptions>) =>
  createAssets({ storage: useLocalDirectory({ path: directory }), ...options });

const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(
    Buffer.concat(
      parts.map((part) =>
        typeof part === 'string'
          ? Buffer.from(part, 'latin1')
          : Buffer.from(part),
      ),
    ),
  );

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const container = (...brands: string[]) =>
  bytes(
    [0, 0, 0, 12 + 4 * brands.length],
    'ftyp',
    brands[0]!,
    [0, 0, 0, 0],
    ...brands.slice(1),
  );

/** In several chunks, as it comes from the network. */
const stream = (content: Uint8Array, chunk = 3) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < content.length; i += chunk) {
        controller.enqueue(content.slice(i, i + chunk));
      }

      controller.close();
    },
  });

async function upload(
  filename: string,
  content: Uint8Array,
  assets = create(),
): Promise<NewAssetFile & { url: string }> {
  return assets.upload({
    filename,
    content: stream(content),
    save: async (file) => file,
  });
}

const get = (
  key: string,
  headers: Record<string, string> = {},
  assets = create(),
) =>
  assets.respond(new Request(`http://localhost/uploads/${key}`, { headers }));

describe('upload()', () => {
  it('stores a file under its own name', async () => {
    const content = bytes(PNG, 'pixels');
    const file = await upload('Красная кружка (1).PNG', content);

    expect(file).toEqual({
      storage: 'local',
      key: expect.stringMatching(/^[0-9a-f-]{36}\/Красная-кружка-1\.png$/),
      filename: 'Красная кружка (1).PNG',
      contentType: 'image/png',
      size: content.length,
      url: `/uploads/${encodeURI(file.key)}`,
    });

    const response = await get(file.key);

    expect(new Uint8Array(await response.arrayBuffer())).toEqual(content);
  });

  it.each<[string, Uint8Array, boolean]>([
    ['a.jpeg', bytes([0xff, 0xd8, 0xff, 0xe0]), true],
    ['a.webp', bytes('RIFF', [1, 0, 0, 0], 'WEBPVP8 '), true],
    ['a.webp', bytes('RIFF', [1, 0, 0, 0], 'WAVEfmt '), false],
    ['a.gif', bytes('GIF89a'), true],
    ['a.avif', container('avif', 'mif1'), true],
    ['a.avif', container('mif1', 'avif'), true],
    ['a.avif', container('isom'), false],
    ['a.mp4', container('isom', 'mp42'), true],
    ['a.mp4', container('avif'), false],
    ['a.mov', container('qt  '), true],
    ['a.webm', bytes([0x1a, 0x45, 0xdf, 0xa3]), true],
    ['a.pdf', bytes('%PDF-1.7'), true],
    ['a.pdf', bytes('<html>'), false],
    ['a.docx', bytes(ZIP, 'x'), true],
    ['a.xlsx', bytes([0xd0, 0xcf, 0x11, 0xe0]), false],
    ['a.csv', bytes('a;b'), true],
    ['a.txt', bytes('a', [0], 'b'), false],
    ['a.txt', bytes(), false],
  ])('takes %s only if its content is that (%#)', async (name, content, ok) => {
    const uploading = upload(name, content);

    if (ok) {
      expect((await uploading).size).toBe(content.length);
    } else {
      await expect(uploading).rejects.toMatchObject({
        code: 'ASSET_CONTENT_INVALID',
      });
      expect(await readdir(directory)).toEqual([]);
    }
  });

  it.each(['a.svg', 'a.html', 'a.exe', 'a.docm', 'a.doc', 'png', 'a.png.js'])(
    'refuses %s',
    async (name) => {
      await expect(upload(name, bytes(PNG))).rejects.toMatchObject({
        code: 'ASSET_TYPE_NOT_ALLOWED',
      });
    },
  );

  it('takes the types and the sizes that the app sets', async () => {
    const assets = create({
      maxSize: 10,
      types: [
        ...imageTypes,
        { ...assetTypes.pdf, maxSize: 5 },
        { contentType: 'model/gltf-binary', extensions: ['glb'] },
      ],
    });

    expect(assets.accept).toBe('.jpg,.jpeg,.png,.webp,.avif,.gif,.pdf,.glb');
    expect((await upload('a.glb', bytes('any'), assets)).contentType).toBe(
      'model/gltf-binary',
    );
    await expect(upload('a.mp4', container('isom'), assets)).rejects.toThrow(
      "can't be uploaded",
    );
    expect((await upload('a.png', bytes(PNG, 'ab'), assets)).size).toBe(10);
    await expect(
      upload('a.png', bytes(PNG, 'abc'), assets),
    ).rejects.toMatchObject({
      code: 'ASSET_TOO_LARGE',
      details: { maxSize: 10 },
    });
    await expect(upload('a.pdf', bytes('%PDF-1'), assets)).rejects.toThrow(
      'too large',
    );
    expect(await readdir(directory)).toHaveLength(2);
  });

  it("deletes the file if it can't be saved", async () => {
    await expect(
      create().upload({
        filename: 'a.png',
        content: stream(bytes(PNG)),
        save: () => Promise.reject(new Error('The database is down')),
      }),
    ).rejects.toThrow('The database is down');

    expect(await readdir(directory)).toEqual([]);
  });

  it('leaves nothing of a file that only came in part', async () => {
    const content = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array(PNG));
        controller.error(new Error('Disconnected'));
      },
    });

    await expect(
      create().upload({ filename: 'a.png', content, save: async (f) => f }),
    ).rejects.toThrow('Disconnected');

    expect(await readdir(directory)).toEqual([]);
  });
});

describe('respond()', () => {
  it('gives the parts of a file that a player asks for', async () => {
    const { key } = await upload('a.txt', bytes('0123456789'));
    const part = async (range: string) => {
      const response = await get(key, { range });

      return [
        response.status,
        response.headers.get('content-range'),
        response.headers.get('content-length'),
        await response.text(),
      ];
    };

    expect(await part('bytes=2-4')).toEqual([206, 'bytes 2-4/10', '3', '234']);
    expect(await part('bytes=8-')).toEqual([206, 'bytes 8-9/10', '2', '89']);
    expect(await part('bytes=8-99')).toEqual([206, 'bytes 8-9/10', '2', '89']);
    expect(await part('bytes=-3')).toEqual([206, 'bytes 7-9/10', '3', '789']);
    expect(await part('bytes=10-')).toEqual([416, 'bytes */10', null, '']);
    expect(await part('bytes=0-1,3-4')).toEqual([
      200,
      null,
      '10',
      '0123456789',
    ]);
  });

  it('only lets browsers show what has no scripts', async () => {
    const assets = create({
      types: [
        ...commonTypes,
        { contentType: 'image/svg+xml', extensions: ['svg'] },
      ],
    });
    const headers = async (name: string, content: Uint8Array) => {
      const { key } = await upload(name, content, assets);
      const response = await get(key, {}, assets);

      await response.body!.cancel();

      return [
        response.headers.get('content-disposition'),
        response.headers.get('x-content-type-options'),
      ];
    };

    expect(await headers('a.pdf', bytes('%PDF-1'))).toEqual([
      'inline',
      'nosniff',
    ]);
    expect(await headers('a.svg', bytes('<svg>'))).toEqual([
      'attachment',
      'nosniff',
    ]);
  });

  it('only reads files that were uploaded', async () => {
    await writeFile(path.join(directory, 'secret.txt'), 'secret');

    for (const key of [
      'secret.txt',
      '..%2Fsecret.txt',
      '',
      '%00',
      '%zz',
      'a%2F..%2Fsecret.txt',
    ]) {
      expect((await get(key)).status).toBe(404);
    }
  });
});

describe('storages', () => {
  const cloud = {
    ...useLocalDirectory({ path: '/nowhere' }),
    name: 'cloud',
    size: async () => undefined,
    url: (key: string) => `https://cdn.example.com/${key}`,
  };

  it('can be several, and a file can be somewhere else', async () => {
    const { key } = await upload('a.txt', bytes('old'));
    const assets = create({
      storage: cloud,
      olderStorages: [useLocalDirectory({ path: directory })],
    });

    expect(assets.url({ storage: 'local', key })).toBe(`/uploads/${key}`);
    expect(assets.url({ storage: 'cloud', key })).toBe(
      `https://cdn.example.com/${key}`,
    );
    expect(assets.url({ storage: null, key: 'https://a.b/c.png' })).toBe(
      'https://a.b/c.png',
    );
    expect(() => assets.url({ storage: 's3', key })).toThrow('olderStorages');
    expect(await (await get(key, {}, assets)).text()).toBe('old');
  });

  it('never reach outside of their directory', async () => {
    const storage = useLocalDirectory({ path: directory });

    await expect(storage.delete('../other')).rejects.toThrow("isn't a file");
    await expect(storage.size('.')).rejects.toThrow("isn't a file");
  });
});
