import type { PageLocation } from '@tradk/admin-react';

import type { ListFilter } from '../../../components/ListPage.js';
import type { BaseOrder } from '../order.types.js';
import { isStatus, STATUS_LABELS } from './orderTexts.js';

/** The URL may have anything. */
export function statusIn({
  query,
}: PageLocation): BaseOrder['status'] | undefined {
  return isStatus(query.status) ? query.status : undefined;
}

export function statusFilter(
  status: BaseOrder['status'] | undefined,
): ListFilter {
  return {
    name: 'status',
    label: 'Status',
    value: status,
    options: STATUS_LABELS,
  };
}
