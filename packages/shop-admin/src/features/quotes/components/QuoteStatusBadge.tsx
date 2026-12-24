import { Badge } from '@tradk/admin-react/primitives';

import type { BaseListedQuote } from '../quote.types.js';
import { STATUS_LABELS } from '../utils/statusFilter.js';

type Status = BaseListedQuote['status'];

const VARIANTS = {
  open: 'default',
  ordered: 'success',
  expired: 'secondary',
  cancelled: 'secondary',
} as const satisfies Record<Status, string>;

export function QuoteStatusBadge({ status }: { status: Status }) {
  return <Badge variant={VARIANTS[status]}>{STATUS_LABELS[status]}</Badge>;
}
