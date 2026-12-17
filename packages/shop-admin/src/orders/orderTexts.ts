import { formatMoney } from '@tradk/admin-react';

import type { BaseListedOrder } from './orders.types.js';

export const STATUS_LABELS: Record<BaseListedOrder['status'], string> = {
  open: 'Open',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function isStatus(
  text: string | undefined,
): text is BaseListedOrder['status'] {
  return text !== undefined && Object.hasOwn(STATUS_LABELS, text);
}

export function placedAt({
  createdAt,
}: Pick<BaseListedOrder, 'createdAt'>): string {
  return createdAt.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function totalOf({
  total,
  currency,
}: Pick<BaseListedOrder, 'total' | 'currency'>): string {
  return `${formatMoney(total)} ${currency}`;
}

/** Who ordered: what there is of their details. */
export function customerOf({
  name,
  email,
  phone,
}: Pick<BaseListedOrder, 'name' | 'email' | 'phone'>): string {
  return name ?? email ?? phone ?? 'No name';
}
