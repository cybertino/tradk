import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  createAssets,
  useLocalDirectory,
  type AssetStorage,
  type ImageSize,
  type NewAssetFile,
} from '@tradk/assets';
import type { ActionContext } from '@tradk/framework';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSharp } from '../src/index.js';

const sharpResizer = useSharp();

const photo = (width: number, height: number, orientation?: number) =>
  sharp({
    create: { width, height, channels: 3, background: '#a78bfa' },
  })
    .withMetadata({ orientation })
    .jpeg()
    .toBuffer();

describe('useSharp()', () => {
  it.each<[string, ImageSize, [number, number]]>([
    ['the width', { width: 100 }, [100, 50]],
    ['the height', { width: 100, height: 20 }, [40, 20]],
    ['both, cut', { width: 60, height: 60, crop: true }, [60, 60]],
    ['what it has already', { width: 900 }, [400, 200]],
  ])('makes images fit %s', async (_what, size, [width, height]) => {
    const resized = await sharpResizer.resize(await photo(400, 200), size);

    expect(await sharp(resized).metadata()).toMatchObject({
      format: 'webp',
      width,
      height,
    });
  });

  it('turns photos the way they were taken', async () => {
    const resized = await sharpResizer.resize(await photo(400, 200, 6), {
      width: 100,
    });

    const { width, height, orientation } = await sharp(resized).metadata();

    expect([width, height, orientation]).toEqual([100, 200, undefined]);
  });
});

describe('versions of images', () => {
  let directory: string;
  let local: AssetStorage;

  const resizer = { resize: vi.fn(sharpResizer.resize) };
  const sizes = {
    thumbnail: { width: 60, height: 60, crop: true },
    large: { width: 200 },
  };

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'tradk-sizes-'));
    local = useLocalDirectory({ path: directory });
    resizer.resize.mockClear();
  });

  afterEach(() => rm(directory, { recursive: true }));

  const create = (storage = local) =>
    createAssets({ storage, images: { resizer, sizes } });

  const upload = (filename: string, content: Uint8Array) =>
    create().upload<NewAssetFile>({
      filename,
      content: new Blob([new Uint8Array(content)]).stream(),
      save: async (file) => file,
    });

  const get = (url: string, assets = create()) =>
    assets.respond(new Request(`http://localhost${url}`));

  it('are made once, when they are first asked for', async () => {
    const file = await upload('Кружка.jpg', await photo(400, 200));
    const url = create().url(file, 'thumbnail');

    expect(decodeURIComponent(url)).toMatch(
      /^\/uploads\/[0-9a-f-]{36}\/60x60-crop\/Кружка\.jpg\.webp$/,
    );
    expect(resizer.resize).not.toHaveBeenCalled();

    const assets = create();
    const [first] = await Promise.all([get(url, assets), get(url, assets)]);
    const again = await get(url);

    expect(first.headers.get('content-type')).toBe('image/webp');
    expect(first.headers.get('cache-control')).toContain('immutable');
    expect(
      await sharp(Buffer.from(await again.arrayBuffer())).metadata(),
    ).toMatchObject({ width: 60, height: 60 });
    expect(resizer.resize).toHaveBeenCalledTimes(1);
  });

  it('are only made in the sizes that the app has', async () => {
    const file = await upload('a.jpg', await photo(400, 200));
    const url = create().url(file, 'large');

    expect((await get(url)).status).toBe(200);
    expect((await get(url.replace('200x', '201x'))).status).toBe(404);
    expect((await get(url.replace('a.jpg', 'b.jpg'))).status).toBe(404);
  });

  it("aren't there for other files", async () => {
    const pdf = await upload('a.pdf', new TextEncoder().encode('%PDF-1'));

    expect(create().url(pdf, 'large')).toBe(pdf.url);
    expect(
      create().url({ storage: null, key: 'https://a.b/c.jpg' }, 'large'),
    ).toBe('https://a.b/c.jpg');
  });

  it('are the original if it cannot be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const file = await upload('a.jpg', new Uint8Array([0xff, 0xd8, 0xff, 1]));
    const response = await get(create().url(file, 'large'));

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(file.url);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('are sent to the public address if the storage has one', async () => {
    const file = await upload('a.jpg', await photo(400, 200));
    const assets = create({
      ...local,
      url: (key) => `https://cdn.example.com/${key}`,
    });
    const response = await get(assets.url(file, 'large'), assets);

    expect(response.headers.get('location')).toBe(
      `https://cdn.example.com/${file.key.replace('/', '/200x/')}.webp`,
    );
    expect(await local.list(file.key.split('/')[0]!)).toHaveLength(2);
  });

  it('are deleted with the original', async () => {
    const file = await upload('a.jpg', await photo(400, 200));
    const other = await upload('b.jpg', await photo(400, 200));
    const { url, jobs } = create();

    await get(url(file, 'large'));
    await get(url(file, 'thumbnail'));
    await jobs.deleteAssetFile.handler({} as ActionContext, file, {
      id: '1',
      attempt: 1,
      lastAttempt: false,
    });

    expect(await readdir(directory)).toEqual([other.key.split('/')[0]]);
  });
});
