import { extensionOf } from './assetType.js';

/** A smaller version of images, which keeps their proportions. Images that are smaller stay as they are. */
export interface ImageSize {
  /** In pixels, at most. */
  width: number;
  /** In pixels, at most. Without it, it's up to the width. */
  height?: number;
  /** Fills the width and the height, and cuts off what's left over. */
  crop?: boolean;
}

/** Makes the smaller versions, e.g. `useSharp()`. */
export interface ImageResizer {
  /** Returns it as a WebP. */
  resize(image: Uint8Array, size: ImageSize): Promise<Uint8Array>;
}

/** Without GIF: they're mostly animated. */
const RESIZED = ['jpg', 'png', 'webp', 'avif'];

const VERSION_KEY = /^([^/]+)\/(\d+x\d*(?:-crop)?)\/([^/]+)\.webp$/;

/**
 * Where the version of a file is: `<uuid>/160x160-crop/red-mug.jpg.webp`. It
 * has the size's numbers rather than its name, so it's another file if they
 * change. Nothing for a file that has no versions.
 */
export function versionKey(key: string, size: ImageSize): string | undefined {
  const [directory, name] = key.split('/');

  return name && RESIZED.includes(extensionOf(name))
    ? `${directory}/${numbersOf(size)}/${name}.webp`
    : undefined;
}

/** Which file it's a version of, and its size, if the app has that. */
export function parseVersionKey(
  key: string,
  sizes: ImageSize[],
): { original: string; size: ImageSize } | undefined {
  const [, directory, numbers, name] = VERSION_KEY.exec(key) ?? [];
  const size = sizes.find((item) => numbersOf(item) === numbers);

  return size && { original: `${directory}/${name}`, size };
}

function numbersOf({ width, height, crop }: ImageSize): string {
  return `${width}x${height ?? ''}${crop ? '-crop' : ''}`;
}
