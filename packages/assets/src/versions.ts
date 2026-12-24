import type { ImageResizer, ImageSize } from './imageSizes.js';
import type { AssetStorage } from './storage.js';

interface Version {
  key: string;
  original: string;
  size: ImageSize;
}

/** What `find()` gives: nothing if the original isn't there either. */
type Found = { size: number } | 'failed' | undefined;

/** The smaller versions of images, which are stored next to them. */
export function createVersions(resizer: ImageResizer | undefined) {
  /** So that a page's many visitors don't each have one made. */
  const making = new Map<string, Promise<Found>>();

  async function make(
    storage: AssetStorage,
    { key, original, size }: Version,
  ): Promise<Found> {
    if ((await storage.size(original)) === undefined) {
      return undefined;
    }

    const { content } = await storage.read(original);
    const image = new Uint8Array(
      await new Response(
        content as ReadableStream<Uint8Array<ArrayBuffer>>,
      ).arrayBuffer(),
    );
    const resized = await resize(image, original, size);

    if (!resized) {
      return 'failed';
    }

    await storage.write(key, new Blob([new Uint8Array(resized)]).stream(), {
      contentType: 'image/webp',
      inline: true,
    });

    return { size: resized.length };
  }

  /** Nothing if it isn't an image after all, or is a broken one. */
  async function resize(
    image: Uint8Array,
    key: string,
    size: ImageSize,
  ): Promise<Uint8Array | undefined> {
    try {
      return await resizer!.resize(image, size);
    } catch (error) {
      console.warn(`"${key}" couldn't be resized.`, error);

      return undefined;
    }
  }

  return {
    async find(storage: AssetStorage, version: Version): Promise<Found> {
      const size = await storage.size(version.key);

      if (size !== undefined) {
        return { size };
      }

      const id = `${storage.name}:${version.key}`;
      const made =
        making.get(id) ??
        make(storage, version).finally(() => making.delete(id));

      making.set(id, made);

      return made;
    },
  };
}
