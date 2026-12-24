import { formatDateTime } from '@tradk/admin-react';

import type { BaseListedOrder } from '../order.types.js';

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
  return formatDateTime(createdAt);
}
