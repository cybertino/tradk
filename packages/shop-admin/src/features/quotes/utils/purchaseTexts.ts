import { formatMoney } from '@tradk/admin-react';

import type { BaseListedQuote } from '../quote.types.js';

/** Of a quote or an order. */
export function totalOf({
  total,
  currency,
}: Pick<BaseListedQuote, 'total' | 'currency'>): string {
  return `${formatMoney(total)} ${currency}`;
}

/** Who buys: what there is of their details. */
export function customerOf({
  name,
  email,
  phone,
}: Pick<BaseListedQuote, 'name' | 'email' | 'phone'>): string {
  return name ?? email ?? phone ?? 'No name';
}
