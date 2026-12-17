import { useMutation } from '@tanstack/react-query';

import { dataOf, shopClient } from '../data/shopClient';
import { formatPrice } from '../utils/formatPrice';

interface CheckoutProps {
  cartId: string;
  /** What the customer sees: if it's another by now, the order is refused. */
  total: number;
  onOrdered(number: number): void;
  onRefused(): void;
}

/** Orders without paying online, e.g. with cash on delivery. */
export function Checkout({
  cartId,
  total,
  onOrdered,
  onRefused,
}: CheckoutProps) {
  const order = useMutation({
    mutationFn: async (form: FormData) => {
      const body = {
        total,
        name: textOf(form, 'name'),
        email: textOf(form, 'email'),
        address: textOf(form, 'address'),
      };
      const quote = await dataOf(
        shopClient.createQuote({ params: { id: cartId }, body }),
      );

      return dataOf(shopClient.placeOrder({ params: { id: quote.id } }));
    },
    onSuccess: ({ number }) => onOrdered(number),
    onError: onRefused,
  });

  return (
    <form
      className="shop-checkout"
      onSubmit={(event) => {
        event.preventDefault();
        order.mutate(new FormData(event.currentTarget));
      }}
    >
      <label>
        Name <input name="name" autoComplete="name" required />
      </label>
      <label>
        Email <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Address <input name="address" autoComplete="street-address" required />
      </label>

      <button disabled={order.isPending}>Order for {formatPrice(total)}</button>
      {order.error && <p role="alert">{order.error.message}</p>}
    </form>
  );
}

function textOf(form: FormData, name: string): string {
  return String(form.get(name)).trim();
}
