import { useMutation } from '@tanstack/react-query';
import type { ResponseOf } from '@tradk/api';

import type { shopRoutes } from '../../contract/shop';
import { dataOf, shopClient } from '../data/shopClient';
import { formatPrice } from '../utils/formatPrice';

type Item = ResponseOf<typeof shopRoutes.getCart>['items'][number];

const PROBLEMS = {
  unavailable: "This isn't available any more.",
  not_enough_stock: "There aren't enough of these.",
};

interface CartItemsProps {
  items: Item[];
  /** While it's being ordered. */
  locked: boolean;
  onChange(): void;
}

export function CartItems({ items, locked, onChange }: CartItemsProps) {
  const change = useMutation({ mutationFn: setQuantity, onSettled: onChange });
  const disabled = locked || change.isPending;

  return (
    <>
      <ul className="shop-products">
        {items.map((item) => (
          <li key={item.id}>
            <span>
              {item.productName}
              {item.variantName && `, ${item.variantName}`}
            </span>

            <span>
              <button
                aria-label={`One ${item.productName} less`}
                disabled={disabled}
                onClick={() =>
                  change.mutate({ id: item.id, quantity: item.quantity - 1 })
                }
              >
                −
              </button>{' '}
              {item.quantity}{' '}
              <button
                aria-label={`One ${item.productName} more`}
                disabled={disabled}
                onClick={() =>
                  change.mutate({ id: item.id, quantity: item.quantity + 1 })
                }
              >
                +
              </button>
            </span>

            <span>{formatPrice(item.total)}</span>
            {item.problem && <small>{PROBLEMS[item.problem]}</small>}
          </li>
        ))}
      </ul>

      {change.error && <p role="alert">{change.error.message}</p>}
    </>
  );
}

/** Removes the item at 0. */
async function setQuantity({
  id,
  quantity,
}: {
  id: string;
  quantity: number;
}): Promise<void> {
  if (quantity === 0) {
    await dataOf(shopClient.deleteCartItem({ params: { id } }));

    return;
  }

  await dataOf(
    shopClient.updateCartItem({ params: { id }, body: { quantity } }),
  );
}
