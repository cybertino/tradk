import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';

import type { Failure } from './api.js';
import { AppModules, type AppFilesOptions } from './appModules.js';
import {
  isOwnRequest,
  readJson,
  sendFile,
  sendJson,
  type PageFiles,
} from './http.js';
import {
  listItems,
  loadData,
  type GetSource,
  type PreviewSource,
} from './source.js';

export interface PreviewServerOptions<S extends PreviewSource>
  extends AppFilesOptions, PageFiles {
  /** 0: any free one. */
  port: number;
  /** Gets what to show. `load` imports one of the app's files. */
  getSource(load: <M>(file: string) => Promise<M>): Promise<S>;
  /** What the page can ask for besides the items and their data, by path. */
  api(getSource: GetSource<S>): Record<string, ApiHandler>;
}

export type ApiHandler = (body: any) => Promise<unknown>;

export interface Preview {
  url: string;
  close(): Promise<void>;
}

/**
 * Serves a page that shows what the app makes of its templates, with data that
 * can be changed, and shows it again when their files change. Only this
 * computer can open it.
 */
export async function startServer<S extends PreviewSource>(
  options: PreviewServerOptions<S>,
): Promise<Preview> {
  const { port, title, directory } = options;
  const modules = await AppModules.open(options);
  const getSource = () => options.getSource((file) => modules.load(file));
  const files = { title, directory };
  const api: Record<string, ApiHandler> = {
    ...options.api(getSource),
    '/api/items': () => listItems(modules, getSource),
    '/api/load': (body) => loadData(modules, getSource, body),
  };
  const pages = new Set<ServerResponse>();

  modules.onChange(() => {
    for (const page of pages) {
      page.write('data: changed\n\n');
    }
  });

  const server = createServer((request, response) => {
    respond({ request, response, api, files, pages }).catch(
      (error: unknown) => {
        sendJson(response, 500, { error: describe(error) } satisfies Failure);
      },
    );
  });

  try {
    await listen(server, port);
  } catch (error) {
    await modules.close();

    throw error;
  }

  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,

    async close() {
      server.close();
      server.closeAllConnections();

      await modules.close();
    },
  };
}

interface Exchange {
  request: IncomingMessage;
  response: ServerResponse;
  api: Record<string, ApiHandler>;
  files: PageFiles;
  /** The pages that wait for changes. */
  pages: Set<ServerResponse>;
}

async function respond(exchange: Exchange): Promise<void> {
  const { request, response, api, files } = exchange;
  const path = new URL(request.url!, 'http://localhost').pathname;

  if (!isOwnRequest(request)) {
    sendJson(response, 403, { error: 'Not from the preview.' });

    return;
  }

  if (path === '/api/changes') {
    followChanges(exchange);

    return;
  }

  if (Object.hasOwn(api, path)) {
    sendJson(response, 200, await api[path]!(await readJson(request)));

    return;
  }

  if (!(await sendFile(response, path, files))) {
    sendJson(response, 404, { error: 'Not found.' });
  }
}

/** Keeps the response open, to tell the page about changes. */
function followChanges({ request, response, pages }: Exchange): void {
  response.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-cache',
  });
  response.write(':\n\n');

  pages.add(response);
  request.on('close', () => pages.delete(response));
}

function listen(server: Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}

function describe(error: unknown): string {
  return error instanceof Error
    ? (error.stack ?? error.message)
    : String(error);
}
