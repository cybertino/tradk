import { formatMoney, Link } from '@tradk/admin-react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { ListedProductOf } from '../product.types.js';

type Product = ListedProductOf<ShopAdminRoutes>;

export function DefaultProductCard({ product }: { product: Product }) {
  const { variants } = product;

  return (
    <div className="tradk-card">
      <div>
        <Link to={`/products/${product.id}`}>{product.name}</Link>
        <small>
          {variants.length === 1
            ? variants[0]!.sku
            : `${variants.length} variants`}
        </small>
      </div>

      {!product.active && <span className="tradk-muted">Hidden</span>}
      <span>{priceRange(product)}</span>
    </div>
  );
}

function priceRange({ variants }: Product): string {
  const prices = variants.map(({ price }) => price);
  const [lowest, highest] = [Math.min(...prices), Math.max(...prices)].map(
    formatMoney,
  );

  return lowest === highest ? lowest! : `${lowest} – ${highest}`;
}
