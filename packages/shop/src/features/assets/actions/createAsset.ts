import { databaseTime } from '@tradk/db';
import { defineAction, enqueue } from '@tradk/framework';

import { deleteUnusedAssets } from '../jobs.js';
import { Assets } from '../tables/index.js';

const DAY = 24 * 60 * 60 * 1000;

/** A file that's in the app's storage. */
export interface NewStoredAsset {
  storage: string;
  key: string;
  filename: string;
  contentType: string;
  /** In bytes. */
  size: number;
}

/** A file that's somewhere else, and isn't the shop's to delete. */
export interface NewLinkedAsset {
  url: string;
}

export type NewAsset = NewStoredAsset | NewLinkedAsset;

/** Adds a file that products and others can refer to. If none does within a day, it's deleted. */
export const createAsset = defineAction(async ({ db }, asset: NewAsset) => {
  const [created] = await db
    .insert(Assets)
    .values({
      ...('url' in asset ? { key: asset.url } : asset),
      checkUseAt: databaseTime(DAY),
    })
    .returning((t) => ({ id: t.id }));

  // For those before it: there's no schedule, but where files are added, some are given up
  await enqueue(deleteUnusedAssets, {});

  return created!;
});
