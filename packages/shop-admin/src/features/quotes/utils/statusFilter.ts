import type { ListFilter, PageLocation } from '@tradk/admin-react';

import type { BaseListedQuote } from '../quote.types.js';

type Status = BaseListedQuote['status'];

export const STATUS_LABELS: Record<Status, string> = {
  open: 'Open',
  ordered: 'Ordered',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

/** The URL may have anything. */
export function statusIn({ query }: PageLocation): Status | undefined {
  return isStatus(query.status) ? query.status : undefined;
}

export function statusFilter(status: Status | undefined): ListFilter {
  return {
    name: 'status',
    label: 'Status',
    value: status,
    options: STATUS_LABELS,
  };
}

function isStatus(text: string | undefined): text is Status {
  return text !== undefined && Object.hasOwn(STATUS_LABELS, text);
}
