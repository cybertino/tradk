import { formatDateTime, RowLink } from '@tradk/admin-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import type { BaseListedQuote } from '../quote.types.js';
import { customerOf, totalOf } from '../utils/purchaseTexts.js';
import { QuoteStatusBadge } from './QuoteStatusBadge.js';

export function DefaultQuoteCard({ quote }: { quote: BaseListedQuote }) {
  return (
    <Item className="relative">
      <ItemContent>
        <ItemTitle>
          <RowLink to={`/quotes/${quote.id}`}>{customerOf(quote)}</RowLink>
        </ItemTitle>
        <ItemDescription>{formatDateTime(quote.createdAt)}</ItemDescription>
      </ItemContent>

      <ItemActions>
        <QuoteStatusBadge status={quote.status} />
        <span className="tabular-nums">{totalOf(quote)}</span>
      </ItemActions>
    </Item>
  );
}
