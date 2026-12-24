import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** A preview's own files. */
export interface PageFiles {
  /** The page's title. */
  title: string;
  /**
   * The directory of the preview's package. It has `assets/main.html`, what's
   * next to the sidebar, `assets/style.css`, and `dist/ui/main.js`.
   */
  directory: URL;
}

/** This package's scripts, which the page imports as `@tradk/template-preview/ui`. */
const OWN_SCRIPT = /^\/preview\/((?:ui|data|api|ui\/\w+)\.js)$/;

/** The scripts of the preview's package. */
const PAGE_SCRIPT = /^\/(ui|shared)\/\w+\.js$/;

/**
 * Whether the request comes from the preview's own page. The preview can read
 * the app's database and e.g. send emails, so other sites open in the browser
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
  files: PageFiles,
): Promise<boolean> {
  const file = await readPageFile(path, files);

  if (!file) {
    return false;
  }

  response
    .writeHead(200, {
      'content-type': `${file.type}; charset=utf-8`,
      'cache-control': 'no-cache',
    })
    .end(file.content);

  return true;
}

interface PageFile {
  type: string;
  content: string;
}

async function readPageFile(
  path: string,
  files: PageFiles,
): Promise<PageFile | undefined> {
  const { directory } = files;

  if (path === '/') {
    return { type: 'text/html', content: await readPage(files) };
  }

  if (path === '/preview.css') {
    return css(new URL('../assets/style.css', import.meta.url));
  }

  if (path === '/style.css') {
    return css(new URL('assets/style.css', directory));
  }

  const own = OWN_SCRIPT.exec(path)?.[1];

  if (own) {
    return script(new URL(own, import.meta.url));
  }

  if (PAGE_SCRIPT.test(path)) {
    return script(new URL(`dist${path}`, directory));
  }

  return undefined;
}

async function readPage({ title, directory }: PageFiles): Promise<string> {
  const [page, main] = await Promise.all([
    readFile(new URL('../assets/page.html', import.meta.url), 'utf8'),
    readFile(new URL('assets/main.html', directory), 'utf8'),
  ]);

  return page.replaceAll('{{title}}', title).replace('{{main}}', () => main);
}

async function css(file: URL): Promise<PageFile> {
  return { type: 'text/css', content: await readFile(file, 'utf8') };
}

async function script(file: URL): Promise<PageFile> {
  return { type: 'text/javascript', content: await readFile(file, 'utf8') };
}
