import { formatMoney } from '@tradk/admin-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import { RowLink } from '../../../components/RowLink.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { ListedProductOf } from '../product.types.js';

type Product = ListedProductOf<ShopAdminRoutes>;

/** A row that's a link as a whole. Under the name, the same for each product: whether it's enabled, and its variants. */
export function DefaultProductCard({ product }: { product: Product }) {
  const { variants } = product;

  return (
    <Item className="relative">
      <ItemContent>
        <ItemTitle>
          <RowLink to={`/products/${product.id}`}>{product.name}</RowLink>
        </ItemTitle>
        <ItemDescription>
          {product.active ? 'Enabled' : 'Disabled'} ·{' '}
          {variants.length === 1 ? '1 variant' : `${variants.length} variants`}
        </ItemDescription>
      </ItemContent>

      <ItemActions>
        <span className="tabular-nums">{priceRange(product)}</span>
      </ItemActions>
    </Item>
  );
}

function priceRange({ variants }: Product): string {
  const prices = variants.map(({ price }) => price);
  const [lowest, highest] = [Math.min(...prices), Math.max(...prices)].map(
    formatMoney,
  );

  return lowest === highest ? lowest! : `${lowest} – ${highest}`;
}
