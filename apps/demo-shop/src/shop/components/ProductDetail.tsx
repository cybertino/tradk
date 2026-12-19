'use client';

import type { ResponseOf } from '@tradk/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import Markdown from 'react-markdown';

import type { shopRoutes } from '../../contract/shop';
import { addToCart } from '../data/cart';
import { dataOf, shopClient } from '../data/shopClient';
import { formatPrice } from '../utils/formatPrice';

type Product = ResponseOf<typeof shopRoutes.getProduct>;

type Variant = Product['variants'][number];

export function ProductDetail({ slug }: { slug: string }) {
  const queryClient = useQueryClient();

  const { data: product, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => dataOf(shopClient.getProduct({ params: { slug } })),
    retry: false,
  });

  const add = useMutation({
    mutationFn: addToCart,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });

  if (error) {
    return <p role="alert">{error.message}</p>;
  }

  if (!product) {
    return <p>Loading…</p>;
  }

  return (
    <>
      <h1>{product.name}</h1>

      {product.images.length > 0 && (
        <div className="shop-images">
          {product.images.map(({ id, url, alt }) => (
            <img key={id} src={url} alt={alt ?? ''} />
          ))}
        </div>
      )}

      {product.description && <Markdown>{product.description}</Markdown>}

      <ul className="shop-products">
        {product.variants.map((variant) => (
          <li key={variant.id}>
            <span>{labelOf(product, variant)}</span>
            <span>{formatPrice(variant.price)}</span>

            <button
              disabled={!variant.available || add.isPending}
              onClick={() => add.mutate(variant.id)}
            >
              {variant.available ? 'Add to cart' : 'Sold out'}
            </button>
          </li>
        ))}
      </ul>

      {add.error && <p role="alert">{add.error.message}</p>}

      {add.isSuccess && (
        <p role="status">
          Added. <Link href="/cart">Go to the cart</Link>
        </p>
      )}
    </>
  );
}

/** Its own name, or else its options in the product's order, e.g. "Red, M". */
function labelOf(product: Product, variant: Variant): string {
  const values = product.options.map(
    ({ optionId }) =>
      variant.optionValues.find((value) => value.optionId === optionId)?.name,
  );

  return variant.name ?? (values.filter(Boolean).join(', ') || product.name);
}
