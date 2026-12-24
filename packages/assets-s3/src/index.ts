import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  paginateListObjectsV2,
  S3Client,
  S3ServiceException,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import type { AssetStorage } from '@tradk/assets';

/**
 * The AWS client's own options. Without `region` and `credentials` it finds
 * them itself: in the environment, `~/.aws`, or the server's role. For a
 * service that works as S3 does, set `endpoint`.
 */
export interface S3Options extends S3ClientConfig {
  bucket: string;
  /**
   * Where everyone can get the bucket's files, e.g. the address of a CDN in
   * front of it. Without it the app's server gives them, and the bucket can be
   * private.
   */
  publicUrl?: string;
  /** Kept with each asset. `s3` by default: a second bucket needs another. */
  name?: string;
}

/**
 * Keeps files in Amazon S3, or a service that works as it does:
 *
 *   createAssets({ storage: useS3({ bucket: 'my-shop', region: 'ap-southeast-2' }) })
 */
export function useS3({
  bucket,
  publicUrl,
  name = 's3',
  ...config
}: S3Options): AssetStorage {
  const client = new S3Client(config);
  const object = (key: string) => ({ Bucket: bucket, Key: key });

  return {
    name,

    /** In parts if it's large, which S3 only puts together at the end. */
    async write(key, content, { contentType, inline }) {
      const upload = new Upload({
        client,
        params: {
          ...object(key),
          Body: Readable.fromWeb(content as NodeReadableStream<Uint8Array>),
          // For those who get it from `publicUrl`
          ContentType: contentType,
          ContentDisposition: inline ? 'inline' : 'attachment',
          CacheControl: 'public, max-age=31536000, immutable',
        },
      });

      await upload.done();
    },

    async size(key) {
      try {
        const { ContentLength } = await client.send(
          new HeadObjectCommand(object(key)),
        );

        return ContentLength;
      } catch (error) {
        if (isMissing(error)) {
          return undefined;
        }

        throw error;
      }
    },

    async read(key, range) {
      const { Body } = await client.send(
        new GetObjectCommand({
          ...object(key),
          Range: range && `bytes=${range.start}-${range.end}`,
        }),
      );

      return {
        content: Body!.transformToWebStream() as ReadableStream<Uint8Array>,
      };
    },

    async list(directory) {
      const keys: string[] = [];
      const pages = paginateListObjectsV2(
        { client },
        { Bucket: bucket, Prefix: `${directory}/` },
      );

      for await (const { Contents = [] } of pages) {
        keys.push(...Contents.map(({ Key }) => Key!));
      }

      return keys;
    },

    async delete(key) {
      await client.send(new DeleteObjectCommand(object(key)));
    },

    ...(publicUrl !== undefined && {
      url: (key: string) => `${publicUrl.replace(/\/$/, '')}/${encoded(key)}`,
    }),
  };
}

function encoded(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/');
}

function isMissing(error: unknown): boolean {
  return (
    error instanceof S3ServiceException &&
    error.$metadata.httpStatusCode === 404
  );
}
