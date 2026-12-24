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
