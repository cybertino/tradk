import { Link } from '@tradk/admin-react';

import type { BaseListedOrder } from '../order.types.js';
import {
  customerOf,
  placedAt,
  STATUS_LABELS,
  totalOf,
} from '../utils/orderTexts.js';

export function DefaultOrderCard({ order }: { order: BaseListedOrder }) {
  return (
    <div className="tradk-card">
      <div>
        <Link
          to={`/orders/${order.id}`}
        >{`#${order.number} ${customerOf(order)}`}</Link>
        <small>{placedAt(order)}</small>
      </div>

      <span className="tradk-muted">{STATUS_LABELS[order.status]}</span>
      <span>{totalOf(order)}</span>
    </div>
  );
}
