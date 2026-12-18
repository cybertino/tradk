import { formatMoney, Link } from '@tradk/admin-react';
import {
  Badge,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { ListedProductOf } from '../product.types.js';

type Product = ListedProductOf<ShopAdminRoutes>;

export function DefaultProductCard({ product }: { product: Product }) {
  const { variants } = product;

  return (
    <Item variant="outline">
      <ItemContent>
        <ItemTitle>
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </ItemTitle>
        <ItemDescription>
          {variants.length === 1
            ? variants[0]!.sku
            : `${variants.length} variants`}
        </ItemDescription>
      </ItemContent>

      <ItemActions>
        {!product.active && <Badge variant="outline">Hidden</Badge>}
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
