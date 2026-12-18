import { Badge } from '@tradk/admin-react/primitives';

import type { BaseListedOrder } from '../order.types.js';
import { STATUS_LABELS } from '../utils/orderTexts.js';

type Status = BaseListedOrder['status'];

const VARIANTS = {
  open: 'default',
  completed: 'success',
  cancelled: 'secondary',
} as const satisfies Record<Status, string>;

export function StatusBadge({ status }: { status: Status }) {
  return <Badge variant={VARIANTS[status]}>{STATUS_LABELS[status]}</Badge>;
}
