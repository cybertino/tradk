import { formatMoney } from '@tradk/admin-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import { Section } from '../../../components/Section.js';

import type { BaseOrder } from '../order.types.js';
import { totalOf } from '../utils/orderTexts.js';

export function OrderItems({ order }: { order: BaseOrder }) {
  return (
    <Section title="Items">
      <ItemGroup>
        {order.items.map((item) => (
          <Item key={item.id} variant="outline">
            <ItemContent>
              <ItemTitle>
                {item.name}
                {item.variantName && `, ${item.variantName}`}
              </ItemTitle>
              {item.sku && <ItemDescription>{item.sku}</ItemDescription>}
            </ItemContent>

            <ItemActions className="tabular-nums">
              {item.kind === 'product' && (
                <span className="text-muted-foreground">
                  {item.quantity} × {formatMoney(item.unitPrice)}
                </span>
              )}

              <span>{formatMoney(item.total)}</span>
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>

      <p className="font-semibold">Total: {totalOf(order)}</p>
    </Section>
  );
}
