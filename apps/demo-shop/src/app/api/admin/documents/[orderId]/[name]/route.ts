import { ActionError } from '@tradk/framework';
import type { PdfFile } from '@tradk/pdf';
import { z } from 'zod';

import { renderOrderDocument } from '../../../../../../server/admin/orderDocuments';
import { tradk } from '../../../../../../server/tradk';

interface Context {
  params: Promise<{ orderId: string; name: string }>;
}

/** One of an order's PDFs. Not in the contract, whose responses are JSON. */
export async function GET(
  _request: Request,
  { params }: Context,
): Promise<Response> {
  // As the rest of the admin's API
  if (process.env.NODE_ENV !== 'development') {
    return new Response('Not allowed', { status: 401 });
  }

  const { orderId, name } = await params;
  const file = await render(name, orderId);

  if (!file) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(new Uint8Array(file.content), {
    headers: {
      'content-type': file.contentType,
      // Shown in the browser, and saved with this name
      'content-disposition': `inline; filename="${file.filename}"`,
      'cache-control': 'no-store',
    },
  });
}

async function render(
  name: string,
  orderId: string,
): Promise<PdfFile | undefined> {
  if (!z.uuid().safeParse(orderId).success) {
    return undefined;
  }

  tradk.connect();

  try {
    return await tradk.run(() => renderOrderDocument(name, orderId));
  } catch (error) {
    if (error instanceof ActionError && error.code === 'NOT_FOUND') {
      return undefined;
    }

    throw error;
  }
}
