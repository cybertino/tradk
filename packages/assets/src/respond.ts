import type { AssetType } from './assetType.js';
import type { AssetStorage, ByteRange } from './storage.js';

/** A file for the browser: all of it, or the part it asks for, e.g. to rewind a video. */
export async function respondWith(
  storage: AssetStorage,
  { key, size, type }: { key: string; size: number; type?: AssetType },
  request: Request,
): Promise<Response> {
  const range = rangeOf(request, size);

  if (range === 'invalid') {
    return new Response(null, {
      status: 416,
      headers: { 'content-range': `bytes */${size}` },
    });
  }

  const headers = {
    ...fileHeaders(type),
    'content-length': String(range ? range.end - range.start + 1 : size),
    ...(range && {
      'content-range': `bytes ${range.start}-${range.end}/${size}`,
    }),
  };
  const status = range ? 206 : 200;

  // An empty file has no range that could be read
  if (request.method === 'HEAD' || size === 0) {
    return new Response(null, { status, headers });
  }

  const { content } = await storage.read(key, range);

  return new Response(content as ReadableStream<Uint8Array<ArrayBuffer>>, {
    status,
    headers,
  });
}

function fileHeaders(type: AssetType | undefined): Record<string, string> {
  return {
    'content-type': type?.contentType ?? 'application/octet-stream',
    'content-disposition': type?.inline ? 'inline' : 'attachment',
    // Browsers would guess, and could take a text for a page with scripts
    'x-content-type-options': 'nosniff',
    'accept-ranges': 'bytes',
    // Another file gets another key
    'cache-control': 'public, max-age=31536000, immutable',
  };
}

/** Nothing for the whole file, which is also right for several ranges at once. */
function rangeOf(
  request: Request,
  size: number,
): ByteRange | 'invalid' | undefined {
  const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');

  if (!match || (!match[1] && !match[2])) {
    return undefined;
  }

  const [, from, to] = match;

  // `-500`: the last 500 bytes
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;

  return start <= end ? { start, end } : 'invalid';
}
