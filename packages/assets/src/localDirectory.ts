import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm, rmdir, stat } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';

import type { AssetStorage } from './storage.js';

/** What files end with until they're whole. */
const UNFINISHED = '.part';

export interface LocalDirectoryOptions {
  /** Made if it isn't there. Several servers have to share it. */
  path: string;
}

/** Keeps files in a directory of the server. */
export function useLocalDirectory(
  options: LocalDirectoryOptions,
): AssetStorage {
  const root = path.resolve(options.path);

  return {
    name: 'local',

    async write(key, content) {
      const file = pathOf(root, key);
      // So that no one gets a half of it, also if it's written twice at once
      const unfinished = `${file}.${randomUUID()}${UNFINISHED}`;

      await mkdir(path.dirname(file), { recursive: true });

      try {
        await pipeline(
          Readable.fromWeb(content as NodeReadableStream<Uint8Array>),
          createWriteStream(unfinished),
        );
        await rename(unfinished, file);
      } catch (error) {
        await remove(root, unfinished);

        throw error;
      }
    },

    async size(key) {
      try {
        const file = await stat(pathOf(root, key));

        return file.isFile() ? file.size : undefined;
      } catch (error) {
        if (isMissing(error)) {
          return undefined;
        }

        throw error;
      }
    },

    async read(key, range) {
      const file = createReadStream(pathOf(root, key), range);

      return {
        content: Readable.toWeb(file) as ReadableStream<Uint8Array>,
      };
    },

    async list(directory) {
      const start = pathOf(root, directory);
      const entries = await readdir(start, {
        recursive: true,
        withFileTypes: true,
      }).catch(noneIfMissing);

      return entries
        .filter((entry) => entry.isFile() && !entry.name.endsWith(UNFINISHED))
        .map((entry) =>
          path
            .relative(root, path.join(entry.parentPath, entry.name))
            .replaceAll(path.sep, '/'),
        );
    },

    async delete(key) {
      await remove(root, pathOf(root, key));
    },
  };
}

/** Never a file outside the directory, whatever the key is. */
function pathOf(root: string, key: string): string {
  const file = path.join(root, key);

  if (key.includes('\0') || !file.startsWith(root + path.sep)) {
    throw new Error(`"${key}" isn't a file of the directory.`);
  }

  return file;
}

/** With the directories that it was the last file of. */
async function remove(root: string, file: string): Promise<void> {
  await rm(file, { force: true });

  let directory = path.dirname(file);

  while (directory !== root && (await removeIfEmpty(directory))) {
    directory = path.dirname(directory);
  }
}

async function removeIfEmpty(directory: string): Promise<boolean> {
  try {
    await rmdir(directory);

    return true;
  } catch {
    // It has other files, or is gone already
    return false;
  }
}

function noneIfMissing(error: unknown): [] {
  if (isMissing(error)) {
    return [];
  }

  throw error;
}

function isMissing(error: unknown): boolean {
  const { code } = error as NodeJS.ErrnoException;

  return code === 'ENOENT' || code === 'ENOTDIR';
}
