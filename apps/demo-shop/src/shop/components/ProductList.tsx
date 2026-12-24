'use client';

import type { ResponseOf } from '@tradk/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import type { shopRoutes } from '../../contract/shop';
import { dataOf, shopClient } from '../data/shopClient';
import { type CatalogQuery, useCatalogQuery } from '../hooks/useCatalogQuery';
import { formatPrice } from '../utils/formatPrice';
import { ProductFilters } from './ProductFilters';

type Product = ResponseOf<typeof shopRoutes.listProducts>['products'][number];

/** The products, with filters next to them. */
export function ProductList() {
  const [query, show] = useCatalogQuery();

  return (
    <>
      <h1>Products</h1>

      <div className="shop-catalog">
        <ProductFilters
          chosen={query.facet}
          onChange={(facet) => show({ facet, page: 1 })}
        />
        <FoundProducts
          query={query}
          onPageChange={(page) => show({ ...query, page })}
        />
      </div>
    </>
  );
}

interface FoundProductsProps {
  query: CatalogQuery;
  onPageChange(page: number): void;
}

function FoundProducts({ query, onPageChange }: FoundProductsProps) {
  const { page } = query;

  const { data, error } = useQuery({
    queryKey: ['products', query],
    queryFn: () => dataOf(shopClient.listProducts({ query })),
    // They stay until the others are there
    placeholderData: keepPreviousData,
  });

  if (error) {
    return <p role="alert">{error.message}</p>;
  }

  if (!data) {
    return <p>Loading…</p>;
  }

  return (
    <div>
      {data.products.length === 0 && <p>No products found.</p>}

      <ul className="shop-products">
        {data.products.map((product) => (
          <ProductRow key={product.id} product={product} />
        ))}
      </ul>

      {page > 1 && (
        <button onClick={() => onPageChange(page - 1)}>Previous</button>
      )}
      {data.hasMore && (
        <button onClick={() => onPageChange(page + 1)}>Next</button>
      )}
    </div>
  );
}

function ProductRow({
  product: { slug, name, images, variants },
}: {
  product: Product;
}) {
  return (
    <li>
      {images[0] && (
        <img className="shop-thumbnail" src={images[0].thumbnailUrl} alt="" />
      )}
      <Link href={`/products/${slug}`}>{name}</Link>
      <PriceFrom prices={variants.map(({ price }) => price)} />
      {variants.some(({ available }) => available) ? null : (
        <small>Sold out</small>
      )}
    </li>
  );
}

function PriceFrom({ prices }: { prices: number[] }) {
  if (prices.length === 0) {
    return null;
  }

  const lowest = Math.min(...prices);
  const same = prices.every((price) => price === lowest);

  return (
    <span>{same ? formatPrice(lowest) : `from ${formatPrice(lowest)}`}</span>
  );
}
