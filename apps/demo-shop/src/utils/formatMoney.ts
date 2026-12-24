/** Of an amount in the currency's smallest unit. Currencies differ in how many digits that has. */
export function formatMoney(amount: number, currency: string): string {
  const format = new Intl.NumberFormat('en', { style: 'currency', currency });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;

  return format.format(amount / 10 ** digits);
}
