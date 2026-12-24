import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

interface StoredObject {
  content: Buffer;
  headers: Record<string, string>;
}

const KEPT_HEADERS = ['content-type', 'content-disposition', 'cache-control'];

/** As much of S3 as is used, with files in memory. */
export async function startFakeS3() {
  const objects = new Map<string, StoredObject>();
  /** Those that weren't put together or given up, by their ids. */
  const uploads = new Map<string, StoredObject & { parts: Buffer[] }>();

  const server = createServer(async (request, reply) => {
    const url = new URL(request.url!, 'http://localhost');
    // `/<bucket>/<key>`
    const key = decodeURIComponent(url.pathname);
    const uploadId = url.searchParams.get('uploadId');
    const content = await contentOf(request);
    const xml = (body: string) =>
      reply.setHeader('content-type', 'application/xml').end(body);

    if (url.searchParams.has('uploads')) {
      const id = String(uploads.size + 1);

      uploads.set(id, { content, headers: keptHeaders(request), parts: [] });
      xml(
        `<InitiateMultipartUploadResult><UploadId>${id}</UploadId></InitiateMultipartUploadResult>`,
      );

      return;
    }

    if (uploadId) {
      const upload = uploads.get(uploadId)!;

      if (request.method === 'PUT') {
        upload.parts[Number(url.searchParams.get('partNumber')) - 1] = content;
        reply.setHeader('etag', '"part"').end();

        return;
      }

      uploads.delete(uploadId);

      if (request.method === 'DELETE') {
        reply.writeHead(204).end();

        return;
      }

      objects.set(key, { ...upload, content: Buffer.concat(upload.parts) });
      xml(
        '<CompleteMultipartUploadResult><ETag>"whole"</ETag></CompleteMultipartUploadResult>',
      );

      return;
    }

    if (url.searchParams.has('list-type')) {
      const prefix = `${key.replace(/\/$/, '')}/${url.searchParams.get('prefix')}`;
      const found = [...objects.keys()]
        .filter((item) => item.startsWith(prefix))
        .map((item) => item.split('/').slice(2).join('/'));

      xml(
        `<ListBucketResult>${found.map((item) => `<Contents><Key>${item}</Key></Contents>`).join('')}</ListBucketResult>`,
      );

      return;
    }

    if (request.method === 'PUT') {
      objects.set(key, { content, headers: keptHeaders(request) });
      reply.setHeader('etag', '"whole"').end();

      return;
    }

    if (request.method === 'DELETE') {
      objects.delete(key);
      reply.writeHead(204).end();

      return;
    }

    const object = objects.get(key);

    if (!object) {
      reply.writeHead(404).end();

      return;
    }

    const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers.range ?? '');
    const part = range
      ? object.content.subarray(Number(range[1]), Number(range[2]) + 1)
      : object.content;

    reply.writeHead(range ? 206 : 200, {
      ...object.headers,
      'content-length': part.length,
    });
    reply.end(request.method === 'HEAD' ? undefined : part);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  return {
    objects,
    uploads,
    endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,

    async stop() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

async function contentOf(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(chunk as Buffer);
  }

  return Buffer.concat(chunks);
}

function keptHeaders({ headers }: IncomingMessage): Record<string, string> {
  return Object.fromEntries(
    KEPT_HEADERS.map((name) => [name, String(headers[name])]),
  );
}
