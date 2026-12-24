import { defineJob, enqueue, type ActionContext } from '@tradk/framework';

import { assetError } from './assetError.js';
import { newAssetKey } from './assetKey.js';
import { typeOf, type AssetType } from './assetType.js';
import { commonTypes } from './assetTypes.js';
import { limited, peek } from './content.js';
import { respondWith } from './respond.js';
import type { AssetStorage } from './storage.js';

const MB = 1024 * 1024;

export interface AssetsOptions {
  /** Where new files go. */
  storage: AssetStorage;
  /** Where files still are that were stored before, e.g. on the server's disk. */
  olderStorages?: AssetStorage[];
  /** What can be uploaded: `commonTypes` by default. */
  types?: AssetType[];
  /** In bytes, for the types that don't have their own. 100 MB by default. */
  maxSize?: number;
  /** Where the app serves the files that browsers don't get from their storage. `/uploads` by default. */
  path?: string;
}

/** Where a file is, as its row in the database says. */
export interface AssetLocation {
  /** The name of its storage. `null`: `key` is the URL of a file that's somewhere else. */
  storage: string | null;
  key: string;
}

/** A file that's in its storage, for its row in the database. */
export interface NewAssetFile {
  storage: string;
  key: string;
  /** As it was uploaded. */
  filename: string;
  contentType: string;
  /** In bytes. */
  size: number;
}

export interface Upload<TSaved> {
  content: ReadableStream<Uint8Array>;
  filename: string;
  /** Adds its row to the database. If that fails, the file is deleted. */
  save(file: NewAssetFile): Promise<TSaved>;
}

/** The app's files: which there can be, and where they are. */
export function createAssets({
  storage,
  olderStorages = [],
  types = commonTypes,
  maxSize = 100 * MB,
  path = '/uploads',
}: AssetsOptions) {
  const storages = new Map(
    [storage, ...olderStorages].map((item) => [item.name, item]),
  );

  function storageOf(name: string): AssetStorage {
    const found = storages.get(name);

    if (!found) {
      throw new Error(
        `There's no asset storage "${name}": add it to \`olderStorages\`.`,
      );
    }

    return found;
  }

  function url({ storage: name, key }: AssetLocation): string {
    if (name === null) {
      return key;
    }

    return (
      storageOf(name).url?.(key) ??
      `${path}/${key.split('/').map(encodeURIComponent).join('/')}`
    );
  }

  /** Checks a file and stores it. What it is, is told by its name and its content, not by the browser. */
  async function upload<TSaved>({
    content,
    filename,
    save,
  }: Upload<TSaved>): Promise<TSaved & { url: string }> {
    const type = typeOf(types, filename);

    if (!type) {
      await content.cancel();

      throw assetError(
        'ASSET_TYPE_NOT_ALLOWED',
        `Files like "${filename}" can't be uploaded.`,
        { filename },
      );
    }

    const file = await write(content, filename, type);

    try {
      return { ...(await save(file)), url: url(file) };
    } catch (error) {
      await storage.delete(file.key);

      throw error;
    }
  }

  async function write(
    content: ReadableStream<Uint8Array>,
    filename: string,
    type: AssetType,
  ): Promise<NewAssetFile> {
    const { start, content: whole } = await peek(content);

    if (start.length === 0 || type.matches?.(start) === false) {
      await whole.cancel();

      throw assetError(
        'ASSET_CONTENT_INVALID',
        `"${filename}" is empty, or isn't what its name says.`,
        { filename },
      );
    }

    const max = type.maxSize ?? maxSize;
    const counted = limited(whole, max, () =>
      assetError(
        'ASSET_TOO_LARGE',
        `"${filename}" is too large: it can have ${formatSize(max)}.`,
        { filename, maxSize: max },
      ),
    );
    const key = newAssetKey(filename, type);
    const { contentType, inline = false } = type;

    await storage.write(key, counted.content, { contentType, inline });

    return {
      storage: storage.name,
      key,
      filename,
      contentType,
      size: counted.size(),
    };
  }

  /** The file at the request's URL, for the app's endpoint at `path`. */
  async function respond(request: Request): Promise<Response> {
    const key = keyOf(new URL(request.url).pathname, path);

    if (key === undefined) {
      return notFound();
    }

    for (const candidate of storages.values()) {
      const size = await candidate.size(key);

      if (size !== undefined) {
        // Also if it can't be uploaded anymore
        const type = typeOf([...types, ...commonTypes], key);

        return respondWith(candidate, { key, size, type }, request);
      }
    }

    return notFound();
  }

  const deleteAssetFile = defineJob(
    async (
      _context,
      { storage: name, key }: { storage: string; key: string },
    ) => storageOf(name).delete(key),
  );

  return {
    upload,
    url,
    respond,

    /** For a file input's `accept`: `.jpg,.png`. */
    accept: types
      .flatMap(({ extensions }) => extensions)
      .map((extension) => `.${extension}`)
      .join(','),

    /** For `createTradk({ jobs })`. */
    jobs: { deleteAssetFile },

    /** For the core's event, `createTradk({ on: { assetDeleted: assets.onDeleted } })`: the worker deletes the file. */
    async onDeleted(
      _context: ActionContext,
      { storage: name, key }: AssetLocation,
    ): Promise<void> {
      if (name !== null) {
        await enqueue(deleteAssetFile, { storage: name, key });
      }
    },
  };
}

export type Assets = ReturnType<typeof createAssets>;

/** `<uuid>/name.jpg`, or `<uuid>.jpg`. Nothing else in the storage can be read. */
const KEY = /^[0-9a-f-]{36}(\/[\p{L}\p{M}\p{N}-]+)?\.[a-z0-9]+$/u;

function keyOf(pathname: string, path: string): string | undefined {
  if (!pathname.startsWith(`${path}/`)) {
    return undefined;
  }

  try {
    const key = decodeURIComponent(pathname.slice(path.length + 1));

    return KEY.test(key) ? key : undefined;
  } catch {
    // Not an encoded URL
    return undefined;
  }
}

function notFound(): Response {
  return new Response('Not found', { status: 404 });
}

function formatSize(bytes: number): string {
  return bytes >= MB
    ? `${Math.floor(bytes / MB)} MB at most`
    : `${Math.floor(bytes / 1024)} KB at most`;
}
