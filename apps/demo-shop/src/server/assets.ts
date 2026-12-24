import path from 'node:path';

import { createAssets, useLocalDirectory } from '@tradk/assets';
import { useS3 } from '@tradk/assets-s3';
import { useSharp } from '@tradk/assets-sharp';

const { S3_BUCKET, S3_REGION, S3_ENDPOINT, S3_PUBLIC_URL, UPLOADS_DIR } =
  process.env;

const local = useLocalDirectory({
  path: UPLOADS_DIR ?? path.join(process.cwd(), 'uploads'),
});

/** The shop's files: next to itself, or in S3 if `.env` has a bucket. Those from before are still found. */
export const assets = createAssets({
  ...(S3_BUCKET
    ? { storage: s3(S3_BUCKET), olderStorages: [local] }
    : { storage: local }),

  // Twice as large as they're shown, for sharp screens
  images: {
    resizer: useSharp(),
    sizes: {
      thumbnail: { width: 320, height: 320, crop: true },
      large: { width: 1600 },
    },
  },
});

function s3(bucket: string) {
  return useS3({
    bucket,
    region: S3_REGION,
    publicUrl: S3_PUBLIC_URL,
    // Services other than Amazon's rarely have a domain for each bucket
    ...(S3_ENDPOINT && { endpoint: S3_ENDPOINT, forcePathStyle: true }),
  });
}
