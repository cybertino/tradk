import type { AssetLocation } from '@tradk/assets';

import { assets } from './assets';

/** A product as the contracts have it: with where its images are, rather than how they're stored. */
export function withImageUrls<
  TImage extends { asset: AssetLocation },
  TProduct extends { images: TImage[] },
>(product: TProduct & { images: TImage[] }) {
  return {
    ...product,
    images: product.images.map(({ asset, ...image }) => ({
      ...image,
      url: assets.url(asset, 'large'),
      thumbnailUrl: assets.url(asset, 'thumbnail'),
    })),
  };
}
