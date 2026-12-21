import { formatMoney } from '@tradk/admin-react';
import {
  Badge,
  cn,
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from '@tradk/admin-react/primitives';
import { ImageIcon } from 'lucide-react';

import { RowLink } from '../../../components/RowLink.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { ListedProductOf } from '../product.types.js';

type Product = ListedProductOf<ShopAdminRoutes>;

/** A row that's a link as a whole. Under the name, the same tags for each product: whether it's enabled, and its variants. */
export function DefaultProductCard({ product }: { product: Product }) {
  const { variants } = product;

  return (
    <Item className="relative">
      <ImagePlaceholder />

      <ItemContent>
        <ItemTitle>
          <RowLink to={`/products/${product.id}`}>{product.name}</RowLink>
        </ItemTitle>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline">
            <span
              className={cn(
                'size-1.5 rounded-full',
                product.active ? 'bg-success' : 'bg-muted-foreground/60',
              )}
              aria-hidden
            />
            {product.active ? 'Enabled' : 'Disabled'}
          </Badge>
          <Badge variant="outline">
            {variants.length === 1
              ? '1 variant'
              : `${variants.length} variants`}
          </Badge>
        </div>
      </ItemContent>

      <ItemActions>
        <Prices product={product} />
      </ItemActions>
    </Item>
  );
}

/** Where the product's image will be. */
function ImagePlaceholder() {
  return (
    <div className="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
      <ImageIcon className="size-5" aria-hidden />
    </div>
  );
}

/** The lowest above the highest, if they differ. */
function Prices({ product: { variants } }: { product: Product }) {
  const prices = variants.map(({ price }) => price);
  const [lowest, highest] = [Math.min(...prices), Math.max(...prices)].map(
    formatMoney,
  );

  return (
    <div className="flex flex-col items-end tabular-nums">
      <span>{lowest}</span>
      {highest !== lowest && <span>{highest}</span>}
    </div>
  );
}
