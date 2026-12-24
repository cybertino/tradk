import { defineEvent } from '@tradk/framework';

/** Nothing refers to the file anymore: the app can delete it from its storage. */
export const assetDeleted = defineEvent<{
  id: string;
  /** Empty if `key` is the URL of a file somewhere else. */
  storage: string | null;
  key: string;
}>();
