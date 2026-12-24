import { RowLink } from '@tradk/admin-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import { customerOf, totalOf } from '../../quotes/utils/purchaseTexts.js';
import type { BaseListedOrder } from '../order.types.js';
import { placedAt } from '../utils/orderTexts.js';
import { StatusBadge } from './StatusBadge.js';

export function DefaultOrderCard({ order }: { order: BaseListedOrder }) {
  return (
    <Item className="relative">
      <ItemContent>
        <ItemTitle>
          <RowLink
            to={`/orders/${order.id}`}
          >{`#${order.number} ${customerOf(order)}`}</RowLink>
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
