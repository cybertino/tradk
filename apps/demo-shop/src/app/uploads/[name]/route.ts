import { readUpload } from '../../../server/uploads';

/** An image that was uploaded in the admin. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
): Promise<Response> {
  const { name } = await params;
  const upload = await readUpload(name);

  if (!upload) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(upload.content, {
    headers: {
      'content-type': upload.type,
      'x-content-type-options': 'nosniff',
      // Another image gets another name
      'cache-control': 'public, max-age=31536000, immutable',
    },
  });
}
