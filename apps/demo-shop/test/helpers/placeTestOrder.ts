import type { tradk as appTradk } from '../../src/server/tradk';

/** An order of one mug, as the shop places it. */
export function placeTestOrder(tradk: typeof appTradk, name?: string) {
  return tradk.run(async () => {
    const { actions } = tradk;
    const sku = crypto.randomUUID();
    const { id: productId } = await actions.createProduct({
      name: 'Mug',
      slug: sku,
      variants: [{ sku, price: 900 }],
    });
    const { variants } = await actions.getProduct(productId);
    const { id: cartId } = await actions.createCart({});

    await actions.addCartItem({ cartId, variantId: variants[0]!.id });

    const quote = await actions.createQuoteFromCart({
      cartId,
      total: 900,
      currency: 'EUR',
      name,
    });

    return {
      ...(await actions.placeOrder(quote.id)),
      quoteId: quote.id,
    };
  });
}
