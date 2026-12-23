import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';

import type { Failure } from '../shared/api.js';
import { createApi } from './api.js';
import { AppModules, type AppModulesOptions } from './appModules.js';
import { isOwnRequest, readJson, sendFile, sendJson } from './http.js';

export interface PreviewOptions extends AppModulesOptions {
  /** 0: any free one. */
  port: number;
}

export interface Preview {
  url: string;
  close(): Promise<void>;
}

/**
 * Serves a page that shows the app's emails, with data that can be changed,
 * and shows them again when their files change. Only this computer can open it.
 */
export async function startPreview({
  port,
  ...options
}: PreviewOptions): Promise<Preview> {
  const modules = await AppModules.open(options);
  const api = createApi(modules) as Record<string, ApiHandler>;
  const pages = new Set<ServerResponse>();

  modules.onChange(() => {
    for (const page of pages) {
      page.write('data: changed\n\n');
    }
  });

  const server = createServer((request, response) => {
    respond({ request, response, api, pages }).catch((error: unknown) => {
      sendJson(response, 500, { error: describe(error) } satisfies Failure);
    });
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

type ApiHandler = (body: any) => Promise<unknown>;

interface Exchange {
  request: IncomingMessage;
  response: ServerResponse;
  api: Record<string, ApiHandler>;
  /** The pages that wait for changes. */
  pages: Set<ServerResponse>;
}

async function respond(exchange: Exchange): Promise<void> {
  const { request, response, api } = exchange;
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

  if (!(await sendFile(response, path))) {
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
