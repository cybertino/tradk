import { MAX_UPLOAD_BYTES, saveUpload } from '../../../../server/uploads';

/** Stores an image, sent as it is. Not in the contract, whose bodies are JSON. */
export async function POST(request: Request): Promise<Response> {
  // As the rest of the admin's API
  if (process.env.NODE_ENV !== 'development') {
    return refused(401, 'Not allowed');
  }

  if (Number(request.headers.get('content-length')) > MAX_UPLOAD_BYTES) {
    return refused(413, 'An image can have 10 MB at most.');
  }

  const content = new Uint8Array(await request.arrayBuffer());

  if (content.length > MAX_UPLOAD_BYTES) {
    return refused(413, 'An image can have 10 MB at most.');
  }

  const url = await saveUpload(
    request.headers.get('content-type') ?? '',
    content,
  );

  return url
    ? Response.json({ url }, { status: 201 })
    : refused(415, 'Only JPEG, PNG, WebP, AVIF and GIF images can be added.');
}

function refused(status: number, message: string): Response {
  return Response.json({ message }, { status });
}
