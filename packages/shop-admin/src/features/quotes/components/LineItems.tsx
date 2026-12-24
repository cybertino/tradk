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
import type { BaseQuote } from '../quote.types.js';
import { totalOf } from '../utils/purchaseTexts.js';

interface LineItemsProps {
  purchase: Pick<BaseQuote, 'items' | 'total' | 'currency'>;
}

/** What's bought with a quote or an order, and the total. */
export function LineItems({ purchase }: LineItemsProps) {
  return (
    <Section title="Items">
      <ItemGroup>
        {purchase.items.map((item) => (
          <Item key={item.id}>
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

      <p className="font-semibold">Total: {totalOf(purchase)}</p>
    </Section>
  );
}
