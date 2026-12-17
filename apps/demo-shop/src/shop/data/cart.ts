import { dataOf, shopClient } from './shopClient';

const KEY = 'cartId';

/** The guest's cart, which this browser remembers. */
export function storedCartId(): string | null {
  return localStorage.getItem(KEY);
}

export function forgetCart(): void {
  localStorage.removeItem(KEY);
}

/** The guest's cart, or a new one. */
async function ensureCartId(): Promise<string> {
  const stored = storedCartId();

  if (stored) {
    return stored;
  }

  const { id } = await dataOf(shopClient.createCart());

  localStorage.setItem(KEY, id);

  return id;
}

/** Adds a variant to the guest's cart. Starts a new cart if the old one is ordered or deleted. */
export async function addToCart(variantId: string): Promise<void> {
  const [, error] = await shopClient.addCartItem({
    params: { id: await ensureCartId() },
    body: { variantId },
  });

  if (!error) {
    return;
  }

  const cartIsGone =
    error.code === 'CART_ORDERED' ||
    (error.code === 'NOT_FOUND' && (await isCartGone()));

  if (!cartIsGone) {
    throw error;
  }

  forgetCart();

  await dataOf(
    shopClient.addCartItem({
      params: { id: await ensureCartId() },
      body: { variantId },
    }),
  );
}

/** `NOT_FOUND` can also be about the variant. */
async function isCartGone(): Promise<boolean> {
  const [, error] = await shopClient.getCart({
    params: { id: await ensureCartId() },
  });

  return error?.code === 'NOT_FOUND';
}
