/** What files start with: https://en.wikipedia.org/wiki/List_of_file_signatures */

type Matches = (start: Uint8Array) => boolean;

/** The text at a place in the file. Its bytes are taken as they are. */
function textAt(start: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...start.subarray(offset, offset + length));
}

export function startsWith(...bytes: number[]): Matches {
  return (start) => bytes.every((byte, i) => start[i] === byte);
}

export function startsWithText(...texts: string[]): Matches {
  return (start) =>
    texts.some((text) => textAt(start, 0, text.length) === text);
}

/** WebP is in a RIFF container, as AVI and WAV are. */
export const isWebp: Matches = (start) =>
  textAt(start, 0, 4) === 'RIFF' && textAt(start, 8, 4) === 'WEBP';

/** MP4, MOV and AVIF have the same container, which says what's in it. */
export function isMediaContainer(accepts: (brand: string) => boolean): Matches {
  return (start) =>
    textAt(start, 4, 4) === 'ftyp' && brandsOf(start).some(accepts);
}

/** The main brand, then those it's compatible with. */
function brandsOf(start: Uint8Array): string[] {
  const view = new DataView(start.buffer, start.byteOffset, start.byteLength);
  const end = Math.min(view.getUint32(0), start.length);
  const brands = [textAt(start, 8, 4)];

  for (let offset = 16; offset + 4 <= end; offset += 4) {
    brands.push(textAt(start, offset, 4));
  }

  return brands;
}

/** Text has no such bytes, and nearly any other file has. */
export const isText: Matches = (start) => !start.includes(0);

/** Office documents are ZIP archives. An empty archive starts differently, and isn't one. */
export const isZip = startsWith(0x50, 0x4b, 0x03, 0x04);
