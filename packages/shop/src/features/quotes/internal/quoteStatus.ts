import {
  and,
  gt,
  isNotNull,
  isNull,
  lte,
  or,
  type AnyColumn,
  type ColumnsOf,
  type SqlExpression,
  type TableOf,
} from '@tradk/db';

import { Quotes } from '../tables/index.js';

/** What became of a quote. It's `open` while it can still be ordered. */
export type QuoteStatus = 'open' | 'ordered' | 'expired' | 'cancelled';

interface QuoteEnds {
  expiresAt: Date | null;
  cancelledAt: Date | null;
}

/** An order counts most: a payment that came late is ordered too. */
export function quoteStatusOf(
  { expiresAt, cancelledAt }: QuoteEnds,
  ordered: boolean,
): QuoteStatus {
  if (ordered) {
    return 'ordered';
  }

  if (cancelledAt) {
    return 'cancelled';
  }

  return expiresAt && expiresAt <= new Date() ? 'expired' : 'open';
}

/** The same in SQL, with the quote's order joined. */
export function hasQuoteStatus(
  status: QuoteStatus,
  quote: ColumnsOf<TableOf<typeof Quotes>>,
  order: { id: AnyColumn },
): SqlExpression<boolean> {
  const now = new Date();

  switch (status) {
    case 'ordered':
      return isNotNull(order.id);

    case 'cancelled':
      return and(isNull(order.id), isNotNull(quote.cancelledAt));

    case 'expired':
      return and(
        isNull(order.id),
        isNull(quote.cancelledAt),
        lte(quote.expiresAt, now),
      );

    case 'open':
      return and(
        isNull(order.id),
        isNull(quote.cancelledAt),
        or(isNull(quote.expiresAt), gt(quote.expiresAt, now)),
      );
  }
}
