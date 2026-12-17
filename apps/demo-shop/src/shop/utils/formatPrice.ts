const format = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'EUR',
});

/** From the currency's smallest unit. */
export function formatPrice(price: number): string {
  return format.format(price / 100);
}
