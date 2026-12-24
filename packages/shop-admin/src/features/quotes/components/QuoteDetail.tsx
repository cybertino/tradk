import {
  formatDateTime,
  Link,
  PageTitle,
  SidePanelGroup,
} from '@tradk/admin-react';

import type { BaseQuote } from '../quote.types.js';
import { customerOf } from '../utils/purchaseTexts.js';
import { Buyer } from './Buyer.js';
import { LineItems } from './LineItems.js';
import { QuoteStatusBadge } from './QuoteStatusBadge.js';

export function QuoteDetail({ quote }: { quote: BaseQuote }) {
  const { status, createdAt, order } = quote;
  const end = endOf(quote);

  return (
    <>
      <PageTitle>{`Quote for ${customerOf(quote)}`}</PageTitle>

      <LineItems purchase={quote} />

      <SidePanelGroup title="Status">
        <div>
          <QuoteStatusBadge status={status} />
        </div>

        <div className="text-muted-foreground">
          <p>Made {formatDateTime(createdAt)}</p>
          {end && <p>{end}</p>}
        </div>

        {order && (
          <div>
            <Link to={`/orders/${order.id}`}>{`Order #${order.number}`}</Link>
          </div>
        )}
      </SidePanelGroup>

      <Buyer purchase={quote} />
    </>
  );
}

/** When it stops being open, or did. An ordered one has its order instead. */
function endOf({
  status,
  expiresAt,
  cancelledAt,
}: BaseQuote): string | undefined {
  if (status === 'cancelled') {
    return `Cancelled ${formatDateTime(cancelledAt!)}`;
  }

  if (status === 'ordered' || !expiresAt) {
    return undefined;
  }

  return `${status === 'open' ? 'Expires' : 'Expired'} ${formatDateTime(expiresAt)}`;
}
