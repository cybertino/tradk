import { type UploadedFile, useAction, useForm } from '@tradk/admin-react';

import { useReorder } from '../../../hooks/useReorder.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseProduct } from '../product.types.js';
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

  function show(error: Parameters<typeof fail>[0] | undefined): void {
    if (error) {
      fail(error);
    } else {
      reset();
    }
  }

  /** One by one, as each is placed after the one before. */
  async function add(files: UploadedFile[]): Promise<void> {
    for (const { id: assetId } of files) {
      const [, error] = await create({ params, body: { assetId } });

      show(error);
    }
  }

  const { items: images, move } = useReorder(product.images, async (ids) => {
    const [, error] = await reorder({ params, body: { ids } });

    show(error);
  });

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
