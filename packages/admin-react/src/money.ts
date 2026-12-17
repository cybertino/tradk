/** Cents, for most currencies. */
const DECIMALS = 2;

/** `1999` as `19.99`. */
export function formatMoney(amount: number | null | undefined): string {
  return amount === null || amount === undefined
    ? ''
    : (amount / 10 ** DECIMALS).toFixed(DECIMALS);
}

/** `19.99`, or `19,9`, as `1999`: without floating point, which isn't exact. `null` if there are no digits. */
export function parseMoney(text: string): number | null {
  const [whole = '', fraction = ''] = text.split(/[.,]/);

  return whole + fraction === ''
    ? null
    : Number(whole + fraction.padEnd(DECIMALS, '0'));
}

/** Whether the text is an amount, or could become one by typing on. */
export function isMoneyText(text: string): boolean {
  return new RegExp(`^\\d*([.,]\\d{0,${DECIMALS}})?$`).test(text);
}
