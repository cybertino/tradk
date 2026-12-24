import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { Assets } from '../../assets/tables/index.js';

/** Refuses e.g. a PDF. What a file somewhere else is, isn't known. */
export const checkImageAsset = defineAction(async ({ db }, assetId: string) => {
  const asset = await db
    .query(Assets)
    .where((t) => eq(t.id, assetId))
    .select((t) => ({ contentType: t.contentType }))
    .first();
  const { contentType } = found(asset, Assets, assetId);

  if (contentType !== null && !contentType.startsWith('image/')) {
    throw shopError('ASSET_NOT_IMAGE', `"${assetId}" isn't an image.`, {
      assetId,
    });
  }
});
