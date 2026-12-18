import { Link } from '@tradk/admin-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import type { BaseListedOrder } from '../order.types.js';
import { customerOf, placedAt, totalOf } from '../utils/orderTexts.js';
import { StatusBadge } from './StatusBadge.js';

export function DefaultOrderCard({ order }: { order: BaseListedOrder }) {
  return (
    <Item>
      <ItemContent>
        <ItemTitle>
          <Link
            to={`/orders/${order.id}`}
          >{`#${order.number} ${customerOf(order)}`}</Link>
        </ItemTitle>
        <ItemDescription>{placedAt(order)}</ItemDescription>
      </ItemContent>

      <ItemActions>
        <StatusBadge status={order.status} />
        <span className="tabular-nums">{totalOf(order)}</span>
      </ItemActions>
    </Item>
  );
}
