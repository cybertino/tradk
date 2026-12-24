import type { ImageResizer } from '@tradk/assets';
import sharp from 'sharp';

export interface SharpOptions {
  /** Of the WebP, from 1 to 100. 80 by default. */
  quality?: number;
}

/**
 * Makes smaller versions of images with sharp:
 *
 *   createAssets({ images: { resizer: useSharp(), sizes: { thumbnail: { width: 320 } } }, ... })
 *
 * They don't have what cameras add to photos, e.g. where they were taken.
 */
export function useSharp({ quality = 80 }: SharpOptions = {}): ImageResizer {
  return {
    async resize(image, { width, height, crop }) {
      return sharp(image, { animated: true })
        .autoOrient()
        .resize({
          width,
          height,
          fit: crop ? 'cover' : 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality })
        .toBuffer();
    },
  };
}
