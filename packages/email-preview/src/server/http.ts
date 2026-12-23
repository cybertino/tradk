import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';

const ASSETS: Record<string, { file: string; type: string }> = {
  '/': { file: '../../assets/index.html', type: 'text/html' },
  '/style.css': { file: '../../assets/style.css', type: 'text/css' },
};

/** The page's scripts, next to the server's in `dist`. */
const SCRIPT = /^\/(ui|shared)\/\w+\.js$/;

/**
 * Whether the request comes from the preview's own page. The preview can send
 * emails and read the app's database, so other sites open in the browser
 * mustn't reach it.
 */
export function isOwnRequest({ headers, method }: IncomingMessage): boolean {
  if (!/^(localhost|127\.0\.0\.1):\d+$/.test(headers.host ?? '')) {
    return false;
  }

  if (headers.origin && headers.origin !== `http://${headers.host}`) {
    return false;
  }

  return method === 'GET' || headers['content-type'] === 'application/json';
}

export async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(chunk as Buffer);
  }

  return chunks.length > 0
    ? JSON.parse(Buffer.concat(chunks).toString('utf8'))
    : undefined;
}

export function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
): void {
  response
    .writeHead(status, { 'content-type': 'application/json' })
    .end(JSON.stringify(body));
}

/** Sends one of the page's files. Returns whether there's one at `path`. */
export async function sendFile(
  response: ServerResponse,
  path: string,
): Promise<boolean> {
  const asset = SCRIPT.test(path)
    ? { file: `..${path}`, type: 'text/javascript' }
    : ASSETS[path];

  if (!asset) {
    return false;
  }

  const content = await readFile(new URL(asset.file, import.meta.url));

  response
    .writeHead(200, {
      'content-type': `${asset.type}; charset=utf-8`,
      'cache-control': 'no-cache',
    })
    .end(content);

  return true;
}
