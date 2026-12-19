'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { dataOf, shopClient } from '../data/shopClient';
import { formatPrice } from '../utils/formatPrice';

export function ProductList() {
  const [page, setPage] = useState(1);

  const { data, error } = useQuery({
    queryKey: ['products', page],
    queryFn: () => dataOf(shopClient.listProducts({ query: { page } })),
  });

  if (error) {
    return <p role="alert">{error.message}</p>;
  }

  if (!data) {
    return <p>Loading…</p>;
  }

  return (
    <>
      <h1>Products</h1>

      <ul className="shop-products">
        {data.products.map(({ id, slug, name, images, variants }) => (
          <li key={id}>
            {images[0] && (
              <img className="shop-thumbnail" src={images[0].url} alt="" />
            )}
            <Link href={`/products/${slug}`}>{name}</Link>
            <PriceFrom prices={variants.map(({ price }) => price)} />
            {variants.some(({ available }) => available) ? null : (
              <small>Sold out</small>
            )}
          </li>
        ))}
      </ul>

      {page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}
      {data.hasMore && <button onClick={() => setPage(page + 1)}>Next</button>}
    </>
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
