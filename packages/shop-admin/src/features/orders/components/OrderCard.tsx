import { Link } from '@tradk/admin-react';
import {
  Badge,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import type { BaseListedOrder } from '../order.types.js';
import {
  customerOf,
  placedAt,
  STATUS_LABELS,
  totalOf,
} from '../utils/orderTexts.js';

export function DefaultOrderCard({ order }: { order: BaseListedOrder }) {
  return (
    <Item variant="outline">
      <ItemContent>
        <ItemTitle>
          <Link
            to={`/orders/${order.id}`}
          >{`#${order.number} ${customerOf(order)}`}</Link>
        </ItemTitle>
        <ItemDescription>{placedAt(order)}</ItemDescription>
      </ItemContent>

      <ItemActions>
        <Badge variant="secondary">{STATUS_LABELS[order.status]}</Badge>
        <span className="tabular-nums">{totalOf(order)}</span>
      </ItemActions>
    </Item>
  );
}
