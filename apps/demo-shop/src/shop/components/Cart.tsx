'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { forgetCart, storedCartId } from '../data/cart';
import { dataOf, shopClient } from '../data/shopClient';
import { formatPrice } from '../utils/formatPrice';
import { CartItems } from './CartItems';
import { Checkout } from './Checkout';

export function Cart() {
  const queryClient = useQueryClient();
  const [orderNumber, setOrderNumber] = useState<number>();
  const {
    data: cart,
    error,
    isPending,
  } = useQuery({ queryKey: ['cart'], queryFn: loadCart });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['cart'] });

  const ordered = (number: number) => {
    forgetCart();
    setOrderNumber(number);

    return refresh();
  };

  if (orderNumber !== undefined) {
    return <h1>Thank you! Your order is number {orderNumber}.</h1>;
  }

  if (error) {
    return <p role="alert">{error.message}</p>;
  }

  if (isPending) {
    return <p>Loading…</p>;
  }

  if (!cart || cart.items.length === 0) {
    return <h1>Your cart is empty</h1>;
  }

  return (
    <>
      <h1>Cart</h1>
      <CartItems
        items={cart.items}
        locked={cart.quoteId !== null}
        onChange={refresh}
      />
      <p>Total: {formatPrice(cart.total)}</p>

      {cart.quoteId ? (
        <UnfinishedOrder quoteId={cart.quoteId} onCancel={refresh} />
      ) : (
        <Checkout
          cartId={cart.id}
          total={cart.total}
          onOrdered={ordered}
          onRefused={refresh}
        />
      )}
    </>
  );
}

/** The guest's cart, or `null` if there's none that can still be ordered. */
async function loadCart() {
  const id = storedCartId();

  if (!id) {
    return null;
  }

  const [cart, error] = await shopClient.getCart({ params: { id } });

  if (error && error.code !== 'NOT_FOUND') {
    throw error;
  }

  if (!cart || cart.checkedOutAt) {
    forgetCart();

    return null;
  }

  return cart;
}

/** If the page was closed in between, the cart can't be changed until the quote ends. */
function UnfinishedOrder({
  quoteId,
  onCancel,
}: {
  quoteId: string;
  onCancel(): void;
}) {
  const cancel = useMutation({
    mutationFn: () =>
      dataOf(shopClient.cancelQuote({ params: { id: quoteId } })),
    onSettled: onCancel,
  });

  return (
    <p>
      You started to order this cart.{' '}
      <button onClick={() => cancel.mutate()}>Change the cart</button>
    </p>
  );
}
