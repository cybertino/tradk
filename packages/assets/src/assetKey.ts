import { randomUUID } from 'node:crypto';

import type { AssetType } from './assetType.js';

/** File systems take 255 bytes, and a letter can have 4. */
const MAX_NAME_LENGTH = 60;

/**
 * Where a file is in its storage: `<uuid>/red-mug.jpg`. It has the file's own
 * name, as that's what it's called when someone saves it.
 */
export function newAssetKey(filename: string, type: AssetType): string {
  return `${randomUUID()}/${safeName(filename)}.${type.extensions[0]}`;
}

/** Without its extension, and with nothing that means something in a path or a URL. */
function safeName(filename: string): string {
  const name = [
    ...filename
      .replace(/\.[^.]*$/, '')
      .normalize('NFC')
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-'),
  ]
    .slice(0, MAX_NAME_LENGTH)
    .join('')
    .replace(/^-+|-+$/g, '');

  return name || 'file';
}

const DIRECTORY = '[0-9a-f-]{36}';
const NAME = '[\\p{L}\\p{M}\\p{N}-]+\\.[a-z0-9]+';

/** `<uuid>/name.jpg`, a version of it: `<uuid>/160x160-crop/name.jpg.webp`, or `<uuid>.jpg`. */
const KEY = new RegExp(
  `^${DIRECTORY}(/${NAME}|/\\d+x\\d*(-crop)?/${NAME}\\.webp|\\.[a-z0-9]+)$`,
  'u',
);

/** The key in a URL's path, after `path`. Nothing else in the storage can be read. */
export function keyInPath(pathname: string, path: string): string | undefined {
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

/** For a URL. */
export function encodedKey(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/');
}
