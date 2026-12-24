import path from 'node:path';

import { createAssets, useLocalDirectory } from '@tradk/assets';

/** The shop's files. The example keeps them next to itself. */
export const assets = createAssets({
  storage: useLocalDirectory({
    path: process.env.UPLOADS_DIR ?? path.join(process.cwd(), 'uploads'),
  }),
});
