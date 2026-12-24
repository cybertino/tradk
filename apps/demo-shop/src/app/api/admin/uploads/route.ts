import type { AssetErrorCode } from '@tradk/assets';
import { ActionError } from '@tradk/framework';

import { assets } from '../../../../server/assets';
import { tradk } from '../../../../server/tradk';

const STATUSES: Record<AssetErrorCode, number> = {
  ASSET_TYPE_NOT_ALLOWED: 415,
  ASSET_CONTENT_INVALID: 415,
  ASSET_TOO_LARGE: 413,
};

/** Stores a file, sent as it is, with its name in a header. Not in the contract, whose bodies are JSON. */
export async function POST(request: Request): Promise<Response> {
  // As the rest of the admin's API
  if (process.env.NODE_ENV !== 'development') {
    return refused(401, 'Not allowed');
  }

  const filename = request.headers.get('x-filename');

  if (!request.body || !filename) {
    return refused(400, 'There is no file.');
  }

  tradk.connect();

  try {
    const uploaded = await assets.upload({
      content: request.body,
      filename: decodeURIComponent(filename),
      save: async (file) => {
        const { id } = await tradk.run(() => tradk.actions.createAsset(file));

        return { id, thumbnailUrl: assets.url(file, 'thumbnail') };
      },
    });

    return Response.json(uploaded, { status: 201 });
  } catch (error) {
    const status =
      error instanceof ActionError && STATUSES[error.code as AssetErrorCode];

    if (!status) {
      throw error;
    }

    return refused(status, (error as Error).message);
  }
}

function refused(status: number, message: string): Response {
  return Response.json({ message }, { status });
}
