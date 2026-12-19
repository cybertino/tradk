import { useAction, useForm } from '@tradk/admin-react';
import { useState } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseProduct } from '../product.types.js';
import { moved } from '../utils/productDraft.js';
import { ImagesPanel } from './ImagesPanel.js';

interface ProductImagesProps {
  product: BaseProduct;
  routes: ShopAdminRoutes;
}

/** The images of a product there is. Each change is saved at once. */
export function ProductImages({ product, routes }: ProductImagesProps) {
  const params = { id: product.id };
  const { errors, fail, reset } = useForm();
  const { run: create } = useAction(routes.createImage);
  const { run: update } = useAction(routes.updateImage);
  const { run: remove } = useAction(routes.deleteImage);
  const { run: reorder } = useAction(routes.reorderImages);

  // As they were dropped, until the server has them so
  const [order, setOrder] = useState<BaseProduct['images']>();
  const images = order ?? product.images;

  function show(error: Parameters<typeof fail>[0] | undefined): void {
    if (error) {
      fail(error);
    } else {
      reset();
    }
  }

  /** One by one, as each is placed after the one before. */
  async function add(urls: string[]): Promise<void> {
    for (const url of urls) {
      const [, error] = await create({ params, body: { url } });

      show(error);
    }
  }

  async function move(from: number, to: number): Promise<void> {
    const next = moved(images, from, to);

    setOrder(next);

    const [, error] = await reorder({
      params,
      body: { ids: next.map(({ id }) => id) },
    });

    setOrder(undefined);
    show(error);
  }

  async function changeAlt(id: string, alt: string | null): Promise<void> {
    const [, error] = await update({ params: { id }, body: { alt } });

    show(error);
  }

  async function removeImage(id: string): Promise<void> {
    const [, error] = await remove({ params: { id } });

    show(error);
  }

  return (
    <ImagesPanel
      images={images}
      error={errors.form}
      onAdd={add}
      onMove={move}
      onAltChange={changeAlt}
      onRemove={removeImage}
    />
  );
}
