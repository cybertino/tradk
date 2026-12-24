import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, rmdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';

import type { AssetStorage } from './storage.js';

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
      // So that no one gets a half of it
      const unfinished = `${file}.part`;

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

/** With its own directory, if it has one. */
async function remove(root: string, file: string): Promise<void> {
  await rm(file, { force: true });

  const directory = path.dirname(file);

  if (directory !== root) {
    // It stays if it isn't empty, and may be gone already
    await rmdir(directory).catch(() => {});
  }
}

function isMissing(error: unknown): boolean {
  const { code } = error as NodeJS.ErrnoException;

  return code === 'ENOENT' || code === 'ENOTDIR';
}
